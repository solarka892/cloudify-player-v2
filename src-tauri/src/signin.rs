//! Sign-in through SoundCloud's own page, in a window of its own.
//!
//! There is no OAuth flow for third parties: after the person signs in on
//! soundcloud.com, the site sets an `oauth_token` cookie, and that value is the
//! session. The window is a plain browser for soundcloud.com — it has no access
//! to the app's commands (no capability names it) — and its cookie store is
//! read from Rust, because the cookie is HttpOnly. Its cookies are kept (the
//! webviews' own store), so the account is remembered, as in a browser; which
//! `oauth_token` the app was handed last is kept only as a hash
//! (`signin-handed` in the app's data folder), so a dead one is never handed
//! back: it is dropped and the page asks for the account again. That kept
//! session also lets a key that fell out be renewed out of sight ([`renew`]).

#[cfg(desktop)]
use std::time::{Duration, Instant};

use soundcloud::{Client, ErrorKind, Me, Token};
use tauri::AppHandle;
#[cfg(desktop)]
use tauri::webview::{Cookie, NewWindowResponse};
#[cfg(desktop)]
use tauri::{Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use crate::error::{CommandError, CommandResult};
use crate::keychain;

pub const LABEL: &str = "signin";
/// The window a page opens from sign-in («Continue with Google»).
#[cfg(desktop)]
const POPUP: &str = "signin-popup";
/// soundcloud.com out of sight, while a key that fell out is renewed.
#[cfg(desktop)]
const SILENT: &str = "signin-silent";
#[cfg(desktop)]
const SILENT_PAGE: &str = "https://soundcloud.com/discover";
/// How long the hidden page gets to renew the session.
#[cfg(desktop)]
const SILENT_LIMIT: Duration = Duration::from_secs(12);
/// How long the page gets to renew a dead key by itself before it is dropped.
#[cfg(desktop)]
const STALE_WAIT: Duration = Duration::from_secs(4);
pub const SIGN_IN_PAGE: &str = "https://soundcloud.com/signin";
/// The cookie soundcloud.com keeps the session in.
pub const COOKIE: &str = "oauth_token";
/// Phones are sent to m.soundcloud.com, where the cookie is set host-only.
#[cfg(desktop)]
const HOSTS: [&str; 2] = ["https://soundcloud.com/", "https://m.soundcloud.com/"];
#[cfg(desktop)]
const POLL: Duration = Duration::from_millis(600);

/// A current Safari: Google and Apple sign-in refuse what looks like an embedded webview.
#[cfg(target_os = "macos")]
const USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) \
    AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";

/// Opens the sign-in window, titled `title` in the interface's language. Only
/// one at a time: a second request focuses it.
#[cfg(desktop)]
pub fn open(app: &AppHandle, title: &str) -> CommandResult<()> {
    if let Some(window) = app.get_webview_window(LABEL) {
        let _ = window.set_focus();
        return Err(CommandError::App("sign-in is already open".into()));
    }
    let page = Url::parse(SIGN_IN_PAGE).map_err(|error| CommandError::App(error.to_string()))?;
    let (width, height) = window_size(app);
    let builder = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::External(page))
        .title(title)
        .inner_size(width, height)
        .min_inner_size(420.0, 560.0)
        .center()
        .on_new_window(popup(app.clone(), title.to_owned()));
    #[cfg(target_os = "macos")]
    let builder = builder.user_agent(USER_AGENT);
    builder
        .build()
        .map(drop)
        .map_err(|error| CommandError::App(format!("the sign-in window did not open: {error}")))
}

