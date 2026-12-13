//! Signing in and out. Twins: `src/api/session.ts`.

use std::path::PathBuf;

use serde::Serialize;
use soundcloud::{ErrorKind, Me, Token};
use tauri::{AppHandle, Manager, State};

use crate::browser_signin::{self, BrowserId, Os, Places, SignInWays};
use crate::error::{CommandError, CommandResult};
use crate::keychain;
use crate::me_file;
use crate::signin;
use crate::state::AppState;

/// Who is signed in. Mirrored by `SessionState` in `src/api/types.ts`.
#[derive(Debug, Serialize)]
#[serde(tag = "state", rename_all = "kebab-case")]
pub enum SessionState {
    SignedOut,
    /// SoundCloud stopped accepting the stored token; it has been forgotten.
    Expired,
    SignedIn {
        me: Box<Me>,
    },
    /// Signed in, but SoundCloud cannot be asked now (no network, most
    /// often): the app opens as the person who was signed in last, and says
    /// why the rest is missing. Never sent without such a person.
    Offline {
        me: Box<Me>,
        error: soundcloud::Error,
    },
}

/// Checks the stored session with SoundCloud. A refused token is forgotten
/// and reported as expired. Anything else (no network, a rate limit) keeps
/// the token — being offline is not being signed out: the app opens as the
/// person signed in last, or, the very first time, says it cannot ask.
#[tauri::command]
pub async fn session(app: AppHandle, state: State<'_, AppState>) -> CommandResult<SessionState> {
    let client = state.client().await;
    if !client.is_signed_in() {
        return Ok(SessionState::SignedOut);
    }
    match client.me().await {
        Ok(me) => {
            me_file::remember(&app, &me);
            Ok(SessionState::SignedIn { me: Box::new(me) })
        }
        Err(error) if error.kind() == ErrorKind::Unauthorized => {
            client.clear_token();
            me_file::forget(&app);
            keychain::forget().await?;
            Ok(SessionState::Expired)
        }
        Err(error) => match me_file::recall(&app) {
            Some(me) => Ok(SessionState::Offline {
                me: Box::new(me),
                error,
            }),
            None => Err(error.into()),
        },
    }
}

