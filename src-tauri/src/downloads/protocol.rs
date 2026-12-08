//! The app's own `cloudify:` protocol: how the window reads saved tracks and
//! their covers without knowing where they are on disk.
//!
//! - `cloudify://localhost/track/<id>` (on Windows and Android
//!   `http://cloudify.localhost/track/<id>`): the saved audio, in byte ranges,
//!   as `<audio>` asks for it;
//! - `…/cover/<id>`: the saved cover.
//!
//! - `…/local/<id>` and `…/local-cover/<id>`: the person's own files.
//! - `…/stream/<id>`: a stream joined into a file for the player (`stream_files`).
//!
//! Only saved tracks and own files answer; everything else is a 404. The audio is sent
//! with `Access-Control-Allow-Origin: *` so it can go through Web Audio (the
//! equaliser), like SoundCloud's own CDN.

use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

use tauri::http::{Request, Response, StatusCode, header};

use super::DownloadsState;
use crate::local_files::{LocalFilesState, mime_of};
use crate::stream_files::StreamFilesState;

/// The most one answer carries; the player asks again for the rest.
const MAX_PIECE: u64 = 2 * 1024 * 1024;

pub fn handle(
    downloads: &DownloadsState,
    local: &LocalFilesState,
    streams: &StreamFilesState,
    request: &Request<Vec<u8>>,
) -> Response<Vec<u8>> {
    let path = percent_decode(request.uri().path());
    let mut parts = path.trim_start_matches('/').split('/');
    let (what, id, rest) = (parts.next(), parts.next(), parts.next());
    let Some(id) = id.and_then(|id| id.parse::<u64>().ok()) else {
        return status(StatusCode::NOT_FOUND);
    };
    if rest.is_some() {
        return status(StatusCode::NOT_FOUND);
    }
    let found = match what {
        Some("track") => downloads.file(id),
        Some("cover") => downloads.cover(id),
        // The person's own files: where they are on disk, never named in the address.
        Some("local") => local.path(id).map(|path| {
            let mime = mime_of(&path);
            (path, mime)
        }),
        Some("local-cover") => local.cover(id),
        Some("stream") => streams.file(id),
        _ => None,
    };
    let Some((file, mime)) = found else {
        return status(StatusCode::NOT_FOUND);
    };
    let range = request
        .headers()
        .get(header::RANGE)
        .and_then(|value| value.to_str().ok());
    serve(&file, mime, range).unwrap_or_else(|_| status(StatusCode::NOT_FOUND))
}

fn serve(path: &Path, mime: &str, range: Option<&str>) -> std::io::Result<Response<Vec<u8>>> {
    let mut file = File::open(path)?;
    let total = file.metadata()?.len();
    let builder = Response::builder()
        .header(header::CONTENT_TYPE, mime)
        .header(header::ACCEPT_RANGES, "bytes")
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .header(header::CACHE_CONTROL, "no-store");
    let Some(range) = range else {
        let mut body = Vec::with_capacity(total as usize);
        file.read_to_end(&mut body)?;
        return Ok(builder
            .status(StatusCode::OK)
            .header(header::CONTENT_LENGTH, body.len())
            .body(body)
            .unwrap_or_default());
    };
    let Some((start, end)) = parse_range(range, total) else {
        return Ok(builder
            .status(StatusCode::RANGE_NOT_SATISFIABLE)
            .header(header::CONTENT_RANGE, format!("bytes */{total}"))
            .body(Vec::new())
            .unwrap_or_default());
    };
    let end = end.min(start + MAX_PIECE - 1);
    let mut body = vec![0; (end - start + 1) as usize];
    file.seek(SeekFrom::Start(start))?;
    file.read_exact(&mut body)?;
    Ok(builder
        .status(StatusCode::PARTIAL_CONTENT)
        .header(
            header::CONTENT_RANGE,
            format!("bytes {start}-{end}/{total}"),
        )
        .header(header::CONTENT_LENGTH, body.len())
        .body(body)
        .unwrap_or_default())
}

