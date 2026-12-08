//! A genre's or a tag's own page: its newest and its most played tracks.
//! Twins: `src/api/genres.ts`. Its trending playlist is one of SoundCloud's
//! own and opens with `home::system_playlist`.

use soundcloud::{OffsetRequest, Page, PageRequest, SearchPage, Track};
use tauri::State;

use crate::error::CommandResult;
use crate::state::AppState;

/// The newest tracks of a genre or tag, newest first, paged by cursor.
/// `None` is the first page at full size.
#[tauri::command]
pub async fn genre_recent(
    tag: String,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Track>> {
    Ok(state
        .client()
        .await
        .recent_tracks(&tag, page.unwrap_or_default())
        .await?)
}

/// The most played tracks of a genre or tag, paged by offset.
#[tauri::command]
pub async fn genre_popular(
    tag: String,
    page: Option<OffsetRequest>,
    state: State<'_, AppState>,
) -> CommandResult<SearchPage<Track>> {
    Ok(state
        .client()
        .await
        .tag_tracks(&tag, page.unwrap_or_default())
        .await?)
}
