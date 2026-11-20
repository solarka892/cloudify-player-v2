//! The person's own files in the library. Twins: `src/api/localFiles.ts`.

use std::path::PathBuf;

use soundcloud::Track;
use tauri::State;

use crate::error::{CommandError, CommandResult};
use crate::local_files::{Added, LocalFilesState};

/// Every own file, newest first.
#[tauri::command]
pub fn local_files(local: State<'_, LocalFilesState>) -> CommandResult<Vec<Track>> {
    local.list()
}

/// Takes files and folders into the library (reading their tags on a worker thread).
#[tauri::command]
pub async fn add_local_files(
    paths: Vec<String>,
    local: State<'_, LocalFilesState>,
) -> CommandResult<Added> {
    let paths: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).collect();
    // Reading tags is disk work; the whole folder goes in one blocking pass.
    tokio::task::block_in_place(|| local.add(paths))
        .map_err(|error| CommandError::Storage(error.to_string()))
}

/// Lets files go from the library; the files themselves stay.
#[tauri::command]
pub fn remove_local_files(ids: Vec<u64>, local: State<'_, LocalFilesState>) -> CommandResult<u64> {
    local.remove(ids)
}
