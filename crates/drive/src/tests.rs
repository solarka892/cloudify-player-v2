//! A fake Drive (wiremock) in front of a temporary mirror.

use std::path::{Path, PathBuf};
use std::time::Duration;

use md5::{Digest, Md5};
use serde_json::{Value, json};
use wiremock::matchers::{body_partial_json, header, method, path, query_param};
use wiremock::{Mock, MockServer, ResponseTemplate};

use super::*;

const ROOT_QUERY: &str = "'root' in parents and name='Cloudify' and mimeType='application/vnd.google-apps.folder' and trashed=false";

fn drive(server: &MockServer) -> DriveMirror {
    let mut drive = DriveMirror::with_base(&server.uri()).unwrap();
    drive.backoff = Duration::from_millis(1);
    drive
}

/// A fresh, empty mirror for one test.
fn mirror(test: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("cloudify-drive-{test}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    dir
}

fn put(mirror: &Path, relative: &str, bytes: &[u8]) {
    let path = mirror.join(ROOT).join(relative);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(path, bytes).unwrap();
}

fn read(mirror: &Path, relative: &str) -> Option<Vec<u8>> {
    std::fs::read(mirror.join(ROOT).join(relative)).ok()
}

fn md5_hex(bytes: &[u8]) -> String {
    hex(&Md5::digest(bytes))
}

fn folder(id: &str, name: &str) -> Value {
    json!({ "id": id, "name": name, "mimeType": FOLDER_MIME })
}

fn file(id: &str, name: &str, bytes: &[u8]) -> Value {
    json!({
        "id": id,
        "name": name,
        "mimeType": "application/octet-stream",
        "md5Checksum": md5_hex(bytes),
        "size": bytes.len().to_string(),
        "modifiedTime": "2026-12-01T10:00:00.000Z",
    })
}

fn children(id: &str) -> String {
    format!("'{id}' in parents and trashed=false")
}

async fn listing(server: &MockServer, query: &str, files: Vec<Value>) {
    Mock::given(method("GET"))
        .and(path("/drive/v3/files"))
        .and(query_param("q", query))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "files": files })))
        .mount(server)
        .await;
}

async fn content(server: &MockServer, id: &str, bytes: &[u8], times: u64) {
    Mock::given(method("GET"))
        .and(path(format!("/drive/v3/files/{id}")))
        .and(query_param("alt", "media"))
        .respond_with(ResponseTemplate::new(200).set_body_bytes(bytes.to_vec()))
        .expect(times)
        .mount(server)
        .await;
}

/// The multipart uploads Drive received, as text.
async fn multipart_bodies(server: &MockServer) -> Vec<String> {
    server
        .received_requests()
        .await
        .unwrap()
        .into_iter()
        .filter(|request| {
            request.url.path() == "/upload/drive/v3/files"
                && request.url.query().unwrap_or("").contains("multipart")
        })
        .map(|request| String::from_utf8_lossy(&request.body).into_owned())
        .collect()
}

#[tokio::test]
async fn pull_brings_down_other_devices_files_and_leaves_own_alone() {
    let server = MockServer::start().await;
    let dir = mirror("pull");
    listing(&server, ROOT_QUERY, vec![folder("R", "Cloudify")]).await;
    listing(
        &server,
        &children("R"),
        vec![
            folder("D", "devices"),
            folder("Y", "diary"),
            folder("B", "blobs"),
            folder("S", "settings"),
            folder("X", ".."),
            file("T", "stray.txt", b"x"),
        ],
    )
    .await;
    listing(
        &server,
        &children("D"),
        vec![
            file("d-mac", "mac.json", b"{\"id\":\"mac\"}"),
            file("d-phone", "phone.json", b"remote phone"),
        ],
    )
    .await;
    listing(
        &server,
        &children("Y"),
        vec![
            file("y-mac", "mac.jsonl", b"play\n"),
            file("y-mac-gone", "mac.gone.json", b"[]"),
            file("y-phone", "phone.jsonl", b"remote"),
        ],
    )
    .await;
    listing(
        &server,
        &children("B"),
        vec![
            file("b1", "abc.mp3", b"audio"),
            file("b-bad1", "..", b"evil"),
            file("b-bad2", "a/b", b"evil"),
            file("b-bad3", "..\\x", b"evil"),
        ],
    )
    .await;
    listing(
        &server,
        &children("S"),
        vec![
            file("s-mac", "mac.json", b"{}"),
            file("s-note", "notes.txt", b"hi"),
            json!({ "id": "s-doc", "name": "doc.json", "mimeType": "application/vnd.google-apps.document" }),
        ],
    )
    .await;
    content(&server, "d-mac", b"{\"id\":\"mac\"}", 1).await;
    content(&server, "y-mac", b"play\n", 1).await;
    content(&server, "y-mac-gone", b"[]", 1).await;
    content(&server, "b1", b"audio", 1).await;
    content(&server, "s-mac", b"{}", 1).await;
    for never in [
        "d-phone", "y-phone", "b-bad1", "b-bad2", "b-bad3", "s-note", "s-doc",
    ] {
        content(&server, never, b"no", 0).await;
    }
    // This device's own files stay as they are here.
    put(&dir, "devices/phone.json", b"local phone");

    let report = drive(&server).pull("token", &dir, "phone").await.unwrap();

    assert!(report.found);
    let mut downloaded = report.downloaded.clone();
    downloaded.sort();
    assert_eq!(
        downloaded,
        [
            "blobs/abc.mp3",
            "devices/mac.json",
            "diary/mac.gone.json",
            "diary/mac.jsonl",
            "settings/mac.json"
        ]
    );
    assert!(report.failed.is_empty());
    assert_eq!(read(&dir, "diary/mac.jsonl").unwrap(), b"play\n");
    assert_eq!(read(&dir, "devices/phone.json").unwrap(), b"local phone");
    assert!(read(&dir, "diary/phone.jsonl").is_none());
    assert!(read(&dir, "settings/notes.txt").is_none());
    assert!(!dir.join("x").exists() && !dir.join(ROOT).join("blobs/a").exists());
    // `..` folder, stray.txt; three bad blob names; phone.json, phone.jsonl; notes.txt, the Doc.
    assert_eq!(report.skipped, 2 + 3 + 2 + 2);
    // No half-written files left behind.
    assert!(read(&dir, "blobs/.abc.mp3.part").is_none());
}

