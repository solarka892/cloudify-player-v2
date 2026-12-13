//! «Обновить»: a newer Cloudify from the project's GitHub releases, installed
//! in place. Twins: `src/api/update.ts`.
//!
//! The release's `latest.json` names the files of each system and their
//! signatures; the updater plugin checks each download against the public key
//! in `tauri.conf.json`, so only a release signed with the project's own key
//! is installed. On a phone there is nothing to install from here: the check
//! answers «nothing new».

use serde::Serialize;
use tauri::{AppHandle, State};

use crate::error::{CommandError, CommandResult};

/// A newer version, for the window.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub version: String,
    pub current: String,
    /// The release's notes, as written on GitHub.
    pub notes: Option<String>,
}

/// How far the download is, as `update-progress` events.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Progress {
    downloaded: u64,
    total: Option<u64>,
}

/// The update found last, kept for «Обновить».
#[derive(Default)]
pub struct UpdateState {
    #[cfg(desktop)]
    found: tokio::sync::Mutex<Option<tauri_plugin_updater::Update>>,
}

fn refused(error: impl std::fmt::Display) -> CommandError {
    CommandError::App(format!("update: {error}"))
}

/// Asks GitHub for a newer release; `None` when this one is the newest.
#[tauri::command]
pub async fn update_check(
    app: AppHandle,
    state: State<'_, UpdateState>,
) -> CommandResult<Option<UpdateInfo>> {
    #[cfg(desktop)]
    {
        use tauri_plugin_updater::UpdaterExt;
        let update = app
            .updater()
            .map_err(refused)?
            .check()
            .await
            .map_err(refused)?;
        let info = update.as_ref().map(|update| UpdateInfo {
            version: update.version.clone(),
            current: update.current_version.clone(),
            notes: update.body.clone().filter(|notes| !notes.trim().is_empty()),
        });
        *state.found.lock().await = update;
        Ok(info)
    }
    #[cfg(mobile)]
    {
        let _ = (app, state);
        Ok(None)
    }
}

/// Downloads the update found by the last check, installs it and starts the new version.
#[tauri::command]
pub async fn update_install(app: AppHandle, state: State<'_, UpdateState>) -> CommandResult<()> {
    #[cfg(desktop)]
    {
        use tauri::Emitter;
        let Some(update) = state.found.lock().await.take() else {
            return Err(CommandError::App("no update to install".into()));
        };
        let mut downloaded = 0u64;
        let progress = app.clone();
        update
            .download_and_install(
                move |chunk, total| {
                    downloaded += chunk as u64;
                    let _ = progress.emit("update-progress", Progress { downloaded, total });
                },
                || {},
            )
            .await
            .map_err(refused)?;
        // On Windows the installer has already closed the app; elsewhere the new one starts now.
        app.restart();
    }
    #[cfg(mobile)]
    {
        let _ = (app, state);
        Err(CommandError::App("a phone updates its own way".into()))
    }
}
