//! Cloudify's phone side — Kotlin on Android (`android/`), Swift on iOS
//! (`ios/`) — reached from the app's Rust. The iPhone half so far keeps the
//! token in the Keychain, signs in, and shows the lock screen; the rest
//! answers «not on iPhone yet». Three things a phone needs that Rust has no portable answer for:
//!
//! - **The token's safe.** The `keyring` crate has no Android store, so the
//!   token is sealed with AES-GCM under a key that never leaves Android's
//!   keystore, and kept sealed in the app's private preferences.
//! - **Sign-in.** Tauri opens no second window on a phone, so SoundCloud's
//!   sign-in page opens in a plain WebView activity of its own; its
//!   `oauth_token` cookie (HttpOnly: only Android's cookie manager sees it)
//!   comes back as the session.
//! - **Playing with the screen off.** Android starves a WebView in the
//!   background; a foreground service with a media session keeps the app
//!   alive and owns the lock screen's controls. It plays nothing itself —
//!   presses come back as [`MediaAction`]s.
//!
//! Elsewhere the plugin is empty and the functions don't exist: callers keep
//! their own `#[cfg(mobile)]` (or `target_os = "android"` for what only
//! Android has).

use serde::{Deserialize, Serialize};
use tauri::Wry;
use tauri::plugin::{Builder, TauriPlugin};

#[cfg(mobile)]
mod native;
#[cfg(mobile)]
pub use native::*;

/// What went wrong on the phone side.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("the phone side is not ready")]
    NotReady,
    #[error("the phone refused: {0}")]
    Refused(String),
}

/// What the lock screen and the notification show. The words are the
/// window's, in its language.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub title: String,
    pub artist: String,
    /// A cover to show, from SoundCloud's CDN.
    pub artwork: Option<String>,
    pub duration_ms: u64,
    pub position_ms: u64,
    pub playing: bool,
    pub has_previous: bool,
    pub has_next: bool,
    /// The notification channel's name in the system's settings («Музыка»).
    pub channel_name: String,
    /// The notification's buttons, for screen readers.
    pub play_word: String,
    pub pause_word: String,
    pub previous_word: String,
    pub next_word: String,
}

/// A press on the lock screen, the notification or a headset, a call taking
/// the sound away, the system's «back», or a SoundCloud link handed to the app.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaAction {
    /// `play`, `pause`, `next`, `previous`, `stop`, `seek`, `back` or `link`.
    pub action: String,
    /// Where to, for `seek`.
    #[serde(default)]
    pub position_ms: Option<u64>,
    /// The soundcloud.com link, for `link` (shared to Cloudify or opened in it).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
}

/// The plugin: on Android it brings up the Kotlin side; elsewhere it does nothing.
pub fn init() -> TauriPlugin<Wry> {
    Builder::new("cloudify-mobile")
        .setup(|_app, _api| {
            #[cfg(mobile)]
            native::register(_api)?;
            Ok(())
        })
        .build()
}
