//! The shared folder: `<cloud>/Cloudify/`, laid out so that each computer
//! only ever writes its own files and the cloud's app never has two
//! computers' edits of one file to choose between.
//!
//! ```text
//! Cloudify/
//!   devices/<device>.json          who this computer is, when it last synced
//!   <collection>/<device>.json     a collection as that computer knows it
//!                                  (settings, later-<account>, files)
//!   blobs/<hash>.<ext>             the own files' audio and covers, named by
//!                                  content, so the same song is one file
//!   diary/<device>.jsonl           that computer's own plays, one per line,
//!                                  only ever appended to
//!   diary/<device>.gone.json       plays taken out of the diary there
//! ```
//!
//! Every file is written beside its place first and then renamed over it,
//! so the cloud's app never carries a half-written file to another computer.

use std::io::{Read, Write};
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::merge::Collection;

/// The folder Cloudify makes inside the cloud's.
pub const ROOT: &str = "Cloudify";
/// The collection files' format; a newer one is still read (unknown fields are skipped).
const FORMAT: u32 = 1;

/// Who a computer is, as the others see it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Device {
    pub id: String,
    /// The computer's name (`MacBook Air`).
    pub name: String,
    /// When it last synced, ms.
    pub synced_at: i64,
}

#[derive(Serialize, Deserialize)]
struct CollectionFile {
    format: u32,
    device: String,
    entries: Collection,
}

/// How a file in the shared folder is doing on this computer.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Blob {
    /// Here, ready to read.
    Ready(PathBuf),
    /// The cloud knows it but has not brought it down yet (iCloud's
    /// `.name.icloud` stand-in): try again later.
    Coming,
    /// Not here at all (yet): its writer's cloud has not sent it.
    Missing,
}

/// The shared folder of one cloud.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Folder {
    root: PathBuf,
}

