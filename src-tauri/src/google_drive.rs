//! Google Drive on a computer without Google's own app: the person's yes to
//! Google, and fresh access tokens for the Drive API (`crates/drive`).
//!
//! The app has no OAuth client of its own in the code: the person makes one
//! («Desktop app») in their Google Cloud project and pastes its ID and secret
//! in «Синхронизация», as with Last.fm's keys. The yes is asked in the
//! person's own browser (OAuth for installed apps: a one-off loopback address
//! on 127.0.0.1 and PKCE). The client and the refresh token Google hands back
//! live together in the OS keychain, never in a file; access tokens stay in
//! memory for their hour. Tokens go only to Google's own addresses.
//!
//! A phone has Google Play services for this (`sync.rs`'s `mirror_sync`):
//! there only the commands' answers («no client») are used.

#![cfg_attr(target_os = "android", allow(dead_code))]

use std::time::{Duration, Instant};

use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;
use tokio::sync::Mutex;

use crate::error::{CommandError, CommandResult};
use crate::keychain;

const AUTH: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN: &str = "https://oauth2.googleapis.com/token";
const REVOKE: &str = "https://oauth2.googleapis.com/revoke";
/// The whole Drive, as on the phone: the shared folder is made by Google Drive for desktop, not by Cloudify.
const SCOPE: &str = "https://www.googleapis.com/auth/drive";
/// How long the browser has for the person's yes.
const WAIT: Duration = Duration::from_secs(5 * 60);
/// An access token is renewed this long before Google would refuse it.
const MARGIN: Duration = Duration::from_secs(60);

/// What the keychain keeps.
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Stored {
    client_id: String,
    client_secret: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    refresh_token: Option<String>,
}

/// What the window may know: whether there is a client, and a yes.
#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DriveAccount {
    pub has_client: bool,
    pub signed_in: bool,
}

#[derive(Default)]
pub struct GoogleDriveState {
    access: Mutex<Option<(String, Instant)>>,
    /// One sign-in at a time.
    signing_in: Mutex<()>,
}

#[derive(Deserialize)]
struct TokenAnswer {
    access_token: String,
    #[serde(default)]
    expires_in: Option<u64>,
    #[serde(default)]
    refresh_token: Option<String>,
}

#[derive(Deserialize)]
struct TokenRefusal {
    error: String,
}

async fn stored() -> CommandResult<Option<Stored>> {
    Ok(keychain::load_google_drive()
        .await?
        .and_then(|json| serde_json::from_str(&json).ok()))
}

async fn store(value: &Stored) -> CommandResult<()> {
    let json = serde_json::to_string(value)
        .map_err(|error| CommandError::App(format!("the Google entry: {error}")))?;
    keychain::save_google_drive(json).await
}

fn random(bytes: usize) -> CommandResult<String> {
    let mut buffer = vec![0u8; bytes];
    getrandom::fill(&mut buffer)
        .map_err(|error| CommandError::App(format!("no randomness: {error}")))?;
    Ok(URL_SAFE_NO_PAD.encode(buffer))
}

fn client() -> CommandResult<reqwest::Client> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|error| CommandError::App(format!("Google: {error}")))
}

fn form(pairs: &[(&str, &str)]) -> String {
    let mut body = url::form_urlencoded::Serializer::new(String::new());
    for (key, value) in pairs {
        body.append_pair(key, value);
    }
    body.finish()
}

/// Posts a form to Google's token address. `Ok(None)`: Google refused the grant itself.
async fn token_request(pairs: &[(&str, &str)]) -> CommandResult<Option<TokenAnswer>> {
    let response = client()?
        .post(TOKEN)
        .header("content-type", "application/x-www-form-urlencoded")
        .body(form(pairs))
        .send()
        .await
        .map_err(|error| {
            CommandError::App(format!("Google did not answer: {}", error.without_url()))
        })?;
    let status = response.status();
    let text = response
        .text()
        .await
        .map_err(|error| CommandError::App(format!("Google: {}", error.without_url())))?;
    if status.is_success() {
        return serde_json::from_str(&text)
            .map(Some)
            .map_err(|_| CommandError::App("Google answered something unexpected".into()));
    }
    match serde_json::from_str::<TokenRefusal>(&text) {
        // The yes was taken back, or the client changed: ask for it again.
        Ok(refusal) if refusal.error == "invalid_grant" => Ok(None),
        Ok(refusal) => Err(CommandError::App(format!(
            "Google refused: {}",
            refusal.error
        ))),
        Err(_) => Err(CommandError::App(format!("Google refused ({status})"))),
    }
}

impl GoogleDriveState {
    pub async fn account(&self) -> CommandResult<DriveAccount> {
        let stored = stored().await?;
        Ok(DriveAccount {
            has_client: stored.is_some(),
            signed_in: stored.is_some_and(|one| one.refresh_token.is_some()),
        })
    }

