//! How tracks sound. Twins: `src/api/sound.ts`.

use tauri::State;

use crate::downloads::DownloadsState;
use crate::ears::{Alike, EarStatus, EarsState, Twin, Weighed};
use crate::error::{CommandError, CommandResult};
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
    ears: State<'_, EarsState>,
) -> CommandResult<Option<KnownSound>> {
    let client = state.client().await.clone();
    sounds
        .measure(&client, &downloads, &local, &ears, track_id)
        .await
}

/// What is already known of these tracks' sound, without measuring anything.
#[tauri::command]
pub fn sound_profiles_known(
    track_ids: Vec<u64>,
    sounds: State<'_, SoundsState>,
) -> CommandResult<Vec<KnownSound>> {
    sounds.known(&track_ids)
}

/// Forgets every measurement and every print; returns how many measurements there were.
#[tauri::command]
pub fn sound_forget(
    sounds: State<'_, SoundsState>,
    ears: State<'_, EarsState>,
) -> CommandResult<u64> {
    let forgotten = sounds.forget()?;
    ears.forget().map_err(CommandError::Storage)?;
    Ok(forgotten)
}

/// Whether the app can hear tracks (make prints of how they sound):
///
/// `{ built: bool, ready: bool, model: string | null, prints: number,
///    waiting: number, problem: string | null }`
///
/// `built`: this build has hearing in it (the `hearing` feature); `ready`: a
/// model file is there and has not failed to open; `model`: its id;
/// `prints`: tracks with a print by this model; `waiting`: tracks queued or
/// being heard; `problem`: why it is not ready, in plain words.
#[tauri::command]
pub fn ear_status(ears: State<'_, EarsState>) -> EarStatus {
    ears.status()
}

/// How alike each candidate sounds to the kept tracks and to the left ones,
/// by their prints. Arguments: `candidates: number[]`,
/// `kept: { trackId: number, weight: number }[]`, `left` the same (weights
/// above 0; at or below 0 are ignored, above 3 count as 3). Answers
///
/// `{ kept: number, left: number, tracks: { trackId: number, kept: number | null,
///    left: number | null, like: number | null, likeness: number | null }[] }`
///
/// `kept` / `left`: members of each set that have a print. `tracks`: one
/// entry per candidate that has a print (in the order asked; others are left
/// out): its likeness to each set (−1…1, `null` when that set has no usable
/// member), `like` the kept track it is nearest to and `likeness` that
/// cosine. Without hearing: `{ kept: 0, left: 0, tracks: [] }`.
#[tauri::command]
pub async fn sound_alike(
    candidates: Vec<u64>,
    kept: Vec<Weighed>,
    left: Vec<Weighed>,
    ears: State<'_, EarsState>,
) -> CommandResult<Alike> {
    // Thousands of candidates against hundreds of prints is real arithmetic:
    // it must not hold the main thread, where a plain command runs.
    let ears = ears.inner().clone();
    tauri::async_runtime::spawn_blocking(move || ears.alike(&candidates, &kept, &left))
        .await
        .map_err(|error| CommandError::App(error.to_string()))
}

/// Which of these tracks are one recording uploaded more than once:
/// `{ trackId: number, twin: number }[]`, only tracks in a group, where
/// `twin` is the group (its smallest track id). Without hearing: `[]`.
#[tauri::command]
pub fn sound_twins(track_ids: Vec<u64>, ears: State<'_, EarsState>) -> Vec<Twin> {
    ears.twins(&track_ids)
}
