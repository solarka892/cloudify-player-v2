//! The library's mirror: likes, playlists and followings as they last came,
//! kept in the stash so the library reads and is searched without a network.
//! Twins: `src/api/mirror.ts`.

use serde::Serialize;
use serde_json::Value;
use tauri::State;

use crate::downloads::now_ms;
use crate::error::{CommandError, CommandResult};
use crate::stash_file::SharedStash;

/// The stash, for the mirror (it has no state of its own).
pub struct MirrorState(pub Result<SharedStash, String>);

impl MirrorState {
    fn stash(&self) -> CommandResult<&SharedStash> {
        self.0
            .as_ref()
            .map_err(|reason| CommandError::Storage(reason.clone()))
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Mirrored {
    key: String,
    value: Value,
    saved_at: i64,
}

/// What was kept under these keys, with when.
#[tauri::command]
pub fn mirror_read(
    keys: Vec<String>,
    mirror: State<'_, MirrorState>,
) -> CommandResult<Vec<Mirrored>> {
    let found = mirror
        .stash()?
        .lock()
        .mirror(&keys)
        .map_err(|error| CommandError::Storage(error.to_string()))?;
    Ok(found
        .into_iter()
        .map(|(key, value, saved_at)| Mirrored {
            key,
            value,
            saved_at,
        })
        .collect())
}

/// Keeps one list as it is now.
#[tauri::command]
pub fn mirror_keep(key: String, value: Value, mirror: State<'_, MirrorState>) -> CommandResult<()> {
    mirror
        .stash()?
        .lock()
        .keep_mirror(&key, &value, now_ms())
        .map_err(|error| CommandError::Storage(error.to_string()))
}

/// Forgets the whole mirror.
#[tauri::command]
pub fn mirror_forget(mirror: State<'_, MirrorState>) -> CommandResult<u64> {
    mirror
        .stash()?
        .lock()
        .forget_mirror()
        .map_err(|error| CommandError::Storage(error.to_string()))
}