    /// Keeps the person's own OAuth client; an earlier yes, for another client, is dropped.
    pub async fn set_client(&self, id: String, secret: String) -> CommandResult<()> {
        let (id, secret) = (id.trim().to_owned(), secret.trim().to_owned());
        if !id.ends_with(".apps.googleusercontent.com") || secret.is_empty() {
            return Err(CommandError::App(
                "that does not look like a Google OAuth client".into(),
            ));
        }
        *self.access.lock().await = None;
        store(&Stored {
            client_id: id,
            client_secret: secret,
            refresh_token: None,
        })
        .await
    }

    /// Forgets the client and the yes (taken back at Google too, if it answers).
    pub async fn forget(&self) -> CommandResult<()> {
        *self.access.lock().await = None;
        if let Some(Stored {
            refresh_token: Some(token),
            ..
        }) = stored().await?
            && let Ok(client) = client()
        {
            let _ = client
                .post(REVOKE)
                .header("content-type", "application/x-www-form-urlencoded")
                .body(form(&[("token", &token)]))
                .send()
                .await;
        }
        keychain::forget_google_drive().await
    }

    /// The person says yes in their browser; the refresh token goes to the keychain.
    pub async fn sign_in(&self) -> CommandResult<()> {
        let Ok(_one) = self.signing_in.try_lock() else {
            return Err(CommandError::App("Google sign-in is already open".into()));
        };
        let Some(mut entry) = stored().await? else {
            return Err(CommandError::App("no Google OAuth client yet".into()));
        };
        let listener = TcpListener::bind(("127.0.0.1", 0))
            .await
            .map_err(|error| CommandError::App(format!("no local address for Google: {error}")))?;
        let port = listener
            .local_addr()
            .map_err(|error| CommandError::App(format!("no local address for Google: {error}")))?
            .port();
        let redirect = format!("http://127.0.0.1:{port}");
        let verifier = random(48)?;
        let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
        let state = random(16)?;
        let mut address = url::Url::parse(AUTH).expect("Google's address parses");
        address
            .query_pairs_mut()
            .append_pair("client_id", &entry.client_id)
            .append_pair("redirect_uri", &redirect)
            .append_pair("response_type", "code")
            .append_pair("scope", SCOPE)
            .append_pair("code_challenge", &challenge)
            .append_pair("code_challenge_method", "S256")
            .append_pair("state", &state)
            .append_pair("access_type", "offline")
            // Without it, a second yes would bring no refresh token.
            .append_pair("prompt", "consent");
        crate::commands::links::launch(address.as_str())?;

        let code = tokio::time::timeout(WAIT, answer(&listener, &state))
            .await
            .map_err(|_| CommandError::App("Google sign-in took too long".into()))??;
        let Some(answer) = token_request(&[
            ("code", &code),
            ("client_id", &entry.client_id),
            ("client_secret", &entry.client_secret),
            ("redirect_uri", &redirect),
            ("grant_type", "authorization_code"),
            ("code_verifier", &verifier),
        ])
        .await?
        else {
            return Err(CommandError::App("Google did not take the sign-in".into()));
        };
        let Some(refresh) = answer.refresh_token else {
            return Err(CommandError::App("Google gave no lasting access".into()));
        };
        entry.refresh_token = Some(refresh);
        store(&entry).await?;
        self.keep(answer.access_token, answer.expires_in).await;
        Ok(())
    }

    async fn keep(&self, token: String, expires_in: Option<u64>) {
        let lasts = Duration::from_secs(expires_in.unwrap_or(3600)).saturating_sub(MARGIN);
        *self.access.lock().await = Some((token, Instant::now() + lasts));
    }

    /// A fresh access token; `None` when there is no yes (or Google took it back).
    pub async fn token(&self) -> CommandResult<Option<String>> {
        if let Some((token, until)) = self.access.lock().await.as_ref()
            && Instant::now() < *until
        {
            return Ok(Some(token.clone()));
        }
        let Some(entry) = stored().await? else {
            return Ok(None);
        };
        let Some(refresh) = entry.refresh_token.clone() else {
            return Ok(None);
        };
        let answer = token_request(&[
            ("refresh_token", &refresh),
            ("client_id", &entry.client_id),
            ("client_secret", &entry.client_secret),
            ("grant_type", "refresh_token"),
        ])
        .await?;
        let Some(answer) = answer else {
            // The yes is gone: keep the client, drop the dead token.
            store(&Stored {
                refresh_token: None,
                ..entry
            })
            .await?;
            return Ok(None);
        };
        let token = answer.access_token.clone();
        self.keep(answer.access_token, answer.expires_in).await;
        Ok(Some(token))
    }

