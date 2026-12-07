//! The own files in sync: every file the app keeps its own copy of (in
//! `my-music/`) goes to the shared folder whole — the audio and the cover as
//! content-named blobs, and an entry with the track as shown (title, artist,
//! album…), and every per-track row the stash keeps for it (how it sounds,
//! its edits, whatever is added later). Files only remembered where they lie
//! stay on this computer: their audio is the person's, not the app's.
//!
//! A file is the same on every computer by its content name, taken the first
//! time this computer sees it and kept after (so tags written into an `.mp3`
//! copy later change the blob, not the file's name).

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use cloudsync::folder::hash_file;
use cloudsync::merge::merge_all;
use cloudsync::{Blob, Change, Collection, Folder, Known, reconcile};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

use super::Progress;
use crate::local_files::{LOCAL_BASE, LocalFilesState, cover_url, is_inside};

/// The collection's name in the shared folder.
const NAME: &str = "files";
/// What a track carries that only makes sense on this computer: set anew on each.
const PLACE_FIELDS: &[&str] = &["id", "urn", "artwork_url"];

/// What this computer remembers about its own copies, by stash row.
#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Memo {
    rows: BTreeMap<i64, Seen>,
}

impl Memo {
    /// The row a file is here, by its name in the shared folder.
    pub fn row_of(&self, key: &str) -> Option<i64> {
        self.rows
            .iter()
            .find(|(_, seen)| seen.key == key)
            .map(|(row, _)| *row)
    }

    /// A row's name in the shared folder.
    pub fn key_of(&self, row: i64) -> Option<&str> {
        self.rows.get(&row).map(|seen| seen.key.as_str())
    }
}

/// Files to put in the shared folder: where each is here, its name there.
type Uploads = Vec<(PathBuf, String)>;

/// One copy as last seen: its name everywhere, and its content as of its size and time.
#[derive(Debug, Clone, Serialize, Deserialize)]
struct Seen {
    key: String,
    path: String,
    size: u64,
    modified: i64,
    hash: String,
}

pub struct Done {
    pub changed: u32,
    pub waiting: u32,
    pub known: Known,
    pub problems: Vec<String>,
}

/// Why a file from another computer is not here yet.
enum Fail {
    /// Its cloud is still bringing the audio or the cover: next time.
    Waiting,
    Broken(String),
}

impl<E: std::fmt::Display> From<E> for Fail {
    fn from(error: E) -> Self {
        Self::Broken(error.to_string())
    }
}

/// One sync of the own files.
pub fn sync(
    folder: &Folder,
    device: &str,
    now: i64,
    local: &LocalFilesState,
    memo: &mut Memo,
    known: Option<&Known>,
    progress: &dyn Fn(Progress),
) -> Result<Done, String> {
    let stash = local.stash().map_err(|error| error.to_string())?;
    let rows = stash.lock().locals().map_err(|error| error.to_string())?;
    let mut problems = Vec::new();
    let (remote, _broken) = folder.collections(NAME);
    let base = merge_all(&remote);

    // What this computer has: its copies, each with its content name.
    let mut here: BTreeMap<String, Value> = BTreeMap::new();
    let mut uploads: Vec<(PathBuf, String)> = Vec::new();
    let mut present = Vec::new();
    let count = rows.len();
    for (done, (row, path, track)) in rows.into_iter().enumerate() {
        // Reading a song through for its content name is the slow part, the first time.
        progress(Progress {
            part: "files",
            done,
            total: count,
        });
        let origin = stash
            .lock()
            .local(row)
            .ok()
            .flatten()
            .and_then(|(_, origin, _)| origin);
        let path = PathBuf::from(path);
        let Some(origin) = origin.filter(|_| is_inside(&path, local.music_folder())) else {
            continue;
        };
        present.push(row);
        match describe(local, memo, row, &path, &origin, track, &here, &base) {
            Ok((key, value, blobs)) => {
                here.insert(key, value);
                uploads.extend(blobs);
            }
            Err(error) => problems.push(format!("{}: {error}", path.display())),
        }
    }
    memo.rows.retain(|row, _| present.contains(row));

    // Their audio and covers into the shared folder first, so the entries never point at nothing.
    let total = uploads.len();
    for (done, (source, name)) in uploads.iter().enumerate() {
        progress(Progress {
            part: "files",
            done,
            total,
        });
        if let Err(error) = folder.put_blob(source, name) {
            problems.push(format!("{}: {error}", source.display()));
        }
    }

    let mut outcome = reconcile(&here, known, &remote, device, now);
    let mut changed = 0;
    let mut waiting = 0;
    let changes = std::mem::take(&mut outcome.changes);
    let total = changes.len();
    for (done, change) in changes.into_iter().enumerate() {
        progress(Progress {
            part: "files",
            done,
            total,
        });
        let result = match &change {
            Change::Set(key, value) => bring(folder, local, memo, key, value, now),
            Change::Remove(key) => take_away(local, memo, key),
        };
        match result {
            Ok(()) => changed += 1,
            Err(fail) => {
                outcome.undo(change.key(), known);
                match fail {
                    Fail::Waiting => waiting += 1,
                    Fail::Broken(error) => problems.push(error),
                }
            }
        }
    }
    folder
        .write_collection(NAME, device, &outcome.merged)
        .map_err(|error| error.to_string())?;
    Ok(Done {
        changed,
        waiting,
        known: outcome.known,
        problems,
    })
}

