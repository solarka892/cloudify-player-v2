//! How tracks sound. Twins: `src/api/sound.ts`.

use tauri::{AppHandle, Emitter, State};

use crate::downloads::DownloadsState;
use crate::ear_fetch::Source;
use crate::ears::{Alike, DOWNLOAD_EVENT, EarStatus, EarsState, Twin, Weighed};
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
///    waiting: number, problem: string | null, present: bool,
///    download: { state: "idle" } | { state: "downloading", received: number, total: number }
///            | { state: "failed", reason: string },
///    bytes: number, licence: string, source: string }`
///
/// `built`: this build has hearing in it (a desktop target ONNX Runtime has a
/// library for: `cfg(hearing)`); `ready`: a model file is there and has not
/// failed to open; `model`: its id; `prints`: tracks with a print by this
/// model; `waiting`: tracks queued or being heard; `problem`: why it is not
/// ready, in plain words; `present`: the model file is there; `download`:
/// where its download stands; `bytes`, `licence`, `source`: the model the
/// download brings (its size, licence and host).
#[tauri::command]
pub fn ear_status(ears: State<'_, EarsState>) -> EarStatus {
    ears.status()
}

/// Starts downloading the model and answers at once with the status. The
/// window hears `ear-download` (the status's `download`) at most ten times a
/// second and at the end; after a download that worked, hearing has already
/// started. Nothing new starts while one runs; a model already in place and
/// whole is only taken up. Errors only when this build cannot hear.
#[tauri::command]
pub fn ear_download(app: AppHandle, ears: State<'_, EarsState>) -> CommandResult<EarStatus> {
    let source = Source::known(&ear::KNOWN_MODELS[0]);
    ears.download(source, move |now| {
        let _ = app.emit(DOWNLOAD_EVENT, now);
    })
    .map_err(CommandError::App)?;
    Ok(ears.status())
}

/// Stops the model's download, if one runs (it ends as `idle`).
#[tauri::command]
pub fn ear_download_cancel(ears: State<'_, EarsState>) {
    ears.cancel_download();
}

/// Deletes the model file and stops hearing at once; the prints stay.
/// Answers with the status.
#[tauri::command]
pub async fn ear_remove(ears: State<'_, EarsState>) -> CommandResult<EarStatus> {
    // It waits for a track being heard to finish: off the main thread.
    let ears = ears.inner().clone();
    tauri::async_runtime::spawn_blocking(move || ears.remove().map(|()| ears.status()))
        .await
        .map_err(|error| CommandError::App(error.to_string()))?
        .map_err(CommandError::App)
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
