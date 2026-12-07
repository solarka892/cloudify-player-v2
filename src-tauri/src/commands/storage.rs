//! «Хранилище»: what the app keeps on this computer and how much room it
//! takes, so each part can be seen and let go. Twins: `src/api/storage.ts`.

use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

use crate::diary_file::DiaryState;
use crate::error::{CommandError, CommandResult};
use crate::stash_file::SharedStash;

/// The stash, for the summary (it has no state of its own).
pub struct StorageState(pub Result<SharedStash, String>);

/// Everything at once. Mirrored by `StorageSummary`.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    pub downloads: Counted,
    pub own_files: u64,
    /// The own files the app keeps a copy of (`my-music/`), and the room they take.
    pub own_copies: Counted,
    pub sounds: u64,
    pub lyrics_asked: u64,
    pub lyrics_found: u64,
    pub mirror: Counted,
    pub diary_plays: Option<u64>,
    /// The whole data folder, as the disk counts it.
    pub total_bytes: u64,
    pub folder: String,
}

#[derive(Serialize)]
pub struct Counted {
    pub count: u64,
    pub bytes: u64,
}

#[tauri::command]
pub async fn storage_summary(
    app: AppHandle,
    storage: State<'_, StorageState>,
    diary: State<'_, DiaryState>,
) -> CommandResult<Summary> {
    let folder = app
        .path()
        .app_data_dir()
        .map_err(|error| CommandError::Storage(error.to_string()))?;
    let stash = storage
        .0
        .as_ref()
        .map_err(|reason| CommandError::Storage(reason.clone()))?
        .clone();
    let storage_error = |error: stash::Error| CommandError::Storage(error.to_string());
    let (downloads, own_files, own_copies, sounds, (lyrics_asked, lyrics_found), mirror) = {
        let stash = stash.lock();
        (
            stash.downloads_size().map_err(storage_error)?,
            stash.locals_count().map_err(storage_error)?,
            stash.local_copies_count().map_err(storage_error)?,
            stash.sounds_count().map_err(storage_error)?,
            stash.lyrics_count().map_err(storage_error)?,
            stash.mirror_size().map_err(storage_error)?,
        )
    };
    let diary_plays = diary
        .with(|diary| {
            diary
                .settings(&diary::Now::system())
                .map(|settings| settings.plays)
        })
        .await
        .ok();
    let measured = folder.clone();
    let (total_bytes, copy_bytes) = tokio::task::spawn_blocking(move || {
        (
            size_of(&measured),
            size_of(&measured.join(crate::local_files::MY_MUSIC)),
        )
    })
    .await
    .unwrap_or((0, 0));
    Ok(Summary {
        downloads: Counted {
            count: downloads.0,
            bytes: downloads.1,
        },
        own_files,
        own_copies: Counted {
            count: own_copies,
            bytes: copy_bytes,
        },
        sounds,
        lyrics_asked,
        lyrics_found,
        mirror: Counted {
            count: mirror.0,
            bytes: mirror.1,
        },
        diary_plays,
        total_bytes,
        folder: folder.to_string_lossy().into_owned(),
    })
}

/// Opens the app's data folder in the system's file manager.
#[tauri::command]
pub fn reveal_data_folder(app: AppHandle) -> CommandResult<()> {
    let folder: PathBuf = app
        .path()
        .app_data_dir()
        .map_err(|error| CommandError::Storage(error.to_string()))?;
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

fn size_of(path: &Path) -> u64 {
    let Ok(meta) = std::fs::symlink_metadata(path) else {
        return 0;
    };
    if meta.is_file() {
        return meta.len();
    }
    if !meta.is_dir() {
        return 0;
    }
    std::fs::read_dir(path)
        .map(|entries| {
            entries
                .filter_map(Result::ok)
                .map(|entry| size_of(&entry.path()))
                .sum()
        })
        .unwrap_or(0)
}