    /// A token Drive refused: the next one is asked of Google afresh.
    pub async fn forget_access(&self, token: &str) {
        let mut access = self.access.lock().await;
        if access.as_ref().is_some_and(|(kept, _)| kept == token) {
            *access = None;
        }
    }
}

/// Waits for the browser to come back with Google's answer; returns the code.
async fn answer(listener: &TcpListener, state: &str) -> CommandResult<String> {
    loop {
        let (mut stream, _) = listener.accept().await.map_err(|error| {
            CommandError::App(format!("Google's answer did not arrive: {error}"))
        })?;
        let mut buffer = vec![0u8; 8192];
        let read = stream.read(&mut buffer).await.unwrap_or(0);
        let request = String::from_utf8_lossy(&buffer[..read]);
        let Some(path) = request
            .lines()
            .next()
            .and_then(|line| line.strip_prefix("GET "))
            .and_then(|rest| rest.split(' ').next())
        else {
            continue;
        };
        let Ok(url) = url::Url::parse(&format!("http://127.0.0.1{path}")) else {
            continue;
        };
        let get = |name: &str| {
            url.query_pairs()
                .find(|(key, _)| key == name)
                .map(|(_, value)| value.into_owned())
        };
        // A favicon or anything else that is not the answer.
        if get("state").is_none() && get("code").is_none() && get("error").is_none() {
            let _ = stream
                .write_all(
                    b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
                )
                .await;
            continue;
        }
        let outcome = if get("state").as_deref() != Some(state) {
            Err(CommandError::App(
                "Google's answer was not for this sign-in".into(),
            ))
        } else if let Some(code) = get("code") {
            Ok(code)
        } else {
            Err(CommandError::App(format!(
                "Google: {}",
                get("error").unwrap_or_else(|| "no answer".into())
            )))
        };
        let page = page(outcome.is_ok());
        let _ = stream
            .write_all(
                format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{page}",
                    page.len()
                )
                .as_bytes(),
            )
            .await;
        return outcome;
    }
}

/// The page the browser shows after the answer: a word in two languages, no scripts.
fn page(done: bool) -> String {
    let (title, ru, en) = if done {
        (
            "Cloudify",
            "Готово — вернись в Cloudify. Эту вкладку можно закрыть.",
            "Done — go back to Cloudify. You can close this tab.",
        )
    } else {
        (
            "Cloudify",
            "Не вышло — вернись в Cloudify и попробуй ещё раз.",
            "That did not work — go back to Cloudify and try again.",
        )
    };
    format!(
        "<!doctype html><meta charset=utf-8><title>{title}</title>\
         <body style=\"font:16px system-ui;background:#08080a;color:#f4f4f6;display:grid;place-items:center;height:100vh;margin:0\">\
         <div><p>{ru}</p><p style=\"opacity:.6\">{en}</p></div>"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Sends what a browser would to the loopback address and reads the reply.
    async fn browser(port: u16, path: &str) -> String {
        let mut stream = tokio::net::TcpStream::connect(("127.0.0.1", port))
            .await
            .unwrap();
        stream
            .write_all(format!("GET {path} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n").as_bytes())
            .await
            .unwrap();
        let mut reply = String::new();
        stream.read_to_string(&mut reply).await.unwrap();
        reply
    }

    async fn listen() -> (TcpListener, u16) {
        let listener = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
        let port = listener.local_addr().unwrap().port();
        (listener, port)
    }

    #[tokio::test]
    async fn the_code_comes_back_past_a_favicon() {
        let (listener, port) = listen().await;
        let waiting = tokio::spawn(async move { answer(&listener, "s1").await });
        assert!(
            browser(port, "/favicon.ico")
                .await
                .starts_with("HTTP/1.1 404")
        );
        let reply = browser(port, "/?state=s1&code=abc&scope=drive").await;
        assert!(reply.contains("Cloudify"));
        assert_eq!(waiting.await.unwrap().unwrap(), "abc");
    }

    #[tokio::test]
    async fn an_answer_for_another_sign_in_is_refused() {
        let (listener, port) = listen().await;
        let waiting = tokio::spawn(async move { answer(&listener, "mine").await });
        browser(port, "/?state=theirs&code=abc").await;
        assert!(waiting.await.unwrap().is_err());
    }

    #[tokio::test]
    async fn a_no_from_google_is_an_error() {
        let (listener, port) = listen().await;
        let waiting = tokio::spawn(async move { answer(&listener, "s").await });
        browser(port, "/?state=s&error=access_denied").await;
        let error = waiting.await.unwrap().unwrap_err().to_string();
        assert!(error.contains("access_denied"));
    }

    #[test]
    fn a_form_is_encoded() {
        assert_eq!(form(&[("a", "b c"), ("d", "&")]), "a=b+c&d=%26");
    }
}
