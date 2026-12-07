//! The diary in sync. Each computer appends its own closed plays to
//! `diary/<device>.jsonl` and never writes anyone else's; the others read the
//! new lines and take each play in once (it remembers which computer it came
//! from, and is never handed out again from here). A play forgotten or a
//! diary erased goes everywhere through `diary/<device>.gone.json`; when that
//! changes here, this computer's own file is written anew without them, so
//! nothing taken out stays in the shared folder.
//!
//! An own file's plays travel by the file's name in the shared folder
//! (`file:<name>`) and come back as that file here; plays of files that are
//! not synced (only remembered where they lie) stay on their computer.

use std::collections::{BTreeMap, HashSet};
use std::sync::{Arc, Mutex, PoisonError};

use cloudsync::Folder;
use cloudsync::folder::{append, write_atomic};
use cloudsync::lines::{Gone, read_from, to_lines};
use cloudsync::merge::fingerprint;
use diary::{Diary, play_key};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::files;
use crate::local_files::{LOCAL_BASE, LocalFilesState, cover_url};

/// Plays handed out per step.
const BATCH: u32 = 1000;

/// How far the diaries went, on this computer.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Memo {
    /// The last own play handed out: `(started_at, id)`.
    after: Option<(i64, i64)>,
    /// This computer's list of plays taken out, as last written.
    own_gone: String,
    /// Every computer's lists, as last applied here.
    all_gone: String,
    /// How far each other computer's file was read, in bytes.
    offsets: BTreeMap<String, u64>,
}

/// One sync of the diary; returns how many plays came or went here.
pub fn sync(
    folder: &Folder,
    device: &str,
    diary: &Arc<Mutex<Diary>>,
    memo: &mut Memo,
    files: &files::Memo,
    local: &LocalFilesState,
) -> Result<u32, String> {
    let fail = |error: diary::Error| error.to_string();
    let lock = || diary.lock().unwrap_or_else(PoisonError::into_inner);
    let own = folder.diary_file(device);

    // What was taken out here: told to the others, and gone from this computer's file too.
    let (keys, cleared_at) = lock().gone().map_err(fail)?;
    let print = fingerprint(&serde_json::json!([keys, cleared_at]));
    if print != memo.own_gone || !own.exists() {
        let gone = Gone {
            plays: keys,
            cleared_at,
        };
        write_atomic(
            &folder.diary_gone_file(device),
            &serde_json::to_vec(&gone).map_err(|error| error.to_string())?,
        )
        .map_err(|error| error.to_string())?;
        write_atomic(&own, b"").map_err(|error| error.to_string())?;
        memo.after = None;
        memo.own_gone = print;
    }

    // This computer's new plays.
    loop {
        let plays = lock().own_plays_after(memo.after, BATCH).map_err(fail)?;
        let count = plays.len();
        let Some(last) = plays.last() else {
            break;
        };
        let next = (last.started_at, last.id);
        let lines: Vec<Value> = plays
            .into_iter()
            .filter_map(|play| hand_out(play.json, files))
            .collect();
        if !lines.is_empty() {
            append(&own, &to_lines(&lines)).map_err(|error| error.to_string())?;
        }
        memo.after = Some(next);
        if count < BATCH as usize {
            break;
        }
    }

    // What was taken out anywhere goes here too.
    let mut gone = Gone::default();
    for path in folder.gone_files() {
        if let Some(theirs) = std::fs::read(&path)
            .ok()
            .and_then(|bytes| serde_json::from_slice::<Gone>(&bytes).ok())
        {
            gone.absorb(&theirs);
        }
    }
    let mut changed = 0;
    let print = fingerprint(&serde_json::json!([gone.plays, gone.cleared_at]));
    if print != memo.all_gone {
        let keys: HashSet<String> = gone.plays.iter().cloned().collect();
        changed += lock().drop_gone(&keys, gone.cleared_at).map_err(fail)? as u32;
        memo.all_gone = print;
    }

    // The other computers' new plays.
    for (other, path) in folder.other_diaries(device) {
        let offset = memo.offsets.get(&other).copied().unwrap_or(0);
        let (lines, next) = read_from(&path, offset).map_err(|error| error.to_string())?;
        if !lines.is_empty() {
            let plays: Vec<Value> = lines
                .into_iter()
                .filter_map(|line| take_in(line, files, local))
                .collect();
            let skip = |track: &str, started_at: i64| {
                gone.covers(&play_key(track, started_at), started_at)
            };
            changed += lock().import_plays(&other, &plays, &skip).map_err(fail)? as u32;
        }
        memo.offsets.insert(other, next);
    }
    Ok(changed)
}

/// A play as the other computers get it: an own file's play named by the
/// file's name in the shared folder, or not at all when that file is not synced.
fn hand_out(mut play: Value, files: &files::Memo) -> Option<Value> {
    let track = play.get("track")?.as_str()?.to_owned();
    if let Some(row) = track.strip_prefix("local:") {
        let key = files.key_of(row.parse().ok()?)?;
        let urn = format!("file:{key}");
        play["track"] = Value::String(urn.clone());
        if let Some(shown) = play.get_mut("track_json").and_then(Value::as_object_mut) {
            shown.insert("urn".into(), Value::String(urn));
            shown.remove("artwork_url");
        }
    }
    Some(play)
}

/// A play from another computer as this one keeps it: an own file's play
/// pointed at the same file here, or left out when that file is not here (yet).
fn take_in(mut play: Value, files: &files::Memo, local: &LocalFilesState) -> Option<Value> {
    let track = play.get("track")?.as_str()?.to_owned();
    if track.starts_with("local:") {
        return None;
    }
    if let Some(key) = track.strip_prefix("file:") {
        let row = files.row_of(key)?;
        let id = LOCAL_BASE + row as u64;
        let urn = format!("local:{row}");
        play["track"] = Value::String(urn.clone());
        let cover = local
            .cover(id)
            .map_or(Value::Null, |_| Value::String(cover_url(id, 0)));
        let shown = play.get_mut("track_json")?.as_object_mut()?;
        shown.insert("id".into(), Value::from(id));
        shown.insert("urn".into(), Value::String(urn));
        shown.insert("artwork_url".into(), cover);
    }
    Some(play)
}
