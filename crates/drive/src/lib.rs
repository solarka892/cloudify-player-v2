//! A local mirror of the `Cloudify` folder in Google Drive's My Drive, for
//! a phone that has no Drive app folder to sync through.
//!
//! On a computer, Google Drive for desktop keeps `My Drive/Cloudify/` on the
//! disk and `cloudsync` reads and writes it as a plain folder. A phone keeps
//! the same folder as a mirror in its own storage instead, and this crate
//! makes the mirror and Drive alike through the Drive REST API v3:
//!
//! - [`DriveMirror::pull`] brings down every other device's files that are
//!   new or changed, and blobs this phone does not have;
//! - [`DriveMirror::push`] sends up this device's own files that are new or
//!   changed, and blobs Drive does not have.
//!
//! The layout is `cloudsync`'s (see `cloudsync::folder`):
//!
//! ```text
//! Cloudify/
//!   devices/<device>.json
//!   <collection>/<device>.json
//!   blobs/<hash>.<ext>
//!   diary/<device>.jsonl
//!   diary/<device>.gone.json
//! ```
//!
//! Every device writes only files named after itself, and blobs never change
//! once written, so the two directions never fight over one file: pull never
//! touches this device's own files, push never sends anyone else's. Nothing
//! is ever deleted, here or in Drive. A file another device took away from
//! Drive stays in the mirror (the collections inside keep their tombstones,
//! so nothing comes back to life from it).
//!
//! The caller brings a fresh OAuth access token (scope
//! `https://www.googleapis.com/auth/drive`) for every call. It is sent only
//! to the Drive API's own address and never written anywhere.

#![forbid(unsafe_code)]

mod http;
mod names;
#[cfg(test)]
mod tests;

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::time::Duration;

use md5::{Digest, Md5};
use serde::Deserialize;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use url::Url;

pub use names::{is_own_file, valid_device};

/// The folder in My Drive (and in the mirror).
pub const ROOT: &str = "Cloudify";
/// The folder of content-named, never-changing files.
const BLOBS: &str = "blobs";
const FOLDER_MIME: &str = "application/vnd.google-apps.folder";
/// Docs, Sheets, shortcuts…: Drive-only types that are not files at all.
const GOOGLE_MIME_PREFIX: &str = "application/vnd.google-apps.";
const BASE: &str = "https://www.googleapis.com";
/// Files up to this size go up in one request; bigger ones in pieces.
const SIMPLE_LIMIT: u64 = 5 * 1024 * 1024;
/// One piece of a resumable upload; Drive wants a multiple of 256 KiB.
const CHUNK: usize = 8 * 1024 * 1024;
const TIMEOUT: Duration = Duration::from_secs(120);
const CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
const USER_AGENT: &str = "Cloudify";

#[derive(Debug, thiserror::Error)]
pub enum Error {
    /// Drive did not accept the token (401): get a fresh one and try again.
    #[error("Google Drive did not accept the sign-in")]
    Unauthorized,
    /// Drive kept asking to slow down (429, or 403 with a rate-limit reason).
    #[error("Google Drive asks to slow down")]
    RateLimited,
    /// Drive kept failing on its side (5xx).
    #[error("Google Drive failed on its side ({0})")]
    Server(u16),
    #[error("file error: {0}")]
    Io(#[from] std::io::Error),
    /// The network, or an answer this crate does not read.
    #[error("Google Drive could not be reached or answered oddly: {0}")]
    Http(String),
    /// The device id is not letters, digits, `-` and `_` only.
    #[error("not a usable device id")]
    InvalidDevice,
}

pub type Result<T> = std::result::Result<T, Error>;

/// What [`DriveMirror::pull`] did. Paths are relative to `Cloudify/`
/// (`diary/phone.jsonl`).
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct PullReport {
    /// Whether Drive has a `Cloudify` folder at all.
    pub found: bool,
    /// Files brought down (new or changed).
    pub downloaded: Vec<String>,
    /// Files the mirror already had as they are.
    pub unchanged: usize,
    /// This device's own files, Google-only types and names outside the
    /// layout (a `..`, a stray `notes.txt`), left alone.
    pub skipped: usize,
    /// Files that could not be brought down this time; the next pull tries again.
    pub failed: Vec<String>,
}

/// What [`DriveMirror::push`] did. Paths are relative to `Cloudify/`.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct PushReport {
    /// Folders made in Drive (`Cloudify` itself counts).
    pub created_folders: usize,
    /// Files sent up (new or changed).
    pub uploaded: Vec<String>,
    /// Files Drive already had as they are.
    pub unchanged: usize,
    /// Files that could not be sent this time; the next push tries again.
    pub failed: Vec<String>,
}

/// Talks to Google Drive for the mirror. Cheap to clone; keeps no state
/// between calls (folder ids are looked up anew in every call).
#[derive(Debug, Clone)]
pub struct DriveMirror {
    client: reqwest::Client,
    base: Url,
    /// The first wait before a retry; doubled each time.
    backoff: Duration,
    simple_limit: u64,
    chunk: usize,
}