#[tokio::test]
async fn pull_skips_what_the_mirror_already_has() {
    let server = MockServer::start().await;
    let dir = mirror("pull-unchanged");
    put(&dir, "settings/mac.json", b"{\"a\":1}");
    put(&dir, "diary/mac.jsonl", b"old\n");
    // A blob never changes: being here is enough, whatever Drive says of it.
    put(&dir, "blobs/abc.mp3", b"audio");
    listing(&server, ROOT_QUERY, vec![folder("R", "Cloudify")]).await;
    listing(
        &server,
        &children("R"),
        vec![
            folder("S", "settings"),
            folder("Y", "diary"),
            folder("B", "blobs"),
        ],
    )
    .await;
    listing(
        &server,
        &children("S"),
        vec![file("s", "mac.json", b"{\"a\":1}")],
    )
    .await;
    listing(
        &server,
        &children("Y"),
        vec![file("y", "mac.jsonl", b"old\nnew\n")],
    )
    .await;
    listing(
        &server,
        &children("B"),
        vec![file("b", "abc.mp3", b"other")],
    )
    .await;
    content(&server, "s", b"{\"a\":1}", 0).await;
    content(&server, "b", b"other", 0).await;
    content(&server, "y", b"old\nnew\n", 1).await;

    let report = drive(&server).pull("token", &dir, "phone").await.unwrap();

    assert_eq!(report.downloaded, ["diary/mac.jsonl"]);
    assert_eq!(report.unchanged, 2);
    assert_eq!(read(&dir, "diary/mac.jsonl").unwrap(), b"old\nnew\n");
}

#[tokio::test]
async fn pull_without_a_cloudify_folder_does_nothing() {
    let server = MockServer::start().await;
    let dir = mirror("pull-none");
    listing(&server, ROOT_QUERY, vec![]).await;
    let report = drive(&server).pull("token", &dir, "phone").await.unwrap();
    assert_eq!(report, PullReport::default());
}

#[tokio::test]
async fn a_download_that_does_not_match_its_md5_is_not_kept() {
    let server = MockServer::start().await;
    let dir = mirror("pull-corrupt");
    listing(&server, ROOT_QUERY, vec![folder("R", "Cloudify")]).await;
    listing(&server, &children("R"), vec![folder("S", "settings")]).await;
    listing(
        &server,
        &children("S"),
        vec![file("s", "mac.json", b"good"), file("t", "tv.json", b"tv")],
    )
    .await;
    content(&server, "s", b"broken", 1).await;
    content(&server, "t", b"tv", 1).await;

    let report = drive(&server).pull("token", &dir, "phone").await.unwrap();

    assert_eq!(report.failed, ["settings/mac.json"]);
    assert_eq!(report.downloaded, ["settings/tv.json"]);
    assert!(read(&dir, "settings/mac.json").is_none());
    assert!(read(&dir, "settings/.mac.json.part").is_none());
}