/// «Continue with Google» opens a window of its own: shown as one more window,
/// sharing the page's storage, closed with the sign-in.
#[cfg(desktop)]
fn popup(
    app: AppHandle,
    title: String,
) -> impl Fn(Url, tauri::webview::NewWindowFeatures) -> NewWindowResponse<tauri::Wry> + Send + 'static
{
    move |url, features| {
        if let Some(old) = app.get_webview_window(POPUP) {
            let _ = old.destroy();
        }
        let builder = WebviewWindowBuilder::new(&app, POPUP, WebviewUrl::External(url))
            .window_features(features)
            .title(&title)
            .min_inner_size(420.0, 560.0);
        #[cfg(target_os = "macos")]
        let builder = builder.user_agent(USER_AGENT);
        match builder.build() {
            Ok(window) => NewWindowResponse::Create { window },
            Err(_) => NewWindowResponse::Deny,
        }
    }
}

/// Closes the sign-in window and any window it opened.
#[cfg(desktop)]
fn close_all(app: &AppHandle) {
    for label in [POPUP, LABEL] {
        if let Some(window) = app.get_webview_window(label) {
            let _ = window.close();
        }
    }
}

/// `signin-handed` in the app's data folder: the hash of the key handed last.
#[cfg(desktop)]
fn handed_path(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|folder| folder.join("signin-handed"))
}

#[cfg(desktop)]
fn hash(value: &str) -> String {
    use sha2::{Digest, Sha256};
    Sha256::digest(value.as_bytes())
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

#[cfg(desktop)]
fn mark_handed(app: &AppHandle, value: &str) {
    let Some(path) = handed_path(app) else { return };
    if let Some(folder) = path.parent() {
        let _ = std::fs::create_dir_all(folder);
    }
    let _ = std::fs::write(path, hash(value));
}

#[cfg(desktop)]
fn was_handed(app: &AppHandle, value: &str) -> bool {
    handed_path(app)
        .and_then(|path| std::fs::read_to_string(path).ok())
        .is_some_and(|last| last.trim() == hash(value))
}

/// The session cookie the window holds now, from whichever SoundCloud host set it.
#[cfg(desktop)]
fn find_cookie(window: &WebviewWindow) -> Option<Cookie<'static>> {
    HOSTS
        .iter()
        .filter_map(|host| Url::parse(host).ok())
        .find_map(|host| {
            let cookies = window.cookies_for_url(host).ok()?;
            let value = session_cookie(
                cookies
                    .iter()
                    .map(|cookie| (cookie.name(), cookie.value(), cookie.domain())),
            )?
            .to_owned();
            cookies.into_iter().find(|cookie| cookie.value() == value)
        })
}

/// SoundCloud's sign-in page is laid out for a desktop browser: narrower than
/// about a thousand points it gets cut off and scrolls sideways. So the window
/// is that wide, unless the screen is smaller.
#[cfg(desktop)]
fn window_size(app: &AppHandle) -> (f64, f64) {
    const WIDTH: f64 = 1000.0;
    const HEIGHT: f64 = 760.0;
    let screen = app
        .get_webview_window("main")
        .and_then(|main| main.current_monitor().ok().flatten())
        .or_else(|| app.primary_monitor().ok().flatten())
        .map(|monitor| monitor.size().to_logical::<f64>(monitor.scale_factor()));
    match screen {
        Some(screen) => (
            WIDTH.min(screen.width * 0.9),
            HEIGHT.min(screen.height * 0.85),
        ),
        None => (WIDTH, HEIGHT),
    }
}

