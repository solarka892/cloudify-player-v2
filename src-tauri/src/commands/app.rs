use serde::{Deserialize, Serialize};

use crate::dock_icon::{self, DockIcon};
use crate::error::{CommandError, CommandResult};
use crate::window_output;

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

/// How WebView2 shows its picture, this run (Windows only; `None` elsewhere).
#[tauri::command]
pub fn window_output() -> Option<window_output::Mode> {
    cfg!(windows).then(window_output::current)
}

/// Keeps a new way for WebView2 to show its picture and starts the app again with it.
#[tauri::command]
pub fn set_window_output(app: tauri::AppHandle, mode: window_output::Mode) -> CommandResult<()> {
    window_output::save(&app, mode).map_err(CommandError::App)?;
    app.restart()
}

/// The project's own pages «О приложении» links to. Mirrored by `ProjectPage`
/// in `src/api/app.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum ProjectPage {
    Home,
    Issues,
    License,
    /// The Telegram channel.
    Telegram,
    /// The app's TikTok.
    Tiktok,
    /// The project's site.
    Site,
    /// The developer's own site.
    Developer,
}

/// Where a project page is: the repository the app was built from, or one of
/// the project's few fixed addresses, so the window cannot be made to open anything else.
fn project_url(page: ProjectPage) -> String {
    let home = env!("CARGO_PKG_REPOSITORY").trim_end_matches('/');
    match page {
        ProjectPage::Home => home.to_owned(),
        ProjectPage::Issues => format!("{home}/issues"),
        ProjectPage::License => format!("{home}/blob/main/LICENSE"),
        ProjectPage::Telegram => "https://t.me/cloudify_player".to_owned(),
        ProjectPage::Tiktok => "https://www.tiktok.com/@cloudify_player".to_owned(),
        ProjectPage::Site => "https://cloudify-player-v2.vercel.app".to_owned(),
        ProjectPage::Developer => "https://s01ar.dev".to_owned(),
    }
}

/// Opens one of the project's pages in the default browser.
#[tauri::command]
pub fn open_project_page(page: ProjectPage) -> CommandResult<()> {
    super::links::launch(&project_url(page))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn project_pages_stay_in_the_repository() {
        for page in [ProjectPage::Home, ProjectPage::Issues, ProjectPage::License] {
            let url = project_url(page);
            assert!(url.starts_with("https://github.com/"), "{url}");
            assert!(url.starts_with(env!("CARGO_PKG_REPOSITORY")), "{url}");
        }
    }

    #[test]
    fn the_projects_other_pages_are_fixed_https_addresses() {
        for page in [
            ProjectPage::Telegram,
            ProjectPage::Tiktok,
            ProjectPage::Site,
            ProjectPage::Developer,
        ] {
            let url = project_url(page);
            assert!(url.starts_with("https://"), "{url}");
            assert!(url::Url::parse(&url).is_ok(), "{url}");
        }
    }
}
