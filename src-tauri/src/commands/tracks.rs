//! One track's own page: the track itself, what people said and who it
//! reached. Twins: `src/api/tracks.ts`.

use soundcloud::{Comment, Page, PageRequest, Playlist, Track, User};
use tauri::State;

use crate::error::CommandResult;
use crate::state::AppState;

/// The track as SoundCloud has it now: description, tags and counts included.
#[tauri::command]
pub async fn track(track_id: u64, state: State<'_, AppState>) -> CommandResult<Track> {
    Ok(state.client().await.track(track_id).await?)
}

/// Comments, newest first; timed ones carry where in the track they were left.
#[tauri::command]
pub async fn track_comments(
    track_id: u64,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Comment>> {
    Ok(state
        .client()
        .await
        .track_comments(track_id, page.unwrap_or_default())
        .await?)
}

/// Leaves a comment on the track, at `timestamp_ms` into it when given. A
/// write: SoundCloud's bot filter may refuse it (`bot-filtered`). `null` when
/// SoundCloud took it but sent nothing usable back.
#[tauri::command]
pub async fn post_comment(
    track_id: u64,
    body: String,
    timestamp_ms: Option<u64>,
    state: State<'_, AppState>,
) -> CommandResult<Option<Comment>> {
    Ok(state
        .client()
        .await
        .post_comment(track_id, &body, timestamp_ms)
        .await?)
}

/// Deletes one of the user's own comments. A write, like posting one.
#[tauri::command]
pub async fn delete_comment(comment_id: u64, state: State<'_, AppState>) -> CommandResult<()> {
    Ok(state.client().await.delete_comment(comment_id).await?)
}

/// Who liked the track, the latest first.
#[tauri::command]
pub async fn track_likers(
    track_id: u64,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<User>> {
    Ok(state
        .client()
        .await
        .track_likers(track_id, page.unwrap_or_default())
        .await?)
}

/// Who reposted the track, the latest first.
#[tauri::command]
pub async fn track_reposters(
    track_id: u64,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<User>> {
    Ok(state
        .client()
        .await
        .track_reposters(track_id, page.unwrap_or_default())
        .await?)
}

/// The playlists the track is in.
#[tauri::command]
pub async fn track_in_playlists(
    track_id: u64,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Playlist>> {
    Ok(state
        .client()
        .await
        .track_in_playlists(track_id, page.unwrap_or_default())
        .await?)
}