/// Waits until the person has signed in (the session is checked with
/// SoundCloud, stored in the keychain and given to `client`) or has closed the
/// window (`None`).
///
/// Polls from an async command, never from the main thread: reading cookies
/// there deadlocks on Windows.
#[cfg(desktop)]
pub async fn wait(app: &AppHandle, client: &Client) -> CommandResult<Option<Me>> {
    let opened = Instant::now();
    // A cookie SoundCloud already refused (a stale session) is not tried twice.
    let mut refused: Option<String> = None;
    let mut dropped_stale = false;
    loop {
        tokio::time::sleep(POLL).await;
        let Some(window) = app.get_webview_window(LABEL) else {
            if let Some(popup) = app.get_webview_window(POPUP) {
                let _ = popup.close();
            }
            return Ok(None);
        };
        let Some(cookie) = find_cookie(&window) else {
            continue;
        };
        let value = cookie.value().to_owned();
        // The key the app already found dead: the page gets a moment to renew it by
        // itself, then it goes and the page asks for the account (remembered by Google
        // or SoundCloud itself).
        if was_handed(app, &value) {
            if !dropped_stale && opened.elapsed() > STALE_WAIT {
                dropped_stale = true;
                let _ = window.delete_cookie(cookie);
                if let Ok(page) = Url::parse(SIGN_IN_PAGE) {
                    let _ = window.navigate(page);
                }
            }
            continue;
        }
        if refused.as_deref() == Some(value.as_str()) {
            continue;
        }
        let Ok(token) = Token::new(&value) else {
            refused = Some(value);
            continue;
        };
        match try_cookie(client, token).await {
            Ok(Tried::SignedIn(me)) => {
                mark_handed(app, &value);
                close_all(app);
                return Ok(Some(*me));
            }
            Ok(Tried::Refused) => refused = Some(value),
            Err(error) => {
                close_all(app);
                return Err(error);
            }
        }
    }
}

/// After the key fell out, on a computer: soundcloud.com, in a hidden window with
/// the sign-in window's cookies, may hold a renewed session. Signed in with it if
/// so; `None` within a few seconds otherwise (then the person signs in).
#[cfg(desktop)]
pub async fn renew(app: &AppHandle, client: &Client) -> CommandResult<Option<Me>> {
    if app.get_webview_window(SILENT).is_some() || app.get_webview_window(LABEL).is_some() {
        return Ok(None);
    }
    let page = Url::parse(SILENT_PAGE).map_err(|error| CommandError::App(error.to_string()))?;
    let builder = WebviewWindowBuilder::new(app, SILENT, WebviewUrl::External(page))
        .title("SoundCloud")
        .inner_size(480.0, 680.0)
        .visible(false)
        .focused(false)
        .skip_taskbar(true);
    #[cfg(target_os = "macos")]
    let builder = builder.user_agent(USER_AGENT);
    let window = builder
        .build()
        .map_err(|error| CommandError::App(format!("the hidden window did not open: {error}")))?;
    let started = Instant::now();
    let found = loop {
        tokio::time::sleep(POLL).await;
        if let Some(cookie) = find_cookie(&window)
            && !was_handed(app, cookie.value())
        {
            break Some(cookie.value().to_owned());
        }
        if started.elapsed() > SILENT_LIMIT {
            break None;
        }
    };
    let _ = window.destroy();
    let Some(value) = found else { return Ok(None) };
    let Ok(token) = Token::new(&value) else {
        return Ok(None);
    };
    match try_cookie(client, token).await? {
        Tried::SignedIn(me) => {
            mark_handed(app, &value);
            Ok(Some(*me))
        }
        Tried::Refused => Ok(None),
    }
}

/// On a phone there is no second window: SoundCloud's page opens in an
/// activity of its own (the `cloudify-mobile` plugin) once `wait` starts.
#[cfg(mobile)]
pub fn open(_app: &AppHandle, _title: &str) -> CommandResult<()> {
    Ok(())
}

/// Shows SoundCloud's sign-in page and waits until the person has signed in
/// there (the session checked with SoundCloud and kept) or gone back
/// (`None`). A session SoundCloud refuses counts as going back: the person
/// simply tries again.
#[cfg(mobile)]
pub async fn wait(_app: &AppHandle, client: &Client) -> CommandResult<Option<Me>> {
    let found = tokio::task::spawn_blocking(tauri_plugin_cloudify_mobile::sign_in)
        .await
        .map_err(|_| CommandError::App("sign-in stopped".into()))?
        .map_err(|error| CommandError::App(error.to_string()))?;
    let Some(token) = found.and_then(|value| Token::new(&value).ok()) else {
        return Ok(None);
    };
    match try_cookie(client, token).await? {
        Tried::SignedIn(me) => Ok(Some(*me)),
        Tried::Refused => Ok(None),
    }
}