impl Folder {
    /// Cloudify's folder inside a cloud's synced folder (`<cloud>/Cloudify`).
    pub fn inside(cloud: &Path) -> Self {
        Self {
            root: cloud.join(ROOT),
        }
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    /// Makes the folder and its parts, when they are not there yet.
    pub fn prepare(&self) -> std::io::Result<()> {
        for part in ["devices", "blobs", "diary"] {
            std::fs::create_dir_all(self.root.join(part))?;
        }
        Ok(())
    }

    /// Whether the folder is still there (the cloud's app may have been signed out).
    pub fn reachable(&self) -> bool {
        self.root.join("devices").is_dir()
    }

    // Devices ----------------------------------------------------------------

    pub fn write_device(&self, device: &Device) -> std::io::Result<()> {
        let path = self
            .root
            .join("devices")
            .join(format!("{}.json", safe(&device.id)));
        write_atomic(&path, &serde_json::to_vec_pretty(device)?)
    }

    /// Every computer that ever synced here, this one too.
    pub fn devices(&self) -> Vec<Device> {
        json_files(&self.root.join("devices"))
            .into_iter()
            .filter_map(|path| serde_json::from_slice(&std::fs::read(path).ok()?).ok())
            .collect()
    }

    // Collections ------------------------------------------------------------

    /// Every computer's copy of a collection (this one's too). A file that does
    /// not read (half-carried by the cloud) is named in the second list and left for next time.
    pub fn collections(&self, name: &str) -> (Vec<Collection>, Vec<PathBuf>) {
        let mut read = Vec::new();
        let mut broken = Vec::new();
        for path in json_files(&self.root.join(safe(name))) {
            match std::fs::read(&path)
                .ok()
                .and_then(|bytes| serde_json::from_slice::<CollectionFile>(&bytes).ok())
            {
                Some(file) => read.push(file.entries),
                None => broken.push(path),
            }
        }
        (read, broken)
    }

    /// Writes this computer's copy of a collection.
    pub fn write_collection(
        &self,
        name: &str,
        device: &str,
        entries: &Collection,
    ) -> std::io::Result<()> {
        let path = self
            .root
            .join(safe(name))
            .join(format!("{}.json", safe(device)));
        let file = CollectionFile {
            format: FORMAT,
            device: device.to_owned(),
            entries: entries.clone(),
        };
        // Only when something changed: the cloud's app carries every write to every computer.
        let bytes = serde_json::to_vec(&file)?;
        if std::fs::read(&path).is_ok_and(|old| old == bytes) {
            return Ok(());
        }
        write_atomic(&path, &bytes)
    }

    // Blobs ------------------------------------------------------------------

    /// A blob's name in the folder (`blobs/<hash>.<ext>`), as entries refer to it.
    pub fn blob_name(hash: &str, extension: &str) -> String {
        let extension = safe(extension);
        if extension.is_empty() {
            format!("blobs/{}", safe(hash))
        } else {
            format!("blobs/{}.{extension}", safe(hash))
        }
    }

    /// Puts a file in under its content name, unless it is there already.
    pub fn put_blob(&self, source: &Path, name: &str) -> std::io::Result<()> {
        let to = self.root.join(name);
        let size = std::fs::metadata(source)?.len();
        if std::fs::metadata(&to).is_ok_and(|meta| meta.len() == size) || self.coming(&to) {
            return Ok(());
        }
        if let Some(folder) = to.parent() {
            std::fs::create_dir_all(folder)?;
        }
        let part = part_of(&to);
        std::fs::copy(source, &part).inspect_err(|_| {
            let _ = std::fs::remove_file(&part);
        })?;
        std::fs::rename(&part, &to).inspect_err(|_| {
            let _ = std::fs::remove_file(&part);
        })
    }

    /// Where a blob named in an entry is, if it is here.
    pub fn blob(&self, name: &str) -> Blob {
        // Only names this module made: no way out of the folder.
        if name.contains("..") || !name.starts_with("blobs/") {
            return Blob::Missing;
        }
        let path = self.root.join(name);
        if path.is_file() {
            Blob::Ready(path)
        } else if self.coming(&path) {
            Blob::Coming
        } else {
            Blob::Missing
        }
    }

    /// iCloud keeps a file it has not brought down as `.<name>.icloud` beside it.
    fn coming(&self, path: &Path) -> bool {
        let (Some(folder), Some(name)) = (path.parent(), path.file_name()) else {
            return false;
        };
        folder
            .join(format!(".{}.icloud", name.to_string_lossy()))
            .is_file()
    }

    // The diary --------------------------------------------------------------

    /// This computer's plays file.
    pub fn diary_file(&self, device: &str) -> PathBuf {
        self.root
            .join("diary")
            .join(format!("{}.jsonl", safe(device)))
    }

    /// This computer's list of plays taken out.
    pub fn diary_gone_file(&self, device: &str) -> PathBuf {
        self.root
            .join("diary")
            .join(format!("{}.gone.json", safe(device)))
    }

    /// The other computers' plays files: (device file stem, path).
    pub fn other_diaries(&self, device: &str) -> Vec<(String, PathBuf)> {
        let own = format!("{}.jsonl", safe(device));
        files_ending(&self.root.join("diary"), ".jsonl")
            .into_iter()
            .filter(|(name, _)| *name != own)
            .map(|(name, path)| (name.trim_end_matches(".jsonl").to_owned(), path))
            .collect()
    }

    /// Every computer's list of plays taken out (this one's too).
    pub fn gone_files(&self) -> Vec<PathBuf> {
        files_ending(&self.root.join("diary"), ".gone.json")
            .into_iter()
            .map(|(_, path)| path)
            .collect()
    }
}

/// Writes a file whole or not at all: beside it first, then renamed over it.
pub fn write_atomic(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    if let Some(folder) = path.parent() {
        std::fs::create_dir_all(folder)?;
    }
    let part = part_of(path);
    let written = std::fs::File::create(&part).and_then(|mut file| {
        file.write_all(bytes)?;
        file.sync_all()
    });
    if let Err(error) = written.and_then(|()| std::fs::rename(&part, path)) {
        let _ = std::fs::remove_file(&part);
        return Err(error);
    }
    Ok(())
}

/// Appends lines to a file (made when it is not there).
pub fn append(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    if let Some(folder) = path.parent() {
        std::fs::create_dir_all(folder)?;
    }
    let mut file = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)?;
    file.write_all(bytes)?;
    file.sync_all()
}