/// A file or folder as Drive lists it.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RemoteFile {
    id: String,
    name: String,
    mime_type: String,
    md5_checksum: Option<String>,
    /// Drive sends sizes as strings.
    size: Option<String>,
    #[serde(default)]
    modified_time: String,
}

/// One folder of `Cloudify/` as Drive has it: its id and its files by name.
struct RemoteFolder {
    id: String,
    files: BTreeMap<String, RemoteFile>,
}

impl DriveMirror {
    /// Talks to the real Drive API.
    pub fn new() -> Result<Self> {
        Self::with_base(BASE)
    }

    /// Talks to another address (a fake Drive in tests).
    pub fn with_base(base: &str) -> Result<Self> {
        let base = Url::parse(base).map_err(|error| Error::Http(error.to_string()))?;
        let client = reqwest::Client::builder()
            .user_agent(USER_AGENT)
            .timeout(TIMEOUT)
            .connect_timeout(CONNECT_TIMEOUT)
            .build()
            .map_err(|error| Error::Http(error.without_url().to_string()))?;
        Ok(Self {
            client,
            base,
            backoff: Duration::from_millis(500),
            simple_limit: SIMPLE_LIMIT,
            chunk: CHUNK,
        })
    }

    /// Brings the mirror at `mirror/Cloudify/` up to date with Drive's
    /// `My Drive/Cloudify/`. `mirror` stands for My Drive, so
    /// `cloudsync::Folder::inside(mirror)` reads the result.
    ///
    /// Downloads every file of another device that the mirror lacks or has
    /// with another MD5, and every blob the mirror lacks. Each file is
    /// written beside its place and renamed over it, so a half-downloaded
    /// file is never read. This device's own files are never touched.
    ///
    /// One file failing is counted in [`PullReport::failed`] and the rest go
    /// on; a refused token or a Drive that keeps asking to slow down stops
    /// the whole pull.
    pub async fn pull(&self, token: &str, mirror: &Path, device: &str) -> Result<PullReport> {
        check_device(device)?;
        let local = mirror.join(ROOT);
        let mut report = PullReport::default();
        let Some(root) = self.find_root(token).await? else {
            return Ok(report);
        };
        report.found = true;
        let (folders, stray) = self.list_folders(token, &root).await?;
        report.skipped += stray;
        for (folder, remote) in folders {
            let (files, stray) = self.list_files(token, &remote).await?;
            report.skipped += stray;
            for (name, file) in files {
                let blob = folder == BLOBS;
                // Outside the layout (`notes.txt`), or this device's own.
                if !blob && names::owner(&name).is_none_or(|owner| owner == device) {
                    report.skipped += 1;
                    continue;
                }
                let path = local.join(&folder).join(&name);
                let relative = format!("{folder}/{name}");
                if blob && is_file(&path).await || !blob && same_as(&path, &file).await? {
                    report.unchanged += 1;
                    continue;
                }
                match self.download(token, &file, &path).await {
                    Ok(()) => report.downloaded.push(relative),
                    Err(error) if fatal(&error) => return Err(error),
                    Err(_) => report.failed.push(relative),
                }
            }
        }
        Ok(report)
    }

    /// Sends this device's own files and any blobs Drive lacks from
    /// `mirror/Cloudify/` to `My Drive/Cloudify/`, making the folders that
    /// are not there yet.
    ///
    /// An own file (`<device>.json`, `<device>.jsonl`, `<device>.gone.json`
    /// in any folder but `blobs`) goes up when Drive lacks it or has another
    /// MD5; a blob only when Drive lacks it. Other devices' files are never
    /// sent and nothing in Drive is ever deleted.
    ///
    /// One file failing is counted in [`PushReport::failed`] and the rest go
    /// on; a refused token or a Drive that keeps asking to slow down stops
    /// the whole push.
    pub async fn push(&self, token: &str, mirror: &Path, device: &str) -> Result<PushReport> {
        check_device(device)?;
        let local = mirror.join(ROOT);
        let mut report = PushReport::default();
        let outgoing = outgoing(&local, device).await?;
        if outgoing.is_empty() {
            return Ok(report);
        }
        let root = match self.find_root(token).await? {
            Some(root) => root,
            None => {
                report.created_folders += 1;
                self.create_folder(token, ROOT, "root").await?
            }
        };
        let (mut folders, _) = self.list_folders(token, &root).await?;
        for (folder, files) in outgoing {
            let remote = match folders.get(&folder) {
                Some(id) => {
                    let (files, _) = self.list_files(token, id).await?;
                    RemoteFolder {
                        id: id.clone(),
                        files,
                    }
                }
                None => {
                    let id = self.create_folder(token, &folder, &root).await?;
                    report.created_folders += 1;
                    folders.insert(folder.clone(), id.clone());
                    RemoteFolder {
                        id,
                        files: BTreeMap::new(),
                    }
                }
            };
            for (name, path) in files {
                let relative = format!("{folder}/{name}");
                let existing = remote.files.get(&name);
                let result = match existing {
                    Some(_) if folder == BLOBS => {
                        report.unchanged += 1;
                        continue;
                    }
                    Some(file) => match md5_file(&path).await {
                        Ok(md5) if file.md5_checksum.as_deref() == Some(md5.as_str()) => {
                            report.unchanged += 1;
                            continue;
                        }
                        Ok(_) => self.upload(token, Target::Update(&file.id), &path).await,
                        Err(error) => Err(error.into()),
                    },
                    None => {
                        let target = Target::Create {
                            parent: &remote.id,
                            name: &name,
                        };
                        self.upload(token, target, &path).await
                    }
                };
                match result {
                    Ok(()) => report.uploaded.push(relative),
                    Err(error) if fatal(&error) => return Err(error),
                    Err(_) => report.failed.push(relative),
                }
            }
        }
        Ok(report)
    }
}

