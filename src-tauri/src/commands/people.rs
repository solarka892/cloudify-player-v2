//! Other people on SoundCloud: an artist's profile. Twins: `src/api/people.ts`.
//! All of it is public: it works signed out too.

use soundcloud::{Page, PageRequest, Playlist, Repost, Track, TrackOrPlaylist, User};
use tauri::State;

use crate::error::CommandResult;
use crate::state::AppState;

/// How many pinned items and related artists a profile shows.
const SHELF: u32 = 24;

/// The person as SoundCloud has them now: counts and description included.
#[tauri::command]
pub async fn artist(user_id: u64, state: State<'_, AppState>) -> CommandResult<User> {
    Ok(state.client().await.user(user_id).await?)
}

/// An artist's most played tracks, most played first.
#[tauri::command]
pub async fn artist_top_tracks(
    user_id: u64,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Track>> {
    Ok(state
        .client()
        .await
        .user_top_tracks(user_id, page.unwrap_or_default())
        .await?)
}

/// Everything the artist uploaded, newest first.
#[tauri::command]
pub async fn artist_tracks(
    user_id: u64,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Track>> {
    Ok(state
        .client()
        .await
        .user_tracks(user_id, page.unwrap_or_default())
        .await?)
}

#[tauri::command]
pub async fn artist_albums(
    user_id: u64,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Playlist>> {
    Ok(state
        .client()
        .await
        .user_albums(user_id, page.unwrap_or_default())
        .await?)
}

/// The artist's playlists, albums left out.
#[tauri::command]
pub async fn artist_playlists(
    user_id: u64,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Playlist>> {
    Ok(state
        .client()
        .await
        .user_playlists(user_id, page.unwrap_or_default())
        .await?)
}

/// Tracks and playlists the artist reposted, latest first.
#[tauri::command]
pub async fn artist_reposts(
    user_id: u64,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Repost>> {
    Ok(state
        .client()
        .await
        .user_reposts(user_id, page.unwrap_or_default())
        .await?)
}

/// What the artist pinned to the top of their profile.
#[tauri::command]
pub async fn artist_spotlight(
    user_id: u64,
    state: State<'_, AppState>,
) -> CommandResult<Vec<TrackOrPlaylist>> {
    Ok(state
        .client()
        .await
        .user_spotlight(user_id, PageRequest::first(SHELF))
        .await?
        .items)
}

/// "Fans also like": artists like this one.
#[tauri::command]
pub async fn related_artists(user_id: u64, state: State<'_, AppState>) -> CommandResult<Vec<User>> {
    Ok(state
        .client()
        .await
        .related_artists(user_id, PageRequest::first(SHELF))
        .await?
        .items)
}