/// A file's content name: the hex SHA-256 of its bytes.
pub fn hash_file(path: &Path) -> std::io::Result<String> {
    let mut file = std::fs::File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buffer = vec![0; 1 << 16];
    loop {
        let read = file.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    Ok(hasher
        .finalize()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect())
}

/// The hidden name a file is written under before it takes its place (clouds skip dot-files' churn).
fn part_of(path: &Path) -> PathBuf {
    let name = path
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    path.with_file_name(format!(".{name}.part"))
}

/// A name part made safe for a file name: letters, digits, `-` and `_` only.
fn safe(name: &str) -> String {
    name.chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'))
        .take(80)
        .collect()
}

fn json_files(folder: &Path) -> Vec<PathBuf> {
    files_ending(folder, ".json")
        .into_iter()
        .filter(|(name, _)| !name.ends_with(".gone.json"))
        .map(|(_, path)| path)
        .collect()
}

/// The visible files in a folder whose names end so, sorted.
fn files_ending(folder: &Path, ending: &str) -> Vec<(String, PathBuf)> {
    let mut found: Vec<(String, PathBuf)> = std::fs::read_dir(folder)
        .map(|entries| {
            entries
                .filter_map(Result::ok)
                .filter_map(|entry| {
                    let name = entry.file_name().to_string_lossy().into_owned();
                    (!name.starts_with('.') && name.ends_with(ending) && entry.path().is_file())
                        .then(|| (name, entry.path()))
                })
                .collect()
        })
        .unwrap_or_default();
    found.sort();
    found
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::merge::Entry;

    /// A fresh empty folder under the system's temporary one.
    fn scratch(name: &str) -> PathBuf {
        let path = std::env::temp_dir().join(format!(
            "cloudify-sync-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&path).unwrap();
        path
    }

    #[test]
    fn each_computer_writes_its_own_file_and_reads_them_all() {
        let cloud = scratch("collections");
        let folder = Folder::inside(&cloud);
        folder.prepare().unwrap();
        let entry = |value, device: &str| Entry {
            value: Some(json!(value)),
            at: 1,
            device: device.into(),
        };
        let a: Collection = [("k".to_owned(), entry("a", "a"))].into();
        let b: Collection = [("k".to_owned(), entry("b", "b"))].into();
        folder.write_collection("settings", "a", &a).unwrap();
        folder.write_collection("settings", "b", &b).unwrap();
        // A cloud's conflict copy, and a half-carried file.
        std::fs::write(cloud.join("Cloudify/settings/broken.json"), b"{\"form").unwrap();
        let (read, broken) = folder.collections("settings");
        assert_eq!(read.len(), 2);
        assert_eq!(broken.len(), 1);
        std::fs::remove_dir_all(cloud).unwrap();
    }

    #[test]
    fn blobs_are_named_by_content_and_never_escape_the_folder() {
        let cloud = scratch("blobs");
        let folder = Folder::inside(&cloud);
        folder.prepare().unwrap();
        let song = cloud.join("song.mp3");
        std::fs::write(&song, b"sound").unwrap();
        let hash = hash_file(&song).unwrap();
        assert_eq!(hash.len(), 64);
        let name = Folder::blob_name(&hash, "mp3");
        folder.put_blob(&song, &name).unwrap();
        assert_eq!(folder.blob(&name), Blob::Ready(folder.root().join(&name)));
        assert_eq!(folder.blob("blobs/../../etc/passwd"), Blob::Missing);
        assert_eq!(folder.blob("devices/a.json"), Blob::Missing);
        // iCloud's stand-in for a file not brought down yet.
        std::fs::write(folder.root().join("blobs/.later.m4a.icloud"), b"").unwrap();
        assert_eq!(folder.blob("blobs/later.m4a"), Blob::Coming);
        std::fs::remove_dir_all(cloud).unwrap();
    }

    #[test]
    fn the_diary_files_are_told_apart() {
        let cloud = scratch("diary");
        let folder = Folder::inside(&cloud);
        folder.prepare().unwrap();
        append(&folder.diary_file("a"), b"{}\n").unwrap();
        append(&folder.diary_file("b"), b"{}\n").unwrap();
        write_atomic(&folder.diary_gone_file("b"), b"[]").unwrap();
        let others = folder.other_diaries("a");
        assert_eq!(others.len(), 1);
        assert_eq!(others[0].0, "b");
        assert_eq!(folder.gone_files().len(), 1);
        std::fs::remove_dir_all(cloud).unwrap();
    }

    #[test]
    fn an_unchanged_collection_is_not_written_again() {
        let cloud = scratch("unchanged");
        let folder = Folder::inside(&cloud);
        folder.prepare().unwrap();
        let entries = Collection::new();
        folder.write_collection("files", "a", &entries).unwrap();
        let path = cloud.join("Cloudify/files/a.json");
        let before = std::fs::metadata(&path).unwrap().modified().unwrap();
        std::thread::sleep(std::time::Duration::from_millis(20));
        folder.write_collection("files", "a", &entries).unwrap();
        assert_eq!(
            std::fs::metadata(&path).unwrap().modified().unwrap(),
            before
        );
        std::fs::remove_dir_all(cloud).unwrap();
    }
}
