//! Song lyrics from LRCLIB. Twins: `src/api/lyrics.ts`.

use lyrics::Lyrics;
use tauri::State;

use crate::error::CommandResult;
use crate::lyrics_cache::LyricsState;

/// The track's lyrics, looked up by its real name and length (kept after
/// the first time); `None` when LRCLIB has none that fit.
#[tauri::command]
pub async fn lyrics(
    track_id: u64,
    artist: String,
    title: String,
    seconds: f64,
    lyrics: State<'_, LyricsState>,
) -> CommandResult<Option<Lyrics>> {
    lyrics.find(track_id, &artist, &title, seconds).await
}

/// Forgets every lookup; returns how many there were.
#[tauri::command]
pub fn lyrics_forget(lyrics: State<'_, LyricsState>) -> CommandResult<u64> {
    lyrics.forget()
}
