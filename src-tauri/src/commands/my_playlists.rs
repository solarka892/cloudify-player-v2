//! Making and changing your own playlists. Twins: `src/api/myPlaylists.ts`.
//! Every one is a write SoundCloud's bot filter may refuse (`bot-filtered`).

use soundcloud::Playlist;
use tauri::State;

use crate::error::CommandResult;
use crate::state::AppState;

/// A new playlist, with `track_ids` in it (often the one track it was made for).
#[tauri::command]
pub async fn create_playlist(
    title: String,
    public: bool,
    track_ids: Vec<u64>,
    state: State<'_, AppState>,
) -> CommandResult<Playlist> {
    Ok(state
        .client()
        .await
        .create_playlist(&title, public, &track_ids)
        .await?)
}

/// A new name; the tracks are left alone.
#[tauri::command]
pub async fn rename_playlist(
    playlist_id: u64,
    title: String,
    state: State<'_, AppState>,
) -> CommandResult<()> {
    Ok(state
        .client()
        .await
        .rename_playlist(playlist_id, &title)
        .await?)
}

/// Adds a track at the end; `false` when it was in the playlist already.
#[tauri::command]
pub async fn add_to_playlist(
    playlist_id: u64,
    track_id: u64,
    state: State<'_, AppState>,
) -> CommandResult<bool> {
    Ok(state
        .client()
        .await
        .add_to_playlist(playlist_id, track_id)
        .await?)
}

/// Takes `removed` out and puts the tracks named in `order` in that order;
/// the answer is the list as it now stands on SoundCloud. Made on the list
/// SoundCloud holds, read whole first, so nothing else is lost or moved.
#[tauri::command]
pub async fn arrange_playlist(
    playlist_id: u64,
    order: Vec<u64>,
    removed: Vec<u64>,
    state: State<'_, AppState>,
) -> CommandResult<Vec<u64>> {
    Ok(state
        .client()
        .await
        .arrange_playlist(playlist_id, &order, &removed)
        .await?)
}

#[tauri::command]
pub async fn delete_playlist(playlist_id: u64, state: State<'_, AppState>) -> CommandResult<()> {
    Ok(state.client().await.delete_playlist(playlist_id).await?)
}
