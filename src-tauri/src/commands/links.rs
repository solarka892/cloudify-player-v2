//! A soundcloud.com link opened inside the app. Twin: `src/api/links.ts`.

use soundcloud::Resource;
use tauri::State;

use crate::error::CommandResult;
use crate::state::AppState;

/// What a soundcloud.com (or on.soundcloud.com) link points at: a track, a
/// person or a playlist. Anything that is not a SoundCloud link is refused
/// before a request is made.
#[tauri::command]
pub async fn open_link(link: String, state: State<'_, AppState>) -> CommandResult<Resource> {
    Ok(state.client().await.resolve(&link).await?)
}