/// A copy as the shared folder knows it: its name there, its entry, and its
/// blobs to put in (source on this computer, name in the folder). What the
/// folder's entry carries that this version has no table or column for is
/// kept as it is, so a newer computer's data is never taken away by an older one.
#[allow(clippy::too_many_arguments)]
fn describe(
    local: &LocalFilesState,
    memo: &mut Memo,
    row: i64,
    path: &Path,
    origin: &str,
    track: Value,
    taken: &BTreeMap<String, Value>,
    base: &Collection,
) -> Result<(String, Value, Uploads), String> {
    let meta = std::fs::metadata(path).map_err(|error| error.to_string())?;
    let size = meta.len();
    let modified = meta
        .modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map_or(0, |since| since.as_millis() as i64);
    let text = path.to_string_lossy().into_owned();
    let seen = memo.rows.get(&row).cloned();
    let hash = match &seen {
        Some(seen) if seen.path == text && seen.size == size && seen.modified == modified => {
            seen.hash.clone()
        }
        _ => hash_file(path).map_err(|error| error.to_string())?,
    };
    let key = match seen {
        Some(seen) => seen.key,
        // Two copies of the same song here are still two files.
        None if taken.contains_key(&hash) => format!("{hash}-{row}"),
        None => hash.clone(),
    };
    memo.rows.insert(
        row,
        Seen {
            key: key.clone(),
            path: text,
            size,
            modified,
            hash: hash.clone(),
        },
    );

    let name = file_name(Path::new(origin)).unwrap_or_else(|| file_name(path).unwrap_or_default());
    let extension = extension_of(path);
    let audio = Folder::blob_name(&hash, &extension);
    let mut blobs = vec![(path.to_path_buf(), audio.clone())];
    let track_id = LOCAL_BASE + row as u64;
    let cover = match local.cover(track_id) {
        Some((picture, _)) => {
            let cover_hash = hash_file(&picture).map_err(|error| error.to_string())?;
            let name = Folder::blob_name(&cover_hash, &extension_of(&picture));
            blobs.push((picture, name.clone()));
            Value::String(name)
        }
        None => Value::Null,
    };
    let mut shown = match track {
        Value::Object(object) => object,
        _ => Map::new(),
    };
    for field in PLACE_FIELDS {
        shown.remove(*field);
    }
    let (mut rows, mut extras, schema, extra_columns) = {
        let stash = local.stash().map_err(|error| error.to_string())?.lock();
        let fail = |error: stash::Error| error.to_string();
        (
            stash.track_rows(track_id).map_err(fail)?,
            stash.local_extras(row).map_err(fail)?,
            stash.track_schema().map_err(fail)?,
            stash.local_extra_columns().map_err(fail)?,
        )
    };
    if let Some(theirs) = base.get(&key).and_then(|entry| entry.value.as_ref()) {
        keep_unknown_rows(&mut rows, theirs.get("rows"), &schema);
        keep_unknown_columns(&mut extras, theirs.get("extras"), &extra_columns);
    }
    let value = serde_json::json!({
        "name": name,
        "hash": hash,
        "bytes": size,
        "audio": audio,
        "cover": cover,
        "track": shown,
        "rows": rows,
        "extras": extras,
    });
    Ok((key, value, blobs))
}