/// `bytes=START-END`, `bytes=START-` or `bytes=-SUFFIX`, inclusive, inside
/// the file; one range only.
fn parse_range(header: &str, total: u64) -> Option<(u64, u64)> {
    let spec = header.trim().strip_prefix("bytes=")?;
    if spec.contains(',') || total == 0 {
        return None;
    }
    let (from, to) = spec.split_once('-')?;
    let (from, to) = (from.trim(), to.trim());
    let (start, end) = if from.is_empty() {
        let suffix: u64 = to.parse().ok()?;
        if suffix == 0 {
            return None;
        }
        (total.saturating_sub(suffix), total - 1)
    } else {
        let start: u64 = from.parse().ok()?;
        let end = if to.is_empty() {
            total - 1
        } else {
            to.parse::<u64>().ok()?.min(total - 1)
        };
        (start, end)
    };
    (start <= end && start < total).then_some((start, end))
}

fn percent_decode(text: &str) -> String {
    let bytes = text.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut at = 0;
    while at < bytes.len() {
        if bytes[at] == b'%'
            && let Some(hex) = bytes.get(at + 1..at + 3)
            && let Ok(text) = std::str::from_utf8(hex)
            && let Ok(byte) = u8::from_str_radix(text, 16)
        {
            out.push(byte);
            at += 3;
            continue;
        }
        out.push(bytes[at]);
        at += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn status(code: StatusCode) -> Response<Vec<u8>> {
    Response::builder()
        .status(code)
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .body(Vec::new())
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_ranges_the_way_players_ask() {
        assert_eq!(parse_range("bytes=0-1", 100), Some((0, 1)));
        assert_eq!(parse_range("bytes=0-", 100), Some((0, 99)));
        assert_eq!(parse_range("bytes=90-200", 100), Some((90, 99)));
        assert_eq!(parse_range("bytes=-10", 100), Some((90, 99)));
        assert_eq!(parse_range("bytes=-500", 100), Some((0, 99)));
        assert_eq!(parse_range("bytes=100-", 100), None);
        assert_eq!(parse_range("bytes=5-2", 100), None);
        assert_eq!(parse_range("bytes=0-1,5-6", 100), None);
        assert_eq!(parse_range("items=0-1", 100), None);
        assert_eq!(parse_range("bytes=0-", 0), None);
    }

    #[test]
    fn decodes_paths() {
        assert_eq!(percent_decode("/track%2F123"), "/track/123");
        assert_eq!(percent_decode("/a%zz"), "/a%zz");
        assert_eq!(percent_decode("/plain"), "/plain");
    }

    #[test]
    fn serves_pieces_of_a_file() {
        let folder = std::env::temp_dir().join(format!("cloudify-proto-{}", std::process::id()));
        std::fs::create_dir_all(&folder).unwrap();
        let path = folder.join("1.m4a");
        std::fs::write(&path, b"0123456789").unwrap();
        let piece = serve(&path, "audio/mp4", Some("bytes=2-5")).unwrap();
        assert_eq!(piece.status(), StatusCode::PARTIAL_CONTENT);
        assert_eq!(piece.body(), b"2345");
        assert_eq!(piece.headers()[header::CONTENT_RANGE], "bytes 2-5/10");
        assert_eq!(piece.headers()[header::ACCESS_CONTROL_ALLOW_ORIGIN], "*");
        let whole = serve(&path, "audio/mp4", None).unwrap();
        assert_eq!(whole.status(), StatusCode::OK);
        assert_eq!(whole.body(), b"0123456789");
        let outside = serve(&path, "audio/mp4", Some("bytes=50-")).unwrap();
        assert_eq!(outside.status(), StatusCode::RANGE_NOT_SATISFIABLE);
        std::fs::remove_dir_all(folder).unwrap();
    }
}
