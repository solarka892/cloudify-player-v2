//! The Drive API calls: listing, folders, downloads and the three kinds of
//! upload (multipart, media, resumable), with retries for a busy Drive.

use std::collections::BTreeMap;
use std::path::Path;

use md5::{Digest, Md5};
use reqwest::header::{CONTENT_RANGE, CONTENT_TYPE, LOCATION};
use reqwest::{RequestBuilder, Response, StatusCode};
use serde::Deserialize;
use serde_json::json;
use tokio::io::{AsyncReadExt, AsyncSeekExt};
use url::Url;

use crate::{
    DriveMirror, Error, FOLDER_MIME, GOOGLE_MIME_PREFIX, ROOT, RemoteFile, Result, Target, hex,
    names, write_atomic_from,
};

/// Retries after the first try, for 429, 5xx and a dropped connection.
const RETRIES: u32 = 3;
const LIST_FIELDS: &str =
    "nextPageToken,files(id,name,mimeType,md5Checksum,size,modifiedTime,parents)";
const UPLOAD_FIELDS: &str = "id,md5Checksum";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Page {
    #[serde(default)]
    files: Vec<RemoteFile>,
    next_page_token: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Uploaded {
    id: Option<String>,
    md5_checksum: Option<String>,
}

/// Where a resumable upload stands.
enum Resume {
    /// Drive has every byte before this offset.
    At(u64),
    /// Drive has the whole file.
    Done(Response),
}

/// Drive ids are letters, digits, `-` and `_`; anything else is refused
/// before it goes into a path or a query.
fn check_id(id: &str) -> Result<&str> {
    if !id.is_empty()
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'))
    {
        Ok(id)
    } else {
        Err(Error::Http(
            "Drive gave an id this crate does not use".into(),
        ))
    }
}

fn net(error: reqwest::Error) -> Error {
    Error::Http(error.without_url().to_string())
}

fn mime_of(name: &str) -> &'static str {
    if name.ends_with(".json") {
        "application/json"
    } else {
        "application/octet-stream"
    }
}

/// The end of the `Range: bytes=0-N` Drive sends with a 308: the next offset.
fn next_offset(response: &Response) -> u64 {
    response
        .headers()
        .get("range")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.rsplit('-').next())
        .and_then(|end| end.parse::<u64>().ok())
        .map_or(0, |end| end + 1)
}

impl DriveMirror {
    fn url(&self, path: &str) -> Result<Url> {
        self.base
            .join(path)
            .map_err(|error| Error::Http(error.to_string()))
    }

    /// Sends a request, trying again with a growing wait when Drive is busy
    /// (429, a 403 with a rate-limit reason, 5xx) or the connection drops.
    pub(crate) async fn send(
        &self,
        token: &str,
        make: impl Fn() -> RequestBuilder,
    ) -> Result<Response> {
        let mut attempt = 0;
        loop {
            let error = match make().bearer_auth(token).send().await {
                Ok(response) if response.status().is_success() => return Ok(response),
                Ok(response) => {
                    let status = response.status().as_u16();
                    let body = response.text().await.unwrap_or_default();
                    match status {
                        401 => return Err(Error::Unauthorized),
                        429 => Error::RateLimited,
                        403 if body.contains("rateLimitExceeded")
                            || body.contains("RateLimitExceeded") =>
                        {
                            Error::RateLimited
                        }
                        500..=599 => Error::Server(status),
                        _ => {
                            let short: String = body.chars().take(200).collect();
                            return Err(Error::Http(format!("{status}: {short}")));
                        }
                    }
                }
                Err(error) if error.is_timeout() || error.is_connect() => net(error),
                Err(error) => return Err(net(error)),
            };
            if attempt >= RETRIES {
                return Err(error);
            }
            tokio::time::sleep(self.backoff * 2u32.pow(attempt)).await;
            attempt += 1;
        }
    }

    /// Every file a query finds, page after page, oldest first.
    async fn list(&self, token: &str, query: &str) -> Result<Vec<RemoteFile>> {
        let url = self.url("drive/v3/files")?;
        let mut found = Vec::new();
        let mut page_token: Option<String> = None;
        loop {
            let response = self
                .send(token, || {
                    let mut request = self.client.get(url.clone()).query(&[
                        ("q", query),
                        ("fields", LIST_FIELDS),
                        ("pageSize", "1000"),
                        ("orderBy", "createdTime"),
                        ("spaces", "drive"),
                    ]);
                    if let Some(page) = &page_token {
                        request = request.query(&[("pageToken", page.as_str())]);
                    }
                    request
                })
                .await?;
            let page: Page = response.json().await.map_err(net)?;
            found.extend(page.files);
            match page.next_page_token {
                Some(next) if !next.is_empty() => page_token = Some(next),
                _ => return Ok(found),
            }
        }
    }