#[tokio::test]
async fn push_makes_the_folders_and_sends_only_own_files_and_blobs() {
    let server = MockServer::start().await;
    let dir = mirror("push-new");
    put(&dir, "devices/phone.json", b"{\"id\":\"phone\"}");
    put(&dir, "diary/phone.jsonl", b"play\n");
    put(&dir, "diary/mac.jsonl", b"not mine\n");
    put(&dir, "settings/mac.json", b"not mine");
    put(&dir, "blobs/abc.mp3", b"audio");
    put(&dir, "blobs/.abc2.mp3.part", b"half");
    listing(&server, ROOT_QUERY, vec![]).await;
    listing(&server, &children("R"), vec![]).await;
    for (name, parent, id) in [
        ("Cloudify", "root", "R"),
        ("devices", "R", "D"),
        ("diary", "R", "Y"),
        ("blobs", "R", "B"),
    ] {
        Mock::given(method("POST"))
            .and(path("/drive/v3/files"))
            .and(body_partial_json(
                json!({ "name": name, "mimeType": FOLDER_MIME, "parents": [parent] }),
            ))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "id": id })))
            .expect(1)
            .mount(&server)
            .await;
    }
    Mock::given(method("POST"))
        .and(path("/upload/drive/v3/files"))
        .and(query_param("uploadType", "multipart"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "id": "new" })))
        .expect(3)
        .mount(&server)
        .await;

    let report = drive(&server).push("token", &dir, "phone").await.unwrap();

    assert_eq!(report.created_folders, 4);
    assert_eq!(
        report.uploaded,
        ["blobs/abc.mp3", "devices/phone.json", "diary/phone.jsonl"]
    );
    assert!(report.failed.is_empty());
    let bodies = multipart_bodies(&server).await.join("\n");
    assert!(bodies.contains("\"name\":\"phone.jsonl\""));
    assert!(bodies.contains("\"parents\":[\"Y\"]"));
    assert!(bodies.contains("play\n"));
    assert!(!bodies.contains("not mine"));
    assert!(!bodies.contains("half"));
}

#[tokio::test]
async fn push_updates_a_changed_own_file_and_sends_each_blob_once() {
    let server = MockServer::start().await;
    let dir = mirror("push-update");
    put(&dir, "devices/phone.json", b"new");
    put(&dir, "settings/phone.json", b"same");
    put(&dir, "blobs/abc.mp3", b"audio");
    put(&dir, "blobs/def.jpg", b"cover");
    listing(&server, ROOT_QUERY, vec![folder("R", "Cloudify")]).await;
    listing(
        &server,
        &children("R"),
        vec![
            folder("D", "devices"),
            folder("S", "settings"),
            folder("B", "blobs"),
        ],
    )
    .await;
    listing(
        &server,
        &children("D"),
        vec![file("F1", "phone.json", b"old")],
    )
    .await;
    listing(
        &server,
        &children("S"),
        vec![file("F2", "phone.json", b"same")],
    )
    .await;
    listing(
        &server,
        &children("B"),
        vec![file("F3", "abc.mp3", b"audio")],
    )
    .await;
    Mock::given(method("PATCH"))
        .and(path("/upload/drive/v3/files/F1"))
        .and(query_param("uploadType", "media"))
        .respond_with(
            ResponseTemplate::new(200)
                .set_body_json(json!({ "id": "F1", "md5Checksum": md5_hex(b"new") })),
        )
        .expect(1)
        .mount(&server)
        .await;
    Mock::given(method("PATCH"))
        .and(path("/upload/drive/v3/files/F2"))
        .respond_with(ResponseTemplate::new(200))
        .expect(0)
        .mount(&server)
        .await;
    Mock::given(method("POST"))
        .and(path("/upload/drive/v3/files"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "id": "F4" })))
        .expect(1)
        .mount(&server)
        .await;
    Mock::given(method("POST"))
        .and(path("/drive/v3/files"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "id": "no" })))
        .expect(0)
        .mount(&server)
        .await;

    let report = drive(&server).push("token", &dir, "phone").await.unwrap();

    assert_eq!(report.uploaded, ["blobs/def.jpg", "devices/phone.json"]);
    assert_eq!(report.unchanged, 2);
    assert_eq!(report.created_folders, 0);
    let bodies = multipart_bodies(&server).await.join("\n");
    assert!(bodies.contains("\"name\":\"def.jpg\"") && bodies.contains("cover"));
}

