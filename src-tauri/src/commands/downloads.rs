//! Saving tracks for listening without a network. Twins: `src/api/downloads.ts`.

use soundcloud::Track;
use tauri::State;

use crate::downloads::{Asked, DownloadsState, Listing};
use crate::error::CommandResult;

/// Every saved track (newest first) and every download not finished yet.
#[tauri::command]
pub fn downloads(downloads: State<'_, DownloadsState>) -> CommandResult<Listing> {
    downloads.list()
}

/// Puts tracks in the download queue; Go+ and encrypted-only ones are refused, with why.
#[tauri::command]
pub fn download_tracks(
    tracks: Vec<Track>,
    downloads: State<'_, DownloadsState>,
) -> CommandResult<Asked> {
    downloads.ask(tracks)
}

#[tauri::command]
pub fn download_pause(track_id: u64, downloads: State<'_, DownloadsState>) -> CommandResult<()> {
    downloads.pause(track_id)
}

#[tauri::command]
pub fn download_pause_all(downloads: State<'_, DownloadsState>) -> CommandResult<()> {
    downloads.pause_all()
}

/// Lets paused or failed downloads go on: these, or all of them; with
/// `onlyNetwork`, only those a lost network stopped.
#[tauri::command]
pub fn download_resume(
    track_ids: Option<Vec<u64>>,
    only_network: Option<bool>,
    downloads: State<'_, DownloadsState>,
) -> CommandResult<u32> {
    downloads.resume(track_ids, only_network.unwrap_or(false))
}

/// Stops a download and forgets what it fetched.
#[tauri::command]
pub fn download_cancel(track_id: u64, downloads: State<'_, DownloadsState>) -> CommandResult<()> {
    downloads.cancel(track_id)
}

/// Deletes saved copies; returns how many there were.
#[tauri::command]
pub fn download_delete(
    track_ids: Vec<u64>,
    downloads: State<'_, DownloadsState>,
) -> CommandResult<u32> {
    downloads.delete(track_ids)
}

/// How many tracks are saved and how many bytes they take.
#[tauri::command]
pub fn downloads_size(downloads: State<'_, DownloadsState>) -> CommandResult<DownloadsSize> {
    let (tracks, bytes) = downloads.size()?;
    Ok(DownloadsSize { tracks, bytes })
}

#[derive(serde::Serialize)]
pub struct DownloadsSize {
    pub tracks: u64,
    pub bytes: u64,
}