    /// The `Cloudify` folder at the top of My Drive. With several (two
    /// devices made one at once), the oldest.
    pub(crate) async fn find_root(&self, token: &str) -> Result<Option<String>> {
        let query = format!(
            "'root' in parents and name='{ROOT}' and mimeType='{FOLDER_MIME}' and trashed=false"
        );
        let found = self.list(token, &query).await?;
        found
            .into_iter()
            .find(|file| file.mime_type == FOLDER_MIME && file.name == ROOT)
            .map(|file| check_id(&file.id).map(str::to_owned))
            .transpose()
    }

    /// The folders inside `Cloudify` by name (the oldest of same-named
    /// ones), and how many other things lie there (outside the layout).
    pub(crate) async fn list_folders(
        &self,
        token: &str,
        root: &str,
    ) -> Result<(BTreeMap<String, String>, usize)> {
        let query = format!("'{}' in parents and trashed=false", check_id(root)?);
        let mut folders = BTreeMap::new();
        let mut stray = 0;
        for file in self.list(token, &query).await? {
            if file.mime_type == FOLDER_MIME
                && names::valid_folder(&file.name)
                && check_id(&file.id).is_ok()
            {
                folders.entry(file.name).or_insert(file.id);
            } else {
                stray += 1;
            }
        }
        Ok((folders, stray))
    }

    /// The files of one folder by name, and how many other things lie there
    /// (subfolders, Google-only types, names that are not safe). With
    /// same-named files (Drive allows them), the last changed one.
    pub(crate) async fn list_files(
        &self,
        token: &str,
        folder: &str,
    ) -> Result<(BTreeMap<String, RemoteFile>, usize)> {
        let query = format!("'{}' in parents and trashed=false", check_id(folder)?);
        let mut files: BTreeMap<String, RemoteFile> = BTreeMap::new();
        let mut stray = 0;
        for file in self.list(token, &query).await? {
            if file.mime_type.starts_with(GOOGLE_MIME_PREFIX)
                || !names::valid_blob(&file.name)
                || check_id(&file.id).is_err()
            {
                stray += 1;
                continue;
            }
            match files.get(&file.name) {
                Some(kept) if kept.modified_time >= file.modified_time => stray += 1,
                Some(_) => {
                    stray += 1;
                    files.insert(file.name.clone(), file);
                }
                None => {
                    files.insert(file.name.clone(), file);
                }
            }
        }
        Ok((files, stray))
    }

    /// Makes a folder and gives its id.
    pub(crate) async fn create_folder(
        &self,
        token: &str,
        name: &str,
        parent: &str,
    ) -> Result<String> {
        let url = self.url("drive/v3/files")?;
        let body = json!({ "name": name, "mimeType": FOLDER_MIME, "parents": [parent] });
        let response = self
            .send(token, || {
                self.client
                    .post(url.clone())
                    .query(&[("fields", "id")])
                    .json(&body)
            })
            .await?;
        let made: Uploaded = response.json().await.map_err(net)?;
        made.id
            .ok_or_else(|| Error::Http("Drive made a folder without an id".into()))
            .and_then(|id| check_id(&id).map(str::to_owned))
    }

    /// Brings one file down to `path` (written beside it, checked, renamed over).
    pub(crate) async fn download(&self, token: &str, file: &RemoteFile, path: &Path) -> Result<()> {
        let url = self.url(&format!("drive/v3/files/{}", check_id(&file.id)?))?;
        let response = self
            .send(token, || {
                self.client.get(url.clone()).query(&[("alt", "media")])
            })
            .await?;
        write_atomic_from(path, response, file.md5_checksum.as_deref()).await
    }

    /// Sends a local file up: in one request when small, in pieces when big.
    pub(crate) async fn upload(&self, token: &str, target: Target<'_>, path: &Path) -> Result<()> {
        let size = tokio::fs::metadata(path).await?.len();
        let name = path
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default();
        let mime = mime_of(&name);
        if size > self.simple_limit {
            return self.upload_resumable(token, target, path, size, mime).await;
        }
        let bytes = tokio::fs::read(path).await?;
        let md5 = hex(&Md5::digest(&bytes));
        let response = match target {
            Target::Create { parent, name } => {
                let url = self.url("upload/drive/v3/files")?;
                let boundary = format!("cloudify-{md5}");
                let meta = json!({ "name": name, "parents": [parent] });
                let mut body = format!(
                    "--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{meta}\r\n\
                     --{boundary}\r\nContent-Type: {mime}\r\n\r\n"
                )
                .into_bytes();
                body.extend_from_slice(&bytes);
                body.extend_from_slice(format!("\r\n--{boundary}--\r\n").as_bytes());
                self.send(token, || {
                    self.client
                        .post(url.clone())
                        .query(&[("uploadType", "multipart"), ("fields", UPLOAD_FIELDS)])
                        .header(
                            CONTENT_TYPE,
                            format!("multipart/related; boundary={boundary}"),
                        )
                        .body(body.clone())
                })
                .await?
            }
            Target::Update(id) => {
                let url = self.url(&format!("upload/drive/v3/files/{}", check_id(id)?))?;
                self.send(token, || {
                    self.client
                        .patch(url.clone())
                        .query(&[("uploadType", "media"), ("fields", UPLOAD_FIELDS)])
                        .header(CONTENT_TYPE, mime)
                        .body(bytes.clone())
                })
                .await?
            }
        };
        check_uploaded(response, &md5).await
    }

