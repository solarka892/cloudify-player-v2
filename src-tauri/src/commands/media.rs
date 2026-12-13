//! What's playing, for the lock screen and the notification on Android
//! (elsewhere the window's own Media Session does that, and these do
//! nothing). Twins: `src/api/media.ts`. Presses come back to the window as
//! `media-action` events.

use tauri_plugin_cloudify_mobile::MediaState;

use crate::error::CommandResult;

/// Shows the playing track on the lock screen and keeps the app alive while it plays.
#[tauri::command]
pub async fn media_update(state: MediaState) -> CommandResult<()> {
    #[cfg(mobile)]
    {
        native(move || tauri_plugin_cloudify_mobile::media_update(&state)).await
    }
    #[cfg(not(mobile))]
    {
        let _ = state;
        Ok(())
    }
}

/// Nothing to play any more: the lock screen lets go.
#[tauri::command]
pub async fn media_stop() -> CommandResult<()> {
    #[cfg(mobile)]
    {
        native(tauri_plugin_cloudify_mobile::media_stop).await
    }
    #[cfg(not(mobile))]
    {
        Ok(())
    }
}

/// A light tap of the iPhone's Taptic Engine: `tap`, `tick` or `thud`.
/// Android buzzes from the page itself (`navigator.vibrate`); elsewhere nothing.
#[tauri::command]
pub async fn haptic(kind: String) -> CommandResult<()> {
    #[cfg(target_os = "ios")]
    {
        native(move || tauri_plugin_cloudify_mobile::haptic(&kind)).await
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = kind;
        Ok(())
    }
}

/// The system's «back» with nothing left to close or go back to: the home
/// screen, with the app (and the music) still running. Only on Android.
#[tauri::command]
pub async fn app_leave() -> CommandResult<()> {
    #[cfg(mobile)]
    {
        native(tauri_plugin_cloudify_mobile::leave).await
    }
    #[cfg(not(mobile))]
    {
        Ok(())
    }
}

#[cfg(mobile)]
async fn native(
    work: impl FnOnce() -> Result<(), tauri_plugin_cloudify_mobile::Error> + Send + 'static,
) -> CommandResult<()> {
    use crate::error::CommandError;
    tokio::task::spawn_blocking(work)
        .await
        .map_err(|_| CommandError::App("the lock screen did not answer".into()))?
        .map_err(|error| CommandError::App(error.to_string()))
}
