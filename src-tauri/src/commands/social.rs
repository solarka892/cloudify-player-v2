//! Following people, reposting and liking playlists. Twins: `src/api/social.ts`.
//!
//! Every one of these is a write: SoundCloud's bot filter (DataDome) may
//! refuse it, and that comes back as `bot-filtered`, never as success and
//! never as a dead session.

use tauri::State;

use crate::error::CommandResult;
use crate::state::AppState;

#[tauri::command]
pub async fn follow_user(user_id: u64, state: State<'_, AppState>) -> CommandResult<()> {
    Ok(state.client().await.follow(user_id).await?)
}

#[tauri::command]
pub async fn unfollow_user(user_id: u64, state: State<'_, AppState>) -> CommandResult<()> {
    Ok(state.client().await.unfollow(user_id).await?)
}

#[tauri::command]
pub async fn repost_track(track_id: u64, state: State<'_, AppState>) -> CommandResult<()> {
    Ok(state.client().await.repost_track(track_id).await?)
}

#[tauri::command]
pub async fn unrepost_track(track_id: u64, state: State<'_, AppState>) -> CommandResult<()> {
    Ok(state.client().await.unrepost_track(track_id).await?)
}

#[tauri::command]
pub async fn repost_playlist(playlist_id: u64, state: State<'_, AppState>) -> CommandResult<()> {
    Ok(state.client().await.repost_playlist(playlist_id).await?)
}

#[tauri::command]
pub async fn unrepost_playlist(playlist_id: u64, state: State<'_, AppState>) -> CommandResult<()> {
    Ok(state.client().await.unrepost_playlist(playlist_id).await?)
}

/// Likes a playlist or an album.
#[tauri::command]
pub async fn like_playlist(playlist_id: u64, state: State<'_, AppState>) -> CommandResult<()> {
    Ok(state.client().await.like_playlist(playlist_id).await?)
}

#[tauri::command]
pub async fn unlike_playlist(playlist_id: u64, state: State<'_, AppState>) -> CommandResult<()> {
    Ok(state.client().await.unlike_playlist(playlist_id).await?)
}
