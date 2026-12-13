//! The session token's only home: the OS keychain (Keychain on macOS,
//! Credential Manager on Windows, the Secret Service on Linux) — on Android,
//! a store sealed by a key that never leaves Android's keystore (the
//! `cloudify-mobile` plugin). Never a file in the clear, never a log line.
//!
//! The key for the person's AI provider, if they gave one, lives beside it
//! as its own entry (`ai-provider`), by the same rules.
//!
//! Every call runs on a blocking thread: on macOS the keychain may stop to ask
//! the person for permission, and that must not freeze the window.

use soundcloud::Token;

use crate::error::{CommandError, CommandResult};

/// The app's bundle identifier, so the entry is easy to find in Keychain Access.
#[cfg(desktop)]
const SERVICE: &str = "io.github.solarka892.cloudify";
const ACCOUNT: &str = "soundcloud";
/// The AI provider's key: never the frontend's, never a file, never a log line.
const AI_ACCOUNT: &str = "ai-provider";
/// The person's Last.fm API key, secret and session, as one JSON entry.
const LASTFM_ACCOUNT: &str = "lastfm";
/// Google Drive on a computer: the person's own OAuth client and its refresh token, as JSON.
const GOOGLE_DRIVE_ACCOUNT: &str = "google-drive";
/// The person's own proxy address (it may carry a user name and password).
const PROXY_ACCOUNT: &str = "proxy";

/// The stored token, if there is one. A stored value that cannot be a token
/// (damaged, edited by hand) counts as none.
pub async fn load() -> CommandResult<Option<Token>> {
    blocking(|| Ok(read(ACCOUNT)?.and_then(|value| Token::new(&value).ok()))).await
}

pub async fn save(token: &Token) -> CommandResult<()> {
    let value = token.expose().to_owned();
    blocking(move || write(ACCOUNT, &value)).await
}

/// Deletes the stored token; nothing stored is not an error.
pub async fn forget() -> CommandResult<()> {
    blocking(|| delete(ACCOUNT)).await
}

/// Where one provider's key lives: `ai-provider:groq`. Before every service
/// had its own, the one key lived at `ai-provider`; Anthropic and a
/// hand-typed OpenAI-compatible service still find it there.
fn ai_account(slot: &str) -> String {
    format!("{AI_ACCOUNT}:{slot}")
}

fn inherits_old_key(slot: &str) -> bool {
    matches!(slot, "anthropic" | "openai")
}

/// The key of the provider at `slot`, if one is stored.
pub async fn load_ai_key(slot: &'static str) -> CommandResult<Option<String>> {
    blocking(move || {
        let own = read(&ai_account(slot))?.filter(|key| !key.trim().is_empty());
        if own.is_some() || !inherits_old_key(slot) {
            return Ok(own);
        }
        Ok(read(AI_ACCOUNT)?.filter(|key| !key.trim().is_empty()))
    })
    .await
}

pub async fn save_ai_key(slot: &'static str, key: String) -> CommandResult<()> {
    blocking(move || write(&ai_account(slot), &key)).await
}

/// Deletes the key at `slot` (and the old shared one, should it be what was
/// read there); nothing stored is not an error.
pub async fn forget_ai_key(slot: &'static str) -> CommandResult<()> {
    blocking(move || {
        delete(&ai_account(slot))?;
        if inherits_old_key(slot) {
            delete(AI_ACCOUNT)?;
        }
        Ok(())
    })
    .await
}

/// The person's proxy address, if they gave one.
pub async fn load_proxy() -> CommandResult<Option<String>> {
    blocking(|| Ok(read(PROXY_ACCOUNT)?.filter(|value| !value.trim().is_empty()))).await
}

pub async fn save_proxy(value: String) -> CommandResult<()> {
    blocking(move || write(PROXY_ACCOUNT, &value)).await
}

/// Deletes the proxy address; nothing stored is not an error.
pub async fn forget_proxy() -> CommandResult<()> {
    blocking(|| delete(PROXY_ACCOUNT)).await
}

/// The Last.fm entry (keys and session, as JSON), if there is one.
pub async fn load_lastfm() -> CommandResult<Option<String>> {
    blocking(|| Ok(read(LASTFM_ACCOUNT)?.filter(|value| !value.trim().is_empty()))).await
}

pub async fn save_lastfm(value: String) -> CommandResult<()> {
    blocking(move || write(LASTFM_ACCOUNT, &value)).await
}

/// Deletes the Last.fm entry; nothing stored is not an error.
pub async fn forget_lastfm() -> CommandResult<()> {
    blocking(|| delete(LASTFM_ACCOUNT)).await
}

/// The Google Drive entry (client and refresh token, as JSON), if there is one.
pub async fn load_google_drive() -> CommandResult<Option<String>> {
    blocking(|| Ok(read(GOOGLE_DRIVE_ACCOUNT)?.filter(|value| !value.trim().is_empty()))).await
}

pub async fn save_google_drive(value: String) -> CommandResult<()> {
    blocking(move || write(GOOGLE_DRIVE_ACCOUNT, &value)).await
}

/// Deletes the Google Drive entry; nothing stored is not an error.
pub async fn forget_google_drive() -> CommandResult<()> {
    blocking(|| delete(GOOGLE_DRIVE_ACCOUNT)).await
}

#[cfg(desktop)]
fn read(account: &str) -> CommandResult<Option<String>> {
    match entry(account)?.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(refused(&error)),
    }
}

#[cfg(desktop)]
fn write(account: &str, value: &str) -> CommandResult<()> {
    entry(account)?
        .set_password(value)
        .map_err(|error| refused(&error))
}

#[cfg(desktop)]
fn delete(account: &str) -> CommandResult<()> {
    match entry(account)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(refused(&error)),
    }
}

#[cfg(desktop)]
fn entry(account: &str) -> CommandResult<keyring::Entry> {
    keyring::Entry::new(SERVICE, account).map_err(|error| refused(&error))
}

#[cfg(mobile)]
fn read(account: &str) -> CommandResult<Option<String>> {
    tauri_plugin_cloudify_mobile::secret_get(account).map_err(|error| refused(&error))
}

#[cfg(mobile)]
fn write(account: &str, value: &str) -> CommandResult<()> {
    tauri_plugin_cloudify_mobile::secret_set(account, value).map_err(|error| refused(&error))
}

#[cfg(mobile)]
fn delete(account: &str) -> CommandResult<()> {
    tauri_plugin_cloudify_mobile::secret_delete(account).map_err(|error| refused(&error))
}

/// Keychain errors describe the platform's refusal, never the secret.
fn refused(error: &impl std::fmt::Display) -> CommandError {
    CommandError::Keychain(error.to_string())
}

async fn blocking<T, F>(work: F) -> CommandResult<T>
where
    T: Send + 'static,
    F: FnOnce() -> CommandResult<T> + Send + 'static,
{
    tokio::task::spawn_blocking(work)
        .await
        .map_err(|_| CommandError::Keychain("the keychain task stopped".into()))?
}