#[tokio::test]
async fn a_big_blob_goes_up_in_pieces() {
    let server = MockServer::start().await;
    let dir = mirror("push-resumable");
    let piece = 256 * 1024;
    let size = piece * 2 + 1000;
    let bytes: Vec<u8> = (0..size).map(|i| (i % 251) as u8).collect();
    put(&dir, "blobs/big.mp3", &bytes);
    listing(&server, ROOT_QUERY, vec![folder("R", "Cloudify")]).await;
    listing(&server, &children("R"), vec![folder("B", "blobs")]).await;
    listing(&server, &children("B"), vec![]).await;
    Mock::given(method("POST"))
        .and(path("/upload/drive/v3/files"))
        .and(query_param("uploadType", "resumable"))
        .and(header("x-upload-content-length", size.to_string().as_str()))
        .and(body_partial_json(
            json!({ "name": "big.mp3", "parents": ["B"] }),
        ))
        .respond_with(
            ResponseTemplate::new(200)
                .insert_header("Location", format!("{}/upload/session/1", server.uri())),
        )
        .expect(1)
        .mount(&server)
        .await;
    let ranges = [
        (0, piece - 1, Some(piece - 1)),
        (piece, 2 * piece - 1, Some(2 * piece - 1)),
        (2 * piece, size - 1, None),
    ];
    for (start, end, kept) in ranges {
        let response = match kept {
            Some(kept) => {
                ResponseTemplate::new(308).insert_header("Range", format!("bytes=0-{kept}"))
            }
            None => ResponseTemplate::new(200)
                .set_body_json(json!({ "id": "big", "md5Checksum": md5_hex(&bytes) })),
        };
        Mock::given(method("PUT"))
            .and(path("/upload/session/1"))
            .and(header(
                "content-range",
                format!("bytes {start}-{end}/{size}").as_str(),
            ))
            .respond_with(response)
            .expect(1)
            .mount(&server)
            .await;
    }
    let mut drive = drive(&server);
    drive.simple_limit = 1024;
    drive.chunk = piece;

    let report = drive.push("token", &dir, "phone").await.unwrap();

    assert_eq!(report.uploaded, ["blobs/big.mp3"]);
    assert!(report.failed.is_empty());
}

#[tokio::test]
async fn an_upload_session_elsewhere_gets_no_token() {
    let server = MockServer::start().await;
    let dir = mirror("push-elsewhere");
    put(&dir, "blobs/big.mp3", &[7; 4096]);
    listing(&server, ROOT_QUERY, vec![folder("R", "Cloudify")]).await;
    listing(&server, &children("R"), vec![folder("B", "blobs")]).await;
    listing(&server, &children("B"), vec![]).await;
    Mock::given(method("POST"))
        .and(path("/upload/drive/v3/files"))
        .respond_with(
            ResponseTemplate::new(200).insert_header("Location", "https://example.com/session"),
        )
        .mount(&server)
        .await;
    let mut drive = drive(&server);
    drive.simple_limit = 1024;

    let report = drive.push("token", &dir, "phone").await.unwrap();

    assert_eq!(report.failed, ["blobs/big.mp3"]);
}

#[tokio::test]
async fn a_busy_drive_is_asked_again() {
    let server = MockServer::start().await;
    let dir = mirror("retry");
    Mock::given(method("GET"))
        .and(query_param("q", ROOT_QUERY))
        .respond_with(ResponseTemplate::new(503))
        .up_to_n_times(1)
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(query_param("q", ROOT_QUERY))
        .respond_with(ResponseTemplate::new(429))
        .up_to_n_times(1)
        .mount(&server)
        .await;
    listing(&server, ROOT_QUERY, vec![]).await;

    let report = drive(&server).pull("token", &dir, "phone").await.unwrap();
    assert!(!report.found);
}

#[tokio::test]
async fn a_drive_that_stays_busy_gives_up() {
    let server = MockServer::start().await;
    let dir = mirror("busy");
    Mock::given(method("GET"))
        .respond_with(ResponseTemplate::new(403).set_body_json(json!({
            "error": { "errors": [{ "reason": "userRateLimitExceeded" }], "code": 403 }
        })))
        .expect(4)
        .mount(&server)
        .await;
    let result = drive(&server).pull("token", &dir, "phone").await;
    assert!(matches!(result, Err(Error::RateLimited)));
}

#[tokio::test]
async fn a_refused_token_is_told_apart() {
    let server = MockServer::start().await;
    let dir = mirror("unauthorized");
    Mock::given(method("GET"))
        .and(header("authorization", "Bearer stale"))
        .respond_with(ResponseTemplate::new(401))
        .expect(2)
        .mount(&server)
        .await;
    let result = drive(&server).pull("stale", &dir, "phone").await;
    assert!(matches!(result, Err(Error::Unauthorized)));
    put(&dir, "devices/phone.json", b"{}");
    let result = drive(&server).push("stale", &dir, "phone").await;
    assert!(matches!(result, Err(Error::Unauthorized)));
}

#[tokio::test]
async fn unsafe_device_ids_are_refused() {
    let server = MockServer::start().await;
    let dir = mirror("device");
    for device in ["", "../x", "a/b", "a\\b", "a.b", "a b"] {
        assert!(matches!(
            drive(&server).pull("token", &dir, device).await,
            Err(Error::InvalidDevice)
        ));
        assert!(matches!(
            drive(&server).push("token", &dir, device).await,
            Err(Error::InvalidDevice)
        ));
    }
    assert!(server.received_requests().await.unwrap().is_empty());
}
