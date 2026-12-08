//! The optional connections: Last.fm and Discord. Twins: `src/api/connect.ts`.

use lastfm::{Play, Scrobble};
use tauri::State;

use crate::connect_state::{ConnectState, LastfmStatus};
use crate::error::CommandResult;

/// What a played track is, as the window tells it.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Heard {
    artist: String,
    title: String,
    album: Option<String>,
    seconds: u32,
}

impl From<Heard> for Play {
    fn from(heard: Heard) -> Self {
        Play {
            artist: heard.artist,
            title: heard.title,
            album: heard.album,
            seconds: heard.seconds,
        }
    }
}

#[tauri::command]
pub async fn lastfm_status(state: State<'_, ConnectState>) -> CommandResult<LastfmStatus> {
    state.status().await
}

/// Keeps the person's own API key and secret (in the keychain, never shown again).
#[tauri::command]
pub async fn lastfm_save_keys(
    key: String,
    secret: String,
    state: State<'_, ConnectState>,
) -> CommandResult<LastfmStatus> {
    state.save_keys(&key, &secret).await
}

/// Opens last.fm in the browser, where the person allows the app.
#[tauri::command]
pub async fn lastfm_begin(state: State<'_, ConnectState>) -> CommandResult<LastfmStatus> {
    state.begin().await
}

/// After the person has allowed it: signs in.
#[tauri::command]
pub async fn lastfm_finish(state: State<'_, ConnectState>) -> CommandResult<LastfmStatus> {
    state.finish().await
}

/// Forgets the keys and the sign-in.
#[tauri::command]
pub async fn lastfm_disconnect(state: State<'_, ConnectState>) -> CommandResult<LastfmStatus> {
    state.disconnect().await
}

#[tauri::command]
pub async fn lastfm_now_playing(heard: Heard, state: State<'_, ConnectState>) -> CommandResult<()> {
    state.now_playing(&heard.into()).await
}

/// Writes a play into the history; `started_at` is Unix seconds.
#[tauri::command]
pub async fn lastfm_scrobble(
    heard: Heard,
    started_at: i64,
    state: State<'_, ConnectState>,
) -> CommandResult<()> {
    state
        .scrobble(Scrobble {
            play: heard.into(),
            started_at,
        })
        .await
}

/// Shows the track on Discord; resolves to whether Discord could be reached.
#[tauri::command]
pub async fn discord_set(
    app_id: String,
    title: String,
    artist: String,
    cover: Option<String>,
    start: i64,
    end: i64,
    state: State<'_, ConnectState>,
) -> CommandResult<bool> {
    #[cfg(desktop)]
    {
        let app = state.inner().discord.clone_handle();
        let shown = tauri::async_runtime::spawn_blocking(move || {
            app.set(
                &app_id,
                &crate::discord::Presence {
                    title,
                    artist,
                    cover,
                    start,
                    end,
                },
            )
        })
        .await
        .unwrap_or(false);
        Ok(shown)
    }
    #[cfg(not(desktop))]
    {
        let _ = (app_id, title, artist, cover, start, end, state);
        Ok(false)
    }
}

/// Takes the status away.
#[tauri::command]
pub async fn discord_clear(state: State<'_, ConnectState>) -> CommandResult<()> {
    #[cfg(desktop)]
    {
        let app = state.inner().discord.clone_handle();
        let _ = tauri::async_runtime::spawn_blocking(move || app.clear()).await;
    }
    #[cfg(not(desktop))]
    let _ = state;
    Ok(())
}