/// After the key fell out, on a phone: SoundCloud's own page, out of sight, may hold
/// a renewed session. Signed in with it if so; `None` otherwise (then the person signs in).
#[cfg(mobile)]
pub async fn renew(_app: &AppHandle, client: &Client) -> CommandResult<Option<Me>> {
    let found = tokio::task::spawn_blocking(tauri_plugin_cloudify_mobile::sign_in_silently)
        .await
        .map_err(|_| CommandError::App("sign-in stopped".into()))?
        .map_err(|error| CommandError::App(error.to_string()))?;
    let Some(token) = found.and_then(|value| Token::new(&value).ok()) else {
        return Ok(None);
    };
    match try_cookie(client, token).await? {
        Tried::SignedIn(me) => Ok(Some(*me)),
        Tried::Refused => Ok(None),
    }
}

/// What SoundCloud said about a session cookie found during sign-in.
pub enum Tried {
    /// Accepted and stored in the keychain: the client is signed in with it.
    SignedIn(Box<Me>),
    /// Refused (a stale or revoked session); the client is left signed out.
    Refused,
}

/// Checks a session cookie with SoundCloud (`/me`) and stores it in the
/// keychain once accepted. Any other trouble (no network, a keychain that
/// refuses) leaves the client signed out and comes back as the error.
pub async fn try_cookie(client: &Client, token: Token) -> CommandResult<Tried> {
    client.set_token(token.clone());
    match client.me().await {
        Ok(me) => {
            if let Err(error) = keychain::save(&token).await {
                // Signed in for this run only would surprise on the next start: say so now.
                client.clear_token();
                return Err(error);
            }
            Ok(Tried::SignedIn(Box::new(me)))
        }
        Err(error) if error.kind() == ErrorKind::Unauthorized => {
            client.clear_token();
            Ok(Tried::Refused)
        }
        Err(error) => {
            client.clear_token();
            Err(error.into())
        }
    }
}

/// The `oauth_token` among `(name, value, domain)` cookies, if one is set for
/// soundcloud.com or a subdomain of it. The cookies come from
/// `cookies_for_url` for a SoundCloud page, so one without a domain is a
/// host-only cookie of that page.
#[cfg(desktop)]
fn session_cookie<'a>(
    cookies: impl IntoIterator<Item = (&'a str, &'a str, Option<&'a str>)>,
) -> Option<&'a str> {
    cookies
        .into_iter()
        .find(|(name, value, domain)| {
            *name == COOKIE && !value.trim().is_empty() && domain.is_none_or(is_soundcloud)
        })
        .map(|(_, value, _)| value)
}

/// soundcloud.com itself or a subdomain of it, never a lookalike.
pub fn is_soundcloud(domain: &str) -> bool {
    let domain = domain.trim_start_matches('.').to_ascii_lowercase();
    domain == "soundcloud.com" || domain.ends_with(".soundcloud.com")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_session_on_soundclouds_own_domains() {
        for domain in [
            Some(".soundcloud.com"),
            Some("soundcloud.com"),
            Some("m.soundcloud.com"),
            None,
        ] {
            let cookies = [
                ("sc_anonymous_id", "x", domain),
                ("oauth_token", "2-1-2-abc", domain),
            ];
            assert_eq!(session_cookie(cookies), Some("2-1-2-abc"), "{domain:?}");
        }
    }

    #[test]
    fn ignores_lookalike_domains_and_empty_values() {
        for domain in [
            "evilsoundcloud.com",
            "soundcloud.com.evil.net",
            "soundcloud.co",
        ] {
            assert_eq!(
                session_cookie([("oauth_token", "2-1-2-abc", Some(domain))]),
                None,
                "{domain}"
            );
        }
        assert_eq!(
            session_cookie([("oauth_token", " ", Some(".soundcloud.com"))]),
            None
        );
        assert_eq!(
            session_cookie([("other", "2-1-2-abc", Some(".soundcloud.com"))]),
            None
        );
    }
}