/// Opens SoundCloud's sign-in page in its own window, titled `title` (the
/// interface's words come from the frontend, in its language), and waits for
/// the session; `None` when the window was closed first.
#[tauri::command]
pub async fn sign_in_with_window(
    title: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> CommandResult<Option<Me>> {
    let client = state.client().await;
    signin::open(&app, &title)?;
    let me = signin::wait(&app, client).await?;
    if let Some(me) = &me {
        me_file::remember(&app, me);
    }
    Ok(me)
}

/// The key fell out: SoundCloud's own page (which remembers the account) is asked, out
/// of sight, for a renewed session. `None` when it has none, and always on Android (for
/// now: docs/android-todo.md).
#[tauri::command]
pub async fn sign_in_silently(
    app: AppHandle,
    state: State<'_, AppState>,
) -> CommandResult<Option<Me>> {
    #[cfg(any(desktop, target_os = "ios"))]
    {
        let client = state.client().await;
        let me = signin::renew(&app, client).await?;
        if let Some(me) = &me {
            me_file::remember(&app, me);
        }
        Ok(me)
    }
    #[cfg(target_os = "android")]
    {
        let _ = (app, state);
        Ok(None)
    }
}

/// The fallback: a token copied from soundcloud.com by hand. Stored only once
/// SoundCloud has accepted it.
#[tauri::command]
pub async fn sign_in_with_token(
    token: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> CommandResult<Me> {
    let token = Token::new(&token)?;
    let client = state.client().await;
    client.set_token(token.clone());
    let me = match client.me().await {
        Ok(me) => me,
        Err(error) => {
            client.clear_token();
            return Err(error.into());
        }
    };
    if let Err(error) = keychain::save(&token).await {
        client.clear_token();
        return Err(error);
    }
    me_file::remember(&app, &me);
    Ok(me)
}

/// Which ways in can work on this computer — the browsers here and what each
/// can do, and how the sign-in window is likely to fare — before trying any.
/// Reads no cookie.
#[tauri::command]
pub async fn sign_in_ways(app: AppHandle) -> CommandResult<SignInWays> {
    let places = places(&app)?;
    tokio::task::spawn_blocking(move || browser_signin::ways(&places))
        .await
        .map_err(|_| CommandError::App("looking for browsers stopped".into()))
}

/// Signs in with the session of `browser`: at once when it is already signed
/// in to soundcloud.com, else after opening the sign-in page in it and
/// waiting. `None` when the wait was called off or ran out (ten minutes).
#[tauri::command]
pub async fn sign_in_with_browser(
    browser: BrowserId,
    app: AppHandle,
    state: State<'_, AppState>,
) -> CommandResult<Option<Me>> {
    let places = places(&app)?;
    let client = state.client().await;
    let me = browser_signin::sign_in(client, places, browser).await?;
    if let Some(me) = &me {
        me_file::remember(&app, me);
    }
    Ok(me)
}

/// Calls off a sign-in through the browser that is waiting.
#[tauri::command]
pub fn stop_browser_sign_in() {
    browser_signin::stop();
}

/// Opens the place in System Settings where Cloudify can be given Full Disk
/// Access, which Safari's cookies need (macOS only).
#[tauri::command]
pub async fn open_disk_access_settings() -> CommandResult<()> {
    tokio::task::spawn_blocking(browser_signin::open_disk_access_settings)
        .await
        .map_err(|_| CommandError::App("opening System Settings stopped".into()))?
        .map_err(|error| CommandError::App(format!("System Settings did not open: {error}")))
}

/// This computer's folders, where browsers keep their files.
fn places(app: &AppHandle) -> CommandResult<Places> {
    let path = app.path();
    let home = path
        .home_dir()
        .map_err(|error| CommandError::App(format!("no home folder: {error}")))?;
    let os = Os::current();
    let programs = match os {
        Os::Mac => vec![PathBuf::from("/Applications"), home.join("Applications")],
        Os::Windows => ["ProgramFiles", "ProgramFiles(x86)", "ProgramW6432"]
            .into_iter()
            .filter_map(std::env::var_os)
            .map(PathBuf::from)
            .collect(),
        Os::Linux => Vec::new(),
    };
    Ok(Places {
        os,
        roaming: path.data_dir().unwrap_or_else(|_| home.clone()),
        local: path.local_data_dir().unwrap_or_else(|_| home.clone()),
        home,
        programs,
    })
}

/// Signs out here. SoundCloud has no route to revoke the token, so the
/// website stays signed in wherever else it is.
#[tauri::command]
pub async fn sign_out(app: AppHandle, state: State<'_, AppState>) -> CommandResult<()> {
    state.client().await.clear_token();
    me_file::forget(&app);
    keychain::forget().await
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn states_are_tagged_for_the_frontend() {
        assert_eq!(
            serde_json::to_value(SessionState::SignedOut).unwrap(),
            json!({ "state": "signed-out" })
        );
        assert_eq!(
            serde_json::to_value(SessionState::Expired).unwrap(),
            json!({ "state": "expired" })
        );
        let me: Me = serde_json::from_value(json!({
            "user": {
                "id": 1, "urn": "soundcloud:users:1", "username": "solarka", "fullName": null,
                "permalinkUrl": null, "avatarUrl": null, "bannerUrl": null, "description": null,
                "city": null, "countryCode": null, "followersCount": null, "followingsCount": null,
                "trackCount": null, "playlistCount": 24, "likesCount": 1312, "verified": false
            },
            "plan": "free"
        }))
        .unwrap();
        let signed_in = serde_json::to_value(SessionState::SignedIn { me: Box::new(me) }).unwrap();
        assert_eq!(signed_in["state"], "signed-in");
        assert_eq!(signed_in["me"]["user"]["likesCount"], 1312);
        assert_eq!(signed_in["me"]["plan"], "free");
    }
}
