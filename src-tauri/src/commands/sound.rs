//! How tracks sound. Twins: `src/api/sound.ts`.

use tauri::State;

use crate::downloads::DownloadsState;
use crate::error::CommandResult;
use crate::local_files::LocalFilesState;
use crate::sounds::{KnownSound, SoundsState};
use crate::state::AppState;

/// The track's sound: known already, or measured now (from its saved file,
/// or thirty seconds of its stream). `None` when it holds no sound.
#[tauri::command]
pub async fn sound_profile(
    track_id: u64,
    state: State<'_, AppState>,
    downloads: State<'_, DownloadsState>,
    local: State<'_, LocalFilesState>,
    sounds: State<'_, SoundsState>,
) -> CommandResult<Option<KnownSound>> {
    let client = state.client().await.clone();
    sounds.measure(&client, &downloads, &local, track_id).await
}

/// What is already known of these tracks' sound, without measuring anything.
#[tauri::command]
pub fn sound_profiles_known(
    track_ids: Vec<u64>,
    sounds: State<'_, SoundsState>,
) -> CommandResult<Vec<KnownSound>> {
    sounds.known(&track_ids)
}

/// Forgets every measurement; returns how many there were.
#[tauri::command]
pub fn sound_forget(sounds: State<'_, SoundsState>) -> CommandResult<u64> {
    sounds.forget()
}
