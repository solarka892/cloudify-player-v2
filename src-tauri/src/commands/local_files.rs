//! The person's own files. Twins: `src/api/localFiles.ts`.

use std::path::PathBuf;

use soundcloud::Track;
use tauri::State;

use crate::error::CommandResult;
use crate::local_files::{Added, Edit, Edited, Info, LocalFilesState, Summary};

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
