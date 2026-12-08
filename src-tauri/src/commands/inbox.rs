//! Notifications, read only. Twin: `src/api/inbox.ts`.
//!
//! Nothing here marks anything: SoundCloud has no "mark as seen", so what
//! has been seen is kept by the frontend.

use soundcloud::{Notification, Page, PageRequest};
use tauri::State;

use crate::error::CommandResult;
use crate::state::AppState;

/// Notifications, newest first. `None` is the first page at full size.
#[tauri::command]
pub async fn notifications(
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Notification>> {
    let client = state.client().await;
    Ok(client.activities(page.unwrap_or_default()).await?)
}
