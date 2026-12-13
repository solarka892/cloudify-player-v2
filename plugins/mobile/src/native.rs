use std::sync::OnceLock;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::Wry;
use tauri::ipc::{Channel, InvokeResponseBody};
use tauri::plugin::{PluginApi, PluginHandle};

use crate::{Error, MediaAction, MediaState};

#[cfg(target_os = "android")]
const PLUGIN: &str = "io.github.solarka892.cloudify.mobile";

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_cloudify_mobile);

static HANDLE: OnceLock<PluginHandle<Wry>> = OnceLock::new();

#[cfg(target_os = "android")]
pub(crate) fn register(api: PluginApi<Wry, ()>) -> Result<(), Box<dyn std::error::Error>> {
    start_certificate_checks()?;
    let handle = api.register_android_plugin(PLUGIN, "MobilePlugin")?;
    let _ = HANDLE.set(handle);
    Ok(())
}

#[cfg(target_os = "ios")]
pub(crate) fn register(api: PluginApi<Wry, ()>) -> Result<(), Box<dyn std::error::Error>> {
    let handle = api.register_ios_plugin(init_plugin_cloudify_mobile)?;
    let _ = HANDLE.set(handle);
    Ok(())
}

/// Runs a native command (Kotlin or Swift) and waits for its answer: call it off the async
/// runtime (`spawn_blocking`) — sign-in waits as long as the person takes.
fn run<T: for<'de> Deserialize<'de>>(command: &str, payload: impl Serialize) -> Result<T, Error> {
    HANDLE
        .get()
        .ok_or(Error::NotReady)?
        .run_mobile_plugin::<T>(command, payload)
        .map_err(|error| Error::Refused(error.to_string()))
}

#[derive(Serialize)]
struct Name<'a> {
    name: &'a str,
}

#[derive(Serialize)]
struct Secret<'a> {
    name: &'a str,
    value: &'a str,
}

#[derive(Deserialize)]
struct Found {
    #[serde(default)]
    value: Option<String>,
}

/// A secret, if one is kept under `name`. One that no longer opens (the
/// keystore was reset) counts as none.
pub fn secret_get(name: &str) -> Result<Option<String>, Error> {
    run::<Found>("secretGet", Name { name }).map(|found| found.value)
}

pub fn secret_set(name: &str, value: &str) -> Result<(), Error> {
    run::<Value>("secretSet", Secret { name, value }).map(drop)
}

/// Forgets a secret; nothing kept is not an error.
pub fn secret_delete(name: &str) -> Result<(), Error> {
    run::<Value>("secretDelete", Name { name }).map(drop)
}

#[derive(Deserialize)]
struct SignedIn {
    #[serde(default)]
    token: Option<String>,
}

/// Opens SoundCloud's sign-in page and waits until the person has signed in
/// (the `oauth_token` cookie's value) or gone back (`None`).
pub fn sign_in() -> Result<Option<String>, Error> {
    run::<SignedIn>("signIn", ()).map(|signed| signed.token)
}

/// soundcloud.com out of sight, in case its own page renews a session the app's key fell
/// out of: a fresh `oauth_token`, or `None` after a few seconds. iPhone only.
#[cfg(target_os = "ios")]
pub fn sign_in_silently() -> Result<Option<String>, Error> {
    run::<SignedIn>("signInSilently", ()).map(|signed| signed.token)
}

/// Shows (or updates) the playing track on the lock screen and keeps the app alive.
pub fn media_update(state: &MediaState) -> Result<(), Error> {
    run::<Value>("mediaUpdate", state).map(drop)
}

/// Nothing to play any more: the notification goes, and the app may sleep.
pub fn media_stop() -> Result<(), Error> {
    run::<Value>("mediaStop", ()).map(drop)
}

#[derive(Serialize)]
struct Handler {
    handler: Channel,
}

/// Hands every press to `callback`.
pub fn on_media_action(
    callback: impl Fn(MediaAction) + Send + Sync + 'static,
) -> Result<(), Error> {
    let channel = Channel::new(move |body| {
        if let InvokeResponseBody::Json(text) = body
            && let Ok(action) = serde_json::from_str::<MediaAction>(&text)
        {
            callback(action);
        }
        Ok(())
    });
    run::<Value>("setEventHandler", Handler { handler: channel }).map(drop)
}

/// One write for the hidden soundcloud.com page; mirrors `RelayArgs` in Kotlin.
#[derive(Serialize)]
pub struct RelayWrite<'a> {
    pub method: &'a str,
    pub url: &'a str,
    /// The `Authorization` value. Never log it.
    pub authorization: &'a str,
    pub body: &'a str,
}

/// What the page answered.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RelayAnswer {
    pub status: Option<u16>,
    #[serde(default)]
    pub datadome: bool,
    #[serde(default)]
    pub body: String,
    /// Why it could not be sent at all.
    pub not_sent: Option<String>,
}

