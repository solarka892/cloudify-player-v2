use serde::Serialize;

use crate::dock_icon::{self, DockIcon};
use crate::error::CommandResult;

/// Mirrored by `AppInfo` in `src/api/app.ts`.
#[derive(Debug, Serialize)]
pub struct AppInfo {
    name: String,
    version: String,
}

#[tauri::command]
pub fn app_info(app: tauri::AppHandle) -> AppInfo {
    let package = app.package_info();
    AppInfo {
        name: package.name.clone(),
        version: package.version.to_string(),
    }
}

/// Shows the chosen picture in the Dock (macOS; elsewhere nothing happens).
#[tauri::command]
pub fn set_dock_icon(app: tauri::AppHandle, icon: DockIcon) -> CommandResult<()> {
    dock_icon::set(&app, icon)
}
