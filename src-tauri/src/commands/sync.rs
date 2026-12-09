//! «Синхронизация». Twins: `src/api/sync.ts`.

use cloudsync::Place;
use tauri::{AppHandle, Emitter, State};

use crate::cloud_sync::{Input, Outcome, Status, SyncState};
use crate::diary_file::DiaryState;
use crate::error::{CommandError, CommandResult};
use crate::local_files::LocalFilesState;

/// Every cloud this computer can have: found ones first, with their folder;
/// the rest with none (the window greys them out and says to install the app).
#[tauri::command]
pub async fn sync_clouds(app: AppHandle) -> CommandResult<Vec<Place>> {
    // A phone has no cloud folders: Google Drive, through a mirror of its own (see `phone`).
    #[cfg(target_os = "android")]
    {
        Ok(vec![Place {
            kind: cloudsync::CloudKind::GoogleDrive,
            name: cloudsync::CloudKind::GoogleDrive.name().to_owned(),
            path: Some(phone::mirror(&app)?),
        }])
    }
    #[cfg(not(target_os = "android"))]
    {
        use tauri::Manager;
        let home = app
            .path()
            .home_dir()
            .map_err(|error| CommandError::App(format!("no home folder: {error}")))?;
        // A cloud's folder can be slow to answer (its app brings it down on demand): off the main thread.
        Ok(tokio::task::block_in_place(|| {
            crate::cloud_sync::clouds(&home)
        }))
    }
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
    app: AppHandle,
) -> CommandResult<Status> {
    #[cfg(target_os = "android")]
    {
        let _ = folder;
        phone::connect(&app, &sync, cloud).await
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = app;
        tokio::task::block_in_place(|| sync.connect(&std::path::PathBuf::from(folder), cloud))
    }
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
    #[cfg(target_os = "android")]
    {
        phone::run(&app, &sync, input, &local, &diary, &progress).await
    }
    #[cfg(not(target_os = "android"))]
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

/// Syncing on a phone. Android has no cloud folders, so the shared folder is
/// a mirror in the app's own data (`sync/drive/Cloudify/`): it is brought down
/// from Google Drive (`My Drive/Cloudify/`, the folder Google Drive for
/// desktop keeps on the computers) before each sync and this phone's own files
/// go up after it. The folder sync in between is the computers' own.
#[cfg(target_os = "android")]
mod phone {
    use std::path::PathBuf;

    use drive::DriveMirror;
    use tauri::{AppHandle, Manager};
    use tauri_plugin_cloudify_mobile::{DriveAccess, drive_forget, drive_token};

    use crate::cloud_sync::{Input, Outcome, Progress, Status, SyncState};
    use crate::diary_file::DiaryState;
    use crate::error::{CommandError, CommandResult};
    use crate::local_files::LocalFilesState;

    const GOOGLE_DRIVE: &str = "google-drive";

    /// Where the mirror of `My Drive` lies (`Cloudify/` inside it).
    pub fn mirror(app: &AppHandle) -> CommandResult<PathBuf> {
        let folder = app
            .path()
            .app_data_dir()
            .map_err(|error| CommandError::Storage(format!("no data folder: {error}")))?
            .join(crate::cloud_sync::FOLDER)
            .join("drive");
        std::fs::create_dir_all(&folder)
            .map_err(|error| CommandError::Storage(format!("no folder for the mirror: {error}")))?;
        Ok(folder)
    }

    /// A token from Google Play services, off the async runtime.
    async fn token(interactive: bool) -> CommandResult<Option<String>> {
        let access = tauri::async_runtime::spawn_blocking(move || drive_token(interactive))
            .await
            .map_err(|_| CommandError::App("Google did not answer".into()))?
            .map_err(|error| CommandError::App(error.to_string()))?;
        Ok(match access {
            DriveAccess::Token(token) => Some(token),
            DriveAccess::NeedsConsent | DriveAccess::Refused => None,
        })
    }

    async fn forget(token: String) {
        let _ = tauri::async_runtime::spawn_blocking(move || drive_forget(&token)).await;
    }

    /// The phone's model as its name among the devices («Pixel 8»).
    async fn name_this_phone(sync: &SyncState) {
        if let Ok(Ok(name)) =
            tauri::async_runtime::spawn_blocking(tauri_plugin_cloudify_mobile::device_name).await
        {
            let _ = sync.rename_device(&name);
        }
    }

    fn drive_error(error: drive::Error) -> CommandError {
        CommandError::App(format!("Google Drive: {error}"))
    }

    /// Pulls with a token, asking for a fresh one once if Drive refuses it.
    async fn pull(
        mirror: &std::path::Path,
        device: &str,
        interactive: bool,
    ) -> CommandResult<Option<String>> {
        let drive = DriveMirror::new().map_err(drive_error)?;
        for attempt in 0..2 {
            let Some(token) = token(interactive).await? else {
                return Ok(None);
            };
            match drive.pull(&token, mirror, device).await {
                Ok(_) => return Ok(Some(token)),
                Err(drive::Error::Unauthorized) if attempt == 0 => forget(token).await,
                Err(error) => return Err(drive_error(error)),
            }
        }
        Err(CommandError::App("Google Drive refused the sign-in".into()))
    }

    async fn push(mirror: &std::path::Path, device: &str, token: &str) -> CommandResult<()> {
        let drive = DriveMirror::new().map_err(drive_error)?;
        match drive.push(token, mirror, device).await {
            Ok(_) => Ok(()),
            Err(drive::Error::Unauthorized) => {
                forget(token.to_owned()).await;
                let Some(fresh) = self::token(false).await? else {
                    return Err(CommandError::App("Google Drive refused the sign-in".into()));
                };
                drive
                    .push(&fresh, mirror, device)
                    .await
                    .map(drop)
                    .map_err(drive_error)
            }
            Err(error) => Err(drive_error(error)),
        }
    }

    /// «Подключить» Google Drive: the person says yes to Google (once), what
    /// the computers left in `My Drive/Cloudify/` comes down, and this phone says hello there.
    pub async fn connect(
        app: &AppHandle,
        sync: &SyncState,
        cloud: Option<String>,
    ) -> CommandResult<Status> {
        if cloud.as_deref() != Some(GOOGLE_DRIVE) {
            return Err(CommandError::App(
                "a phone syncs only through Google Drive".into(),
            ));
        }
        name_this_phone(sync).await;
        let mirror = mirror(app)?;
        let device = sync.status().device_id;
        let Some(token) = pull(&mirror, &device, true).await? else {
            return Err(CommandError::App(
                "Google did not allow access to Drive".into(),
            ));
        };
        let status = tokio::task::block_in_place(|| sync.connect(&mirror, cloud))?;
        push(&mirror, &device, &token).await?;
        Ok(status)
    }

    /// One sync: Drive down, the folder sync, this phone's files up.
    pub async fn run(
        app: &AppHandle,
        sync: &SyncState,
        input: Input,
        local: &LocalFilesState,
        diary: &DiaryState,
        progress: &(dyn Fn(Progress) + Sync),
    ) -> CommandResult<Outcome> {
        let status = sync.status();
        if status.cloud.as_deref() != Some(GOOGLE_DRIVE) || status.folder.is_none() {
            return tokio::task::block_in_place(|| {
                sync.run(input, local, diary.shared(), progress)
            });
        }
        let mirror = mirror(app)?;
        let device = status.device_id;
        let token = match pull(&mirror, &device, false).await {
            Ok(Some(token)) => token,
            Ok(None) => {
                return Ok(sync.failed(
                    "folder",
                    "Google Drive needs your yes again: connect it once more".into(),
                ));
            }
            Err(error) => return Ok(sync.failed("folder", error.to_string())),
        };
        let mut outcome =
            tokio::task::block_in_place(|| sync.run(input, local, diary.shared(), progress))?;
        if let Err(error) = push(&mirror, &device, &token).await {
            outcome.problems.push(crate::cloud_sync::Problem {
                part: "folder",
                message: error.to_string(),
            });
        }
        Ok(outcome)
    }
}
