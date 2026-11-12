//! The home page below «Подборка»: SoundCloud's own selections and the feed
//! from the people the user follows. Twins: `src/api/home.ts`.

use soundcloud::{FeedItem, Page, PageRequest, Playlist, Selection};
use tauri::State;

use crate::error::CommandResult;
use crate::state::AppState;

/// Rows asked of `/mixed-selections`; SoundCloud sent three signed out and
/// ignored the number (2026-11).
const SELECTION_ROWS: u32 = 10;

/// SoundCloud's rows for its home page («Curated by SoundCloud», «Trending by
/// genre»), each with its playlists, in SoundCloud's order and words.
#[tauri::command]
pub async fn home_selections(state: State<'_, AppState>) -> CommandResult<Vec<Selection>> {
    Ok(state
        .client()
        .await
        .mixed_selections(SELECTION_ROWS)
        .await?)
}

/// One of SoundCloud's own playlists (from a row like «Trending by genre»)
/// with every track, complete and in order. Opened by URN: they have no id.
#[tauri::command]
pub async fn system_playlist(urn: String, state: State<'_, AppState>) -> CommandResult<Playlist> {
    Ok(state.client().await.system_playlist(&urn).await?)
}

/// New posts and reposts from the people the user follows, newest first.
/// `None` is the first page at full size.
#[tauri::command]
pub async fn feed(
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<FeedItem>> {
    Ok(state.client().await.feed(page.unwrap_or_default()).await?)
}
