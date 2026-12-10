//! The person's own files. Twins: `src/api/localFiles.ts`.

use std::path::{Path, PathBuf};

use sound::Peaks;
use soundcloud::Track;
use tauri::State;
use tauri::ipc::Response;

use crate::error::CommandResult;
use crate::local_files::{
    Added, Edit, Edited, Info, LocalFilesState, SoundOf, Summary, picture_bytes,
};

/// Every own file, newest first.
#[tauri::command]
pub fn local_files(local: State<'_, LocalFilesState>) -> CommandResult<Vec<Track>> {
    local.list()
}

/// Takes files and folders in (reading their tags, and copying them into the
/// app's own folder with `copy`, on a worker thread). `copy` is off when not said.
#[tauri::command]
pub async fn add_local_files(
    paths: Vec<String>,
    copy: Option<bool>,
    local: State<'_, LocalFilesState>,
) -> CommandResult<Added> {
    let paths: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).collect();
    // Reading tags and copying is disk work; the whole folder goes in one blocking pass.
    tokio::task::block_in_place(|| local.add(paths, copy.unwrap_or(false)))
}

/// Lets files go: the app's own copies are deleted, the person's originals stay.
#[tauri::command]
pub fn remove_local_files(ids: Vec<u64>, local: State<'_, LocalFilesState>) -> CommandResult<u64> {
    local.remove(ids)
}

/// How many own files there are and the room the app's copies take.
#[tauri::command]
pub async fn local_files_summary(local: State<'_, LocalFilesState>) -> CommandResult<Summary> {
    tokio::task::block_in_place(|| local.summary())
}

/// One own file as the edit panel shows it.
#[tauri::command]
pub fn local_file_info(id: u64, local: State<'_, LocalFilesState>) -> CommandResult<Info> {
    local.info(id)
}

/// Saves what the person changed (and writes it into an `.mp3` copy's tags when asked).
#[tauri::command]
pub async fn edit_local_file(
    id: u64,
    edit: Edit,
    local: State<'_, LocalFilesState>,
) -> CommandResult<Edited> {
    tokio::task::block_in_place(|| local.edit(id, edit))
}

/// How every own file that is trimmed, faded or made louder is played.
#[tauri::command]
pub fn local_sounds(local: State<'_, LocalFilesState>) -> CommandResult<Vec<SoundOf>> {
    local.sounds()
}

/// An own file's outline, decoded from the file (a worker thread's work).
#[tauri::command]
pub async fn local_waveform(id: u64, local: State<'_, LocalFilesState>) -> CommandResult<Peaks> {
    tokio::task::block_in_place(|| local.waveform(id))
}

/// A cover's bytes, to crop in the window: the saved one, or the file's own (`fromFile`).
#[tauri::command]
pub async fn local_cover_bytes(
    id: u64,
    from_file: Option<bool>,
    local: State<'_, LocalFilesState>,
) -> CommandResult<Response> {
    tokio::task::block_in_place(|| local.cover_bytes(id, from_file.unwrap_or(false)))
        .map(Response::new)
}

/// A JPEG or PNG from this computer, to crop in the window before it becomes a cover.
#[tauri::command]
pub async fn local_picture(path: String) -> CommandResult<Response> {
    tokio::task::block_in_place(|| picture_bytes(Path::new(&path))).map(Response::new)
}

/// The phone's file picker (Android's, the iPhone's «Files»; `audio` or `picture`): the chosen files, copied into
/// the app's cache, as paths the other commands take. On a computer the window
/// uses the system's dialog itself, and this is never called.
#[tauri::command]
pub async fn pick_files(kind: String, multiple: bool) -> CommandResult<Vec<String>> {
    #[cfg(mobile)]
    {
        tauri::async_runtime::spawn_blocking(move || {
            tauri_plugin_cloudify_mobile::pick_files(&kind, multiple)
        })
        .await
        .map_err(|_| crate::error::CommandError::App("the file picker did not answer".into()))?
        .map_err(|error| crate::error::CommandError::App(error.to_string()))
    }
    #[cfg(desktop)]
    {
        let _ = (kind, multiple);
        Err(crate::error::CommandError::App(
            "the window picks files itself on a computer".into(),
        ))
    }
}