/// Errors that stop a whole pull or push: going on file by file would only
/// fail the same way (and spend the rate limit).
fn fatal(error: &Error) -> bool {
    matches!(error, Error::Unauthorized | Error::RateLimited)
}

fn check_device(device: &str) -> Result<()> {
    if valid_device(device) {
        Ok(())
    } else {
        Err(Error::InvalidDevice)
    }
}

/// Where an upload goes: a new file in a folder, or over an existing one.
#[derive(Debug, Clone, Copy)]
enum Target<'a> {
    Create { parent: &'a str, name: &'a str },
    Update(&'a str),
}

/// The mirror's files this device may send, by folder: its own files, and
/// every blob. Names outside the layout and dot-files (half-written `.part`
/// files) are left out.
async fn outgoing(local: &Path, device: &str) -> Result<BTreeMap<String, Vec<(String, PathBuf)>>> {
    let mut found = BTreeMap::new();
    let mut folders = match tokio::fs::read_dir(local).await {
        Ok(folders) => folders,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(found),
        Err(error) => return Err(error.into()),
    };
    while let Some(entry) = folders.next_entry().await? {
        let folder = entry.file_name().to_string_lossy().into_owned();
        if !entry.file_type().await?.is_dir() || !names::valid_folder(&folder) {
            continue;
        }
        let blob = folder == BLOBS;
        let mut files = Vec::new();
        let mut entries = tokio::fs::read_dir(entry.path()).await?;
        while let Some(file) = entries.next_entry().await? {
            let name = file.file_name().to_string_lossy().into_owned();
            let wanted = if blob {
                names::valid_blob(&name)
            } else {
                is_own_file(&name, device)
            };
            if wanted && file.file_type().await?.is_file() {
                files.push((name, file.path()));
            }
        }
        if !files.is_empty() {
            files.sort();
            found.insert(folder, files);
        }
    }
    Ok(found)
}

async fn is_file(path: &Path) -> bool {
    tokio::fs::metadata(path)
        .await
        .is_ok_and(|meta| meta.is_file())
}

/// Whether the mirror already has this remote file as it is: by MD5, or by
/// size when Drive gives no MD5.
async fn same_as(path: &Path, file: &RemoteFile) -> Result<bool> {
    let meta = match tokio::fs::metadata(path).await {
        Ok(meta) if meta.is_file() => meta,
        Ok(_) => return Ok(false),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(false),
        Err(error) => return Err(error.into()),
    };
    match &file.md5_checksum {
        Some(md5) => Ok(md5_file(path).await? == *md5),
        None => Ok(file.size.as_deref() == Some(meta.len().to_string().as_str())),
    }
}

/// A file's MD5 as lowercase hex, as Drive writes `md5Checksum`.
async fn md5_file(path: &Path) -> std::io::Result<String> {
    let mut file = tokio::fs::File::open(path).await?;
    let mut hasher = Md5::new();
    let mut buffer = vec![0; 1 << 16];
    loop {
        let read = file.read(&mut buffer).await?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    Ok(hex(&hasher.finalize()))
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

/// The hidden name a file is written under before it takes its place, as
/// `cloudsync` does (it skips dot-files).
fn part_of(path: &Path) -> PathBuf {
    let name = path
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    path.with_file_name(format!(".{name}.part"))
}

/// Writes a download beside its place, checks it, and renames it over.
async fn write_atomic_from(
    path: &Path,
    mut response: reqwest::Response,
    expected_md5: Option<&str>,
) -> Result<()> {
    if let Some(folder) = path.parent() {
        tokio::fs::create_dir_all(folder).await?;
    }
    let part = part_of(path);
    let result = async {
        let mut file = tokio::fs::File::create(&part).await?;
        let mut hasher = Md5::new();
        while let Some(chunk) = response
            .chunk()
            .await
            .map_err(|error| Error::Http(error.without_url().to_string()))?
        {
            hasher.update(&chunk);
            file.write_all(&chunk).await?;
        }
        file.sync_all().await?;
        drop(file);
        if let Some(expected) = expected_md5
            && hex(&hasher.finalize()) != expected
        {
            return Err(Error::Http("the download does not match its MD5".into()));
        }
        tokio::fs::rename(&part, path).await?;
        Ok(())
    }
    .await;
    if result.is_err() {
        let _ = tokio::fs::remove_file(&part).await;
    }
    result
}