/// Sends a write from the hidden soundcloud.com page and waits for SoundCloud's
/// answer (or for DataDome's check to be passed). Call it off the async runtime.
pub fn relay_send(write: &RelayWrite<'_>) -> Result<RelayAnswer, Error> {
    run::<RelayAnswer>("relaySend", write)
}

#[cfg(target_os = "ios")]
#[derive(Serialize)]
struct Kind<'a> {
    kind: &'a str,
}

/// A light tap of the iPhone's Taptic Engine (`tap`, `tick` or `thud`). iOS only:
/// Android buzzes from the page.
#[cfg(target_os = "ios")]
pub fn haptic(kind: &str) -> Result<(), Error> {
    run::<Value>("haptic", Kind { kind }).map(drop)
}

/// Steps aside to the home screen (the system's «back» with nothing left to
/// go back to). The app keeps running, and so does the music.
pub fn leave() -> Result<(), Error> {
    run::<Value>("leave", ()).map(drop)
}

#[derive(Serialize)]
struct Link<'a> {
    url: &'a str,
}

/// Opens a page: SoundCloud's own app for its links if installed, else the browser.
pub fn open_url(url: &str) -> Result<(), Error> {
    run::<Value>("openUrl", Link { url }).map(drop)
}

/// The system's share sheet with `url`.
pub fn share(url: &str) -> Result<(), Error> {
    run::<Value>("share", Link { url }).map(drop)
}

#[derive(Serialize)]
struct Pick<'a> {
    kind: &'a str,
    multiple: bool,
}

#[derive(Deserialize)]
struct Picked {
    #[serde(default)]
    paths: Vec<String>,
}

/// The system's file picker (`audio` or `picture`); the chosen files come back
/// as paths of copies in the app's cache. Nothing chosen is an empty list.
pub fn pick_files(kind: &str, multiple: bool) -> Result<Vec<String>, Error> {
    run::<Picked>("pickFiles", Pick { kind, multiple }).map(|picked| picked.paths)
}

#[derive(Serialize)]
struct Save<'a> {
    path: &'a str,
    name: &'a str,
    mime: &'a str,
}

#[derive(Deserialize)]
struct Saved {
    name: String,
}

/// Puts the finished file at `path` into the phone's Downloads as `name`;
/// returns the name it got there. The file at `path` stays for the caller to remove.
pub fn save_to_downloads(path: &str, name: &str, mime: &str) -> Result<String, Error> {
    run::<Saved>("saveToDownloads", Save { path, name, mime }).map(|saved| saved.name)
}

#[derive(Serialize)]
struct DriveAsk {
    interactive: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DriveAnswer {
    #[serde(default)]
    token: Option<String>,
    #[serde(default)]
    needs_consent: bool,
}

/// What Google said about Drive access.
pub enum DriveAccess {
    /// A fresh access token. Never log it.
    Token(String),
    /// The person has not said yes yet (only when not interactive).
    NeedsConsent,
    /// The person said no on the consent screen.
    Refused,
}

/// An access token for the person's Google Drive; with `interactive`, Google's
/// consent screen is shown when needed. Call it off the async runtime.
pub fn drive_token(interactive: bool) -> Result<DriveAccess, Error> {
    let answer = run::<DriveAnswer>("driveToken", DriveAsk { interactive })?;
    Ok(match answer.token {
        Some(token) => DriveAccess::Token(token),
        None if answer.needs_consent => DriveAccess::NeedsConsent,
        None => DriveAccess::Refused,
    })
}

#[derive(Serialize)]
struct TokenArg<'a> {
    token: &'a str,
}

/// Lets go of a token Drive refused, so the next one is fresh.
pub fn drive_forget(token: &str) -> Result<(), Error> {
    run::<Value>("driveForget", TokenArg { token }).map(drop)
}

#[derive(Deserialize)]
struct DeviceName {
    name: String,
}

/// The phone's name («Pixel 8»).
pub fn device_name() -> Result<String, Error> {
    run::<DeviceName>("deviceName", ()).map(|device| device.name)
}

#[cfg(target_os = "android")]
/// Every HTTPS connection the app's Rust makes (reqwest with rustls) is
/// checked against Android's own certificate store, through
/// rustls-platform-verifier's Kotlin half; it needs the app's JVM and context
/// once, before the first request. Without this the first request panics.
fn start_certificate_checks() -> Result<(), Box<dyn std::error::Error>> {
    let android = ndk_context::android_context();
    // SAFETY: ndk-context holds the process's JavaVM and the app's Context, set by
    // Tauri's activity before any plugin is set up; both outlive the app.
    let vm = unsafe { jni::JavaVM::from_raw(android.vm().cast()) };
    vm.attach_current_thread(|env| -> Result<(), jni::errors::Error> {
        // SAFETY: the pointer is a live global reference to the Context (see above).
        let context = unsafe { jni::objects::JObject::from_raw(env, android.context().cast()) };
        rustls_platform_verifier::android::init_with_env(env, context)
    })?;
    Ok(())
}
