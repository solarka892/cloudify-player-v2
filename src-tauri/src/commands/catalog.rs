//! The original of a re-upload, from public catalogs. Twins: `src/api/catalog.ts`.

use catalog::Original;
use tauri::State;

use crate::catalog_cache::CatalogState;
use crate::error::CommandResult;

/// The track's original, looked up by the name and length it is asked with
/// (`artist` empty when the upload does not say) and kept after the first
/// time; `None` when no catalog has one that fits. The window calls it only
/// when the person has turned the lookup on.
#[tauri::command]
pub async fn catalog_original(
    track_id: u64,
    artist: String,
    title: String,
    seconds: f64,
    catalog: State<'_, CatalogState>,
) -> CommandResult<Option<Original>> {
    catalog.find(track_id, &artist, &title, seconds).await
}

/// Forgets every lookup; returns how many there were.
#[tauri::command]
pub fn catalog_forget(catalog: State<'_, CatalogState>) -> CommandResult<u64> {
    catalog.forget()
}
