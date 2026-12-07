//! «Синхронизация». Twins: `src/api/sync.ts`.

use std::path::PathBuf;

use cloudsync::Place;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::cloud_sync::{Input, Outcome, Status, SyncState};
use crate::diary_file::DiaryState;
use crate::error::{CommandError, CommandResult};
use crate::local_files::LocalFilesState;

/// Every cloud this computer can have: found ones first, with their folder;
/// the rest with none (the window greys them out and says to install the app).
#[tauri::command]
pub async fn sync_clouds(app: AppHandle) -> CommandResult<Vec<Place>> {
    let home = app
        .path()
        .home_dir()
        .map_err(|error| CommandError::App(format!("no home folder: {error}")))?;
    // A cloud's folder can be slow to answer (its app brings it down on demand): off the main thread.
    Ok(tokio::task::block_in_place(|| {
        crate::cloud_sync::clouds(&home)
    }))
}

/// Where this computer syncs, and the other computers on the same folder.
#[tauri::command]
pub async fn sync_status(sync: State<'_, SyncState>) -> CommandResult<Status> {
    Ok(tokio::task::block_in_place(|| sync.status()))
}

/// Starts syncing through a cloud's folder (`Cloudify/` is made inside it).
#[tauri::command]
pub async fn sync_connect(
    folder: String,
    cloud: Option<String>,
    sync: State<'_, SyncState>,
) -> CommandResult<Status> {
    tokio::task::block_in_place(|| sync.connect(&PathBuf::from(folder), cloud))
}

/// Stops syncing; everything here and in the shared folder stays.
#[tauri::command]
pub async fn sync_disconnect(sync: State<'_, SyncState>) -> CommandResult<Status> {
    // Waits for a sync going on to finish: off the main thread.
    tokio::task::block_in_place(|| sync.disconnect())
}

/// One sync. How far it is goes to the window as `sync-progress` events.
#[tauri::command]
pub async fn sync_run(
    input: Input,
    app: AppHandle,
    sync: State<'_, SyncState>,
    local: State<'_, LocalFilesState>,
    diary: State<'_, DiaryState>,
) -> CommandResult<Outcome> {
    let progress = |step| {
        let _ = app.emit("sync-progress", step);
    };
    tokio::task::block_in_place(|| sync.run(input, &local, diary.shared(), &progress))
}

/// Opens the shared folder (`Cloudify/` in the cloud) in the system's file manager.
#[tauri::command]
pub fn sync_reveal_folder(sync: State<'_, SyncState>) -> CommandResult<()> {
    let folder = sync
        .shared_root()
        .ok_or_else(|| CommandError::App("not syncing".into()))?;
    let program = if cfg!(target_os = "macos") {
        "open"
    } else if cfg!(windows) {
        "explorer"
    } else {
        "xdg-open"
    };
    std::process::Command::new(program)
        .arg(&folder)
        .spawn()
        .map(drop)
        .map_err(|error| CommandError::App(format!("the folder did not open: {error}")))
}