    /// A resumable upload: a session first, then the file in pieces. When a
    /// piece fails, Drive is asked how far it got and the upload goes on
    /// from there.
    async fn upload_resumable(
        &self,
        token: &str,
        target: Target<'_>,
        path: &Path,
        size: u64,
        mime: &str,
    ) -> Result<()> {
        let (start, meta) = match target {
            Target::Create { parent, name } => (
                (reqwest::Method::POST, self.url("upload/drive/v3/files")?),
                json!({ "name": name, "parents": [parent] }),
            ),
            Target::Update(id) => (
                (
                    reqwest::Method::PATCH,
                    self.url(&format!("upload/drive/v3/files/{}", check_id(id)?))?,
                ),
                json!({}),
            ),
        };
        let response = self
            .send(token, || {
                self.client
                    .request(start.0.clone(), start.1.clone())
                    .query(&[("uploadType", "resumable"), ("fields", UPLOAD_FIELDS)])
                    .header("X-Upload-Content-Type", mime)
                    .header("X-Upload-Content-Length", size)
                    .json(&meta)
            })
            .await?;
        let session = response
            .headers()
            .get(LOCATION)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| Url::parse(value).ok())
            .ok_or_else(|| Error::Http("Drive gave no upload session".into()))?;
        // The token goes nowhere but the Drive API's own address.
        if session.origin() != self.base.origin() {
            return Err(Error::Http(
                "Drive's upload session points elsewhere".into(),
            ));
        }

        let md5 = md5_of(path).await?;
        let mut file = tokio::fs::File::open(path).await?;
        let mut offset = 0;
        let mut failures = 0;
        loop {
            let len = (size - offset).min(self.chunk as u64);
            let mut piece = vec![0; len as usize];
            file.seek(std::io::SeekFrom::Start(offset)).await?;
            file.read_exact(&mut piece).await?;
            let end = offset + len - 1;
            let sent = self
                .client
                .put(session.clone())
                .bearer_auth(token)
                .header(CONTENT_RANGE, format!("bytes {offset}-{end}/{size}"))
                .body(piece)
                .send()
                .await;
            let failed = match sent {
                Ok(response) => match response.status() {
                    StatusCode::OK | StatusCode::CREATED => {
                        return check_uploaded(response, &md5).await;
                    }
                    StatusCode::PERMANENT_REDIRECT => {
                        offset = next_offset(&response);
                        failures = 0;
                        continue;
                    }
                    StatusCode::UNAUTHORIZED => return Err(Error::Unauthorized),
                    StatusCode::TOO_MANY_REQUESTS => Error::RateLimited,
                    status if status.is_server_error() => Error::Server(status.as_u16()),
                    status => {
                        return Err(Error::Http(format!("upload piece answered {status}")));
                    }
                },
                Err(error) if error.is_timeout() || error.is_connect() || error.is_request() => {
                    net(error)
                }
                Err(error) => return Err(net(error)),
            };
            failures += 1;
            if failures > RETRIES {
                return Err(failed);
            }
            tokio::time::sleep(self.backoff * 2u32.pow(failures - 1)).await;
            match self.resume_status(token, &session, size).await? {
                Resume::At(at) => offset = at,
                Resume::Done(response) => return check_uploaded(response, &md5).await,
            }
        }
    }

    /// Asks Drive how much of a resumable upload it has.
    async fn resume_status(&self, token: &str, session: &Url, size: u64) -> Result<Resume> {
        let response = self
            .client
            .put(session.clone())
            .bearer_auth(token)
            .header(CONTENT_RANGE, format!("bytes */{size}"))
            .send()
            .await
            .map_err(net)?;
        match response.status() {
            StatusCode::OK | StatusCode::CREATED => Ok(Resume::Done(response)),
            StatusCode::PERMANENT_REDIRECT => Ok(Resume::At(next_offset(&response))),
            StatusCode::UNAUTHORIZED => Err(Error::Unauthorized),
            status => Err(Error::Http(format!("upload session answered {status}"))),
        }
    }
}

/// Checks the MD5 Drive computed for what it received, when it gives one.
async fn check_uploaded(response: Response, md5: &str) -> Result<()> {
    let uploaded: Uploaded = response.json().await.map_err(net)?;
    match uploaded.md5_checksum {
        Some(remote) if remote != md5 => Err(Error::Http(
            "Drive received other bytes than were sent".into(),
        )),
        _ => Ok(()),
    }
}

async fn md5_of(path: &Path) -> Result<String> {
    Ok(crate::md5_file(path).await?)
}
