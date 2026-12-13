//! «Синхронизация». Twins: `src/api/sync.ts`.

use std::path::PathBuf;

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use crate::cloud_sync::{Input, Outcome, Status, SyncState};
use crate::diary_file::DiaryState;
use crate::error::{CommandError, CommandResult};
use crate::local_files::LocalFilesState;

/// One way to sync, as the window lists it. Twin: `CloudPlace` in `src/api/sync.ts`.
#[derive(Serialize)]
pub struct CloudRow {
    /// `cloudsync::CloudKind`'s name, or `google-drive-api` for Drive without its app.
    kind: String,
    name: String,
    /// The synced folder; `None` when the cloud's app is not here.
    path: Option<PathBuf>,
}

/// Every cloud this computer can have: found ones first, with their folder;
/// the rest with none (the window greys them out and says to install the app).
/// On a computer, Google Drive without its app comes last, by Cloudify's own
/// mirror (see `mirror_sync`).
#[tauri::command]
pub async fn sync_clouds(app: AppHandle) -> CommandResult<Vec<CloudRow>> {
    let direct = CloudRow {
        kind: mirror_sync::DIRECT.to_owned(),
        name: cloudsync::CloudKind::GoogleDrive.name().to_owned(),
        path: Some(mirror_sync::mirror(&app)?),
    };
    // A phone has no cloud folders: only Google Drive, through the mirror.
    #[cfg(target_os = "android")]
    {
        Ok(vec![direct])
    }
    #[cfg(not(target_os = "android"))]
    {
        use tauri::Manager;
        let home = app
            .path()
            .home_dir()
            .map_err(|error| CommandError::App(format!("no home folder: {error}")))?;
        // A cloud's folder can be slow to answer (its app brings it down on demand): off the main thread.
        let found = tokio::task::block_in_place(|| crate::cloud_sync::clouds(&home));
        let mut rows: Vec<CloudRow> = found
            .into_iter()
            .map(|place| CloudRow {
                kind: serde_json::to_value(place.kind)
                    .ok()
                    .and_then(|kind| kind.as_str().map(str::to_owned))
                    .unwrap_or_default(),
                name: place.name,
                path: place.path,
            })
            .collect();
        rows.push(direct);
        Ok(rows)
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
    if cfg!(target_os = "android") || cloud.as_deref() == Some(mirror_sync::DIRECT) {
        let _ = folder;
        return mirror_sync::connect(&app, &sync, cloud).await;
    }
    tokio::task::block_in_place(|| sync.connect(&PathBuf::from(folder), cloud))
}

/// Stops syncing; everything here and in the shared folder stays.
#[tauri::command]
pub async fn sync_disconnect(sync: State<'_, SyncState>) -> CommandResult<Status> {
    // Waits for a sync going on to finish: off the main thread.
    tokio::task::block_in_place(|| sync.disconnect())
}

/// Google Drive without its app, on a computer: whether there is the person's
/// own OAuth client, and their yes.
#[tauri::command]
pub async fn drive_account(
    drive: State<'_, crate::google_drive::GoogleDriveState>,
) -> CommandResult<crate::google_drive::DriveAccount> {
    drive.account().await
}

/// Keeps the person's own OAuth client (from their Google Cloud project).
#[tauri::command]
pub async fn drive_set_client(
    id: String,
    secret: String,
    drive: State<'_, crate::google_drive::GoogleDriveState>,
) -> CommandResult<crate::google_drive::DriveAccount> {
    drive.set_client(id, secret).await?;
    drive.account().await
}

/// Forgets the client and the yes; syncing through Drive stops.
#[tauri::command]
pub async fn drive_forget(
    sync: State<'_, SyncState>,
    drive: State<'_, crate::google_drive::GoogleDriveState>,
) -> CommandResult<Status> {
    let status = if sync.status().cloud.as_deref() == Some(mirror_sync::DIRECT) {
        tokio::task::block_in_place(|| sync.disconnect())?
    } else {
        sync.status()
    };
    drive.forget().await?;
    Ok(status)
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
    mirror_sync::run(&app, &sync, input, &local, &diary, &progress).await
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

/// Syncing through Google Drive without its app: on a phone (which has no
/// cloud folders) and on a computer that chose «Google Drive без программы».
/// The shared folder is a mirror in the app's own data (`sync/drive/Cloudify/`):
/// it is brought down from Google Drive (`My Drive/Cloudify/`, the folder
/// Google Drive for desktop keeps on the other computers) before each sync and
/// this device's own files go up after it. The folder sync in between is the
/// usual one. A phone gets its tokens from Google Play services; a computer
/// from the person's own OAuth client (`google_drive.rs`).
mod mirror_sync {
    use std::path::PathBuf;

    use drive::DriveMirror;
    use tauri::{AppHandle, Manager};

    use crate::cloud_sync::{Input, Outcome, Progress, Status, SyncState};
    use crate::diary_file::DiaryState;
    use crate::error::{CommandError, CommandResult};
    use crate::local_files::LocalFilesState;

    /// The cloud's name in the sync's status: a phone's Drive has always been `google-drive`.
    #[cfg(target_os = "android")]
    pub const DIRECT: &str = "google-drive";
    /// On a computer `google-drive` is Drive's own folder; the mirror is this.
    #[cfg(not(target_os = "android"))]
    pub const DIRECT: &str = "google-drive-api";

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
    #[cfg(target_os = "android")]
    async fn token(_app: &AppHandle, interactive: bool) -> CommandResult<Option<String>> {
        use tauri_plugin_cloudify_mobile::{DriveAccess, drive_token};
        let access = tauri::async_runtime::spawn_blocking(move || drive_token(interactive))
            .await
            .map_err(|_| CommandError::App("Google did not answer".into()))?
            .map_err(|error| CommandError::App(error.to_string()))?;
        Ok(match access {
            DriveAccess::Token(token) => Some(token),
            DriveAccess::NeedsConsent | DriveAccess::Refused => None,
        })
    }

    /// A token from the person's own OAuth client; `interactive` asks for the yes in the browser.
    #[cfg(not(target_os = "android"))]
    async fn token(app: &AppHandle, interactive: bool) -> CommandResult<Option<String>> {
        let drive = app.state::<crate::google_drive::GoogleDriveState>();
        if let Some(token) = drive.token().await? {
            return Ok(Some(token));
        }
        if !interactive {
            return Ok(None);
        }
        drive.sign_in().await?;
        drive.token().await
    }

    #[cfg(target_os = "android")]
    async fn forget(_app: &AppHandle, token: String) {
        let _ = tauri::async_runtime::spawn_blocking(move || {
            tauri_plugin_cloudify_mobile::drive_forget(&token)
        })
        .await;
    }

    #[cfg(not(target_os = "android"))]
    async fn forget(app: &AppHandle, token: String) {
        app.state::<crate::google_drive::GoogleDriveState>()
            .forget_access(&token)
            .await;
    }

    /// The phone's model as its name among the devices («Pixel 8»); a computer keeps its own.
    async fn name_this_device(sync: &SyncState) {
        #[cfg(target_os = "android")]
        if let Ok(Ok(name)) =
            tauri::async_runtime::spawn_blocking(tauri_plugin_cloudify_mobile::device_name).await
        {
            let _ = sync.rename_device(&name);
        }
        #[cfg(not(target_os = "android"))]
        let _ = sync;
    }

    fn drive_error(error: drive::Error) -> CommandError {
        CommandError::App(format!("Google Drive: {error}"))
    }

    /// Pulls with a token, asking for a fresh one once if Drive refuses it.
    async fn pull(
        app: &AppHandle,
        mirror: &std::path::Path,
        device: &str,
        interactive: bool,
    ) -> CommandResult<Option<String>> {
        let drive = DriveMirror::new().map_err(drive_error)?;
        for attempt in 0..2 {
            let Some(token) = token(app, interactive).await? else {
                return Ok(None);
            };
            match drive.pull(&token, mirror, device).await {
                Ok(_) => return Ok(Some(token)),
                Err(drive::Error::Unauthorized) if attempt == 0 => forget(app, token).await,
                Err(error) => return Err(drive_error(error)),
            }
        }
        Err(CommandError::App("Google Drive refused the sign-in".into()))
    }

    async fn push(
        app: &AppHandle,
        mirror: &std::path::Path,
        device: &str,
        token: &str,
    ) -> CommandResult<()> {
        let drive = DriveMirror::new().map_err(drive_error)?;
        match drive.push(token, mirror, device).await {
            Ok(_) => Ok(()),
            Err(drive::Error::Unauthorized) => {
                forget(app, token.to_owned()).await;
                let Some(fresh) = self::token(app, false).await? else {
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
    /// the others left in `My Drive/Cloudify/` comes down, and this device says hello there.
    pub async fn connect(
        app: &AppHandle,
        sync: &SyncState,
        cloud: Option<String>,
    ) -> CommandResult<Status> {
        if cloud.as_deref() != Some(DIRECT) {
            return Err(CommandError::App(
                "a phone syncs only through Google Drive".into(),
            ));
        }
        name_this_device(sync).await;
        let mirror = mirror(app)?;
        let device = sync.status().device_id;
        let Some(token) = pull(app, &mirror, &device, true).await? else {
            return Err(CommandError::App(
                "Google did not allow access to Drive".into(),
            ));
        };
        let status = tokio::task::block_in_place(|| sync.connect(&mirror, cloud))?;
        push(app, &mirror, &device, &token).await?;
        Ok(status)
    }

    /// One sync: Drive down, the folder sync, this device's files up. Any other
    /// cloud's folder is the plain folder sync.
    pub async fn run(
        app: &AppHandle,
        sync: &SyncState,
        input: Input,
        local: &LocalFilesState,
        diary: &DiaryState,
        progress: &(dyn Fn(Progress) + Sync),
    ) -> CommandResult<Outcome> {
        let status = sync.status();
        if status.cloud.as_deref() != Some(DIRECT) || status.folder.is_none() {
            return tokio::task::block_in_place(|| {
                sync.run(input, local, diary.shared(), progress)
            });
        }
        let mirror = mirror(app)?;
        let device = status.device_id;
        let token = match pull(app, &mirror, &device, false).await {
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
        if let Err(error) = push(app, &mirror, &device, &token).await {
            outcome.problems.push(crate::cloud_sync::Problem {
                part: "folder",
                message: error.to_string(),
            });
        }
        Ok(outcome)
    }
}