/// Makes a file from another computer what its entry says: copied in when
/// it is new here, its audio replaced when it changed, its track, cover and rows set.
fn bring(
    folder: &Folder,
    local: &LocalFilesState,
    memo: &mut Memo,
    key: &str,
    value: &Value,
    now: i64,
) -> Result<(), Fail> {
    let text = |field: &str| value.get(field).and_then(Value::as_str);
    let audio = match folder.blob(text("audio").ok_or("an entry without its audio")?) {
        Blob::Ready(path) => path,
        Blob::Coming | Blob::Missing => return Err(Fail::Waiting),
    };
    let cover = match text("cover") {
        Some(name) => match folder.blob(name) {
            Blob::Ready(path) => Some(path),
            Blob::Coming | Blob::Missing => return Err(Fail::Waiting),
        },
        None => None,
    };
    let hash = text("hash").unwrap_or_default();
    let stash = local.stash().map_err(|error| error.to_string())?;

    let row = match memo.row_of(key) {
        Some(row) => {
            let path = stash
                .lock()
                .local_path(row)?
                .ok_or("the file is gone here")?;
            let path = PathBuf::from(path);
            if memo.rows.get(&row).is_none_or(|seen| seen.hash != hash) {
                replace(&audio, &path)?;
            }
            row
        }
        None => {
            let name = text("name").unwrap_or("track");
            let (copy, _) = local.copy_shared(&audio, name)?;
            // Where it came from, as the edit panel shows it: the shared folder.
            let origin = folder.root().join(name).to_string_lossy().into_owned();
            let added = stash
                .lock()
                .add_local_from(&copy.to_string_lossy(), Some(&origin), now)?;
            match added {
                Some(row) => row,
                None => {
                    let _ = std::fs::remove_file(&copy);
                    return Err(Fail::Broken("the file is in the library already".into()));
                }
            }
        }
    };

    let track_id = LOCAL_BASE + row as u64;
    let artwork = match &cover {
        Some(picture) => {
            local.set_cover_file(track_id, picture)?;
            Value::String(cover_url(track_id, now))
        }
        None => {
            local.drop_cover(track_id);
            Value::Null
        }
    };
    let mut track = value
        .get("track")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    track.insert("id".into(), Value::from(track_id));
    track.insert("urn".into(), Value::String(format!("local:{row}")));
    track.insert("artwork_url".into(), artwork);
    let track = Value::Object(track);
    // Only a track this version can show goes in.
    serde_json::from_value::<soundcloud::Track>(track.clone())?;
    let empty = Map::new();
    let rows = value
        .get("rows")
        .and_then(Value::as_object)
        .unwrap_or(&empty);
    let extras = value
        .get("extras")
        .and_then(Value::as_object)
        .unwrap_or(&empty);
    {
        let mut stash = stash.lock();
        stash.set_local_track(row, &track)?;
        stash.put_track_rows(track_id, rows)?;
        stash.set_local_extras(row, extras)?;
    }

    let path = stash.lock().local_path(row)?.unwrap_or_default();
    let meta = std::fs::metadata(&path)?;
    memo.rows.insert(
        row,
        Seen {
            key: key.to_owned(),
            path,
            size: meta.len(),
            modified: meta
                .modified()
                .ok()
                .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
                .map_or(0, |since| since.as_millis() as i64),
            hash: hash.to_owned(),
        },
    );
    Ok(())
}

/// Takes away a file another computer took away: the app's copy goes, as «Убрать» does here.
fn take_away(local: &LocalFilesState, memo: &mut Memo, key: &str) -> Result<(), Fail> {
    let Some(row) = memo.row_of(key) else {
        return Ok(());
    };
    local
        .remove(vec![LOCAL_BASE + row as u64])
        .map_err(|error| error.to_string())?;
    memo.rows.remove(&row);
    Ok(())
}

/// Puts new audio in place of a copy's: beside it first, then renamed over it.
fn replace(from: &Path, to: &Path) -> std::io::Result<()> {
    let part = to.with_file_name(format!(
        ".{}.part",
        to.file_name().unwrap_or_default().to_string_lossy()
    ));
    std::fs::copy(from, &part).inspect_err(|_| {
        let _ = std::fs::remove_file(&part);
    })?;
    std::fs::rename(&part, to).inspect_err(|_| {
        let _ = std::fs::remove_file(&part);
    })
}

fn file_name(path: &Path) -> Option<String> {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
}

fn extension_of(path: &Path) -> String {
    path.extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase()
}

/// Adds to `mine` the tables (and columns of known tables) the folder's rows
/// have that this version does not.
fn keep_unknown_rows(
    mine: &mut Map<String, Value>,
    theirs: Option<&Value>,
    schema: &BTreeMap<String, Vec<String>>,
) {
    let Some(theirs) = theirs.and_then(Value::as_object) else {
        return;
    };
    for (table, row) in theirs {
        match schema.get(table) {
            None => {
                mine.insert(table.clone(), row.clone());
            }
            Some(columns) => {
                if let Some(Value::Object(mine_row)) = mine.get_mut(table) {
                    keep_unknown_columns(mine_row, Some(row), columns);
                }
            }
        }
    }
}

/// Adds to `mine` the columns the folder's object has that this version does not.
fn keep_unknown_columns(mine: &mut Map<String, Value>, theirs: Option<&Value>, known: &[String]) {
    let Some(theirs) = theirs.and_then(Value::as_object) else {
        return;
    };
    for (column, value) in theirs {
        if !known.contains(column) {
            mine.insert(column.clone(), value.clone());
        }
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn a_newer_computers_tables_and_columns_are_kept_not_lost() {
        let schema: BTreeMap<String, Vec<String>> =
            [("sounds".to_owned(), vec!["version".to_owned()])].into();
        let mut mine = json!({ "sounds": { "version": 3 } })
            .as_object()
            .cloned()
            .unwrap();
        let theirs = json!({
            "sounds": { "version": 2, "gain": -3 },
            "edits": { "trim_ms": 1200 },
        });
        keep_unknown_rows(&mut mine, Some(&theirs), &schema);
        assert_eq!(
            Value::Object(mine),
            json!({ "sounds": { "version": 3, "gain": -3 }, "edits": { "trim_ms": 1200 } })
        );
    }
}
