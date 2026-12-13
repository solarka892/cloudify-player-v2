//! Likes, follows, reposts, comments and playlist edits sent from a hidden
//! soundcloud.com window instead of from Rust.
//!
//! DataDome, SoundCloud's bot filter, refuses some writes that reqwest sends:
//! it scores how a program opens its encrypted connection, and reqwest does
//! not open it like a browser. A real browser engine on soundcloud.com does,
//! and it also carries DataDome's own cookie. So writes go through a window
//! that is never shown, unless DataDome asks the person to prove they are not
//! a bot: then the window comes up with its check, and the write is tried
//! again once the check is passed.
//!
//! The window is a plain browser for soundcloud.com: no capability names it,
//! so its page cannot call the app. Answers come back by reading a value the
//! injected script left in the page (`eval_with_callback`). The token is
//! handed to the script only to put in the `Authorization` header of a
//! request to api-v2.soundcloud.com; the script checks the URL first.
//!
//! The window closes itself after a while without writes, to give its memory
//! back. On a phone there is no second window: `write_relay_android` does the
//! same from a hidden WebView on the Android side.

use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Deserialize;
use soundcloud::{RelayFailed, RelayFuture, RelayReply, RelayRequest, WriteRelay};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tokio::sync::oneshot;

const LABEL: &str = "soundcloud-relay";
const PAGE: &str = "https://soundcloud.com/";
const API: &str = "https://api-v2.soundcloud.com/";

/// How long the page may take to load before writes go the old way.
const LOAD_TIMEOUT: Duration = Duration::from_secs(25);
/// How long one write may take once it was sent.
const SEND_TIMEOUT: Duration = Duration::from_secs(30);
/// How long the person has for DataDome's check.
const CHECK_TIMEOUT: Duration = Duration::from_secs(5 * 60);
/// The window closes after this long without a write.
const IDLE: Duration = Duration::from_secs(5 * 60);
const POLL: Duration = Duration::from_millis(120);

pub struct BrowserRelay {
    app: AppHandle,
    /// One write at a time: a DataDome check holds the rest back, and they
    /// go through once it is passed.
    turn: tokio::sync::Mutex<()>,
    next_id: AtomicU64,
    /// Bumped by every write; the idle timer closes the window only if no
    /// write came since it started.
    last_write: Arc<AtomicU64>,
}

impl BrowserRelay {
    pub fn new(app: AppHandle) -> Self {
        Self {
            app,
            turn: tokio::sync::Mutex::new(()),
            next_id: AtomicU64::new(1),
            last_write: Arc::new(AtomicU64::new(0)),
        }
    }

    async fn carry(&self, request: RelayRequest) -> Result<RelayReply, RelayFailed> {
        if !request.url.as_str().starts_with(API) {
            return Err(RelayFailed("not a SoundCloud API URL".into()));
        }
        let _turn = self.turn.lock().await;
        let result = self.carry_in_turn(&request).await;
        self.close_when_idle();
        result
    }

    async fn carry_in_turn(&self, request: &RelayRequest) -> Result<RelayReply, RelayFailed> {
        let window = self.window().await?;
        let reply = self.fetch(&window, request).await?;
        if !(reply.status == 403 && reply.datadome) {
            return Ok(reply);
        }
        // DataDome wants a check: let the person pass it, then try once more.
        if !self.let_person_pass_check(&window, &reply.body).await {
            return Ok(reply);
        }
        let window = self.window().await?;
        self.fetch(&window, request).await
    }

    /// The hidden window, opened and loaded if it is not yet.
    async fn window(&self) -> Result<WebviewWindow, RelayFailed> {
        if let Some(window) = self.app.get_webview_window(LABEL) {
            return Ok(window);
        }
        let page = Url::parse(PAGE).map_err(|error| RelayFailed(error.to_string()))?;
        let window = WebviewWindowBuilder::new(&self.app, LABEL, WebviewUrl::External(page))
            .additional_browser_args(crate::window_output::args())
            .title("SoundCloud")
            .inner_size(480.0, 680.0)
            .center()
            .visible(false)
            .focused(false)
            .skip_taskbar(true)
            .build()
            .map_err(|error| RelayFailed(format!("the window did not open: {error}")))?;
        let started = tokio::time::Instant::now();
        loop {
            let ready = ask(
                &window,
                "document.readyState !== 'loading' && location.origin === 'https://soundcloud.com'",
            )
            .await;
            if ready.as_deref() == Some("true") {
                return Ok(window);
            }
            if started.elapsed() > LOAD_TIMEOUT {
                let _ = window.destroy();
                return Err(RelayFailed("soundcloud.com did not load".into()));
            }
            tokio::time::sleep(POLL * 3).await;
        }
    }

    /// Sends `request` from the page and waits for SoundCloud's answer.
    async fn fetch(
        &self,
        window: &WebviewWindow,
        request: &RelayRequest,
    ) -> Result<RelayReply, RelayFailed> {
        let id = self.next_id.fetch_add(1, Ordering::Relaxed);
        window
            .eval(script(id, request))
            .map_err(|error| RelayFailed(format!("the script did not run: {error}")))?;
        let started = tokio::time::Instant::now();
        let take = format!(
            "(() => {{ const box = window.__cloudifyWrites; const value = box && box[{id}]; \
             if (value !== undefined) delete box[{id}]; return value === undefined ? null : value; }})()"
        );
        loop {
            tokio::time::sleep(POLL).await;
            if let Some(answer) = ask(window, &take).await {
                // The page hands back a JSON string, which comes JSON-encoded once more.
                if let Ok(Some(text)) = serde_json::from_str::<Option<String>>(&answer) {
                    return read_answer(&text);
                }
            }
            if started.elapsed() > SEND_TIMEOUT {
                // It may have gone out: sending it again the old way could
                // post a comment twice. SoundCloud's silence is the answer.
                return Ok(RelayReply {
                    status: 504,
                    datadome: false,
                    body: b"no answer through the browser window".to_vec(),
                });
            }
        }
    }

    /// Shows the window with DataDome's check. True once the check is passed
    /// (DataDome's cookie changed), false if the person closed the window or
    /// time ran out. The window is closed either way: the next write opens a
    /// fresh one on soundcloud.com, with the new cookie.
    async fn let_person_pass_check(&self, window: &WebviewWindow, body: &[u8]) -> bool {
        let before = datadome_cookie(window).await;
        let _ = window.center();
        let _ = window.show();
        let _ = window.set_focus();
        // The page's own DataDome script usually shows the check over the
        // page; if it has not after a moment, open the check itself.
        tokio::time::sleep(Duration::from_millis(1500)).await;
        let shown = ask(
            window,
            "!!document.querySelector('iframe[src*=\"captcha-delivery.com\"]')",
        )
        .await;
        if shown.as_deref() != Some("true")
            && let Some(check) = captcha_url(body)
        {
            let _ = window.navigate(check);
        }
        let started = tokio::time::Instant::now();
        let passed = loop {
            tokio::time::sleep(Duration::from_millis(700)).await;
            let Some(window) = self.app.get_webview_window(LABEL) else {
                // Closed by the person: they may have passed it first.
                break false;
            };
            let now = datadome_cookie(&window).await;
            if now.is_some() && now != before {
                // Gives DataDome a moment to finish with its page.
                tokio::time::sleep(Duration::from_millis(800)).await;
                break true;
            }
            if started.elapsed() > CHECK_TIMEOUT {
                break false;
            }
        };
        if let Some(window) = self.app.get_webview_window(LABEL) {
            let _ = window.destroy();
        }
        passed
    }

    fn close_when_idle(&self) {
        let mark = self.last_write.fetch_add(1, Ordering::Relaxed) + 1;
        let last_write = Arc::clone(&self.last_write);
        let app = self.app.clone();
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(IDLE).await;
            if last_write.load(Ordering::Relaxed) != mark {
                return;
            }
            if let Some(window) = app.get_webview_window(LABEL)
                && !window.is_visible().unwrap_or(false)
            {
                let _ = window.destroy();
            }
        });
    }
}

impl WriteRelay for BrowserRelay {
    fn send(&self, request: RelayRequest) -> RelayFuture<'_> {
        Box::pin(self.carry(request))
    }
}

/// Runs `js` in the window and returns its value as JSON, or `None` if the
/// window did not answer within a second.
async fn ask(window: &WebviewWindow, js: &str) -> Option<String> {
    let (send, receive) = oneshot::channel();
    let send = Mutex::new(Some(send));
    window
        .eval_with_callback(js, move |answer| {
            if let Some(send) = send.lock().ok().and_then(|mut slot| slot.take()) {
                let _ = send.send(answer);
            }
        })
        .ok()?;
    tokio::time::timeout(Duration::from_secs(1), receive)
        .await
        .ok()?
        .ok()
}

/// DataDome's cookie on soundcloud.com, read from Rust (it is not HttpOnly,
/// but the window's cookie store is the one that counts).
async fn datadome_cookie(window: &WebviewWindow) -> Option<String> {
    let page = Url::parse(PAGE).ok()?;
    let cookies = window.cookies_for_url(page).ok()?;
    cookies
        .iter()
        .find(|cookie| cookie.name() == "datadome")
        .map(|cookie| cookie.value().to_owned())
}

/// The script that sends one write from soundcloud.com and leaves the answer,
/// as a JSON string, in `window.__cloudifyWrites[id]`.
///
/// Every value is put in as a JSON literal, so nothing in it can end the
/// string early. The URL is checked against the API host in the page too.
fn script(id: u64, request: &RelayRequest) -> String {
    let literal = |value: &str| serde_json::to_string(value).unwrap_or_else(|_| "\"\"".into());
    let method = literal(&request.method);
    let url = literal(request.url.as_str());
    let authorization = literal(&request.authorization);
    let body = literal(&request.body);
    format!(
        r#"(() => {{
  const box = (window.__cloudifyWrites = window.__cloudifyWrites || {{}});
  const done = (value) => {{ box[{id}] = JSON.stringify(value); }};
  const url = {url};
  if (location.origin !== "https://soundcloud.com" || !url.startsWith("{API}")) {{
    done({{ notSent: "not on soundcloud.com: " + location.origin }});
    return;
  }}
  const headers = {{
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: {authorization},
  }};
  const cookie = document.cookie.split("; ").find((part) => part.startsWith("datadome="));
  if (cookie) headers["X-Datadome-ClientId"] = cookie.slice("datadome=".length);
  fetch(url, {{ method: {method}, headers, body: {body}, credentials: "include", mode: "cors" }})
    .then(async (response) => {{
      const text = await response.text();
      const datadome =
        response.headers.has("x-datadome") ||
        (response.status === 403 && /captcha-delivery|datadome/i.test(text));
      done({{ status: response.status, datadome, body: text }});
    }})
    .catch((error) => done({{ notSent: String(error) }}));
}})();"#
    )
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Answer {
    status: Option<u16>,
    #[serde(default)]
    datadome: bool,
    #[serde(default)]
    body: String,
    not_sent: Option<String>,
}

fn read_answer(text: &str) -> Result<RelayReply, RelayFailed> {
    let answer: Answer = serde_json::from_str(text)
        .map_err(|error| RelayFailed(format!("an answer the app cannot read: {error}")))?;
    if let Some(why) = answer.not_sent {
        return Err(RelayFailed(why));
    }
    let status = answer
        .status
        .ok_or_else(|| RelayFailed("an answer without a status".into()))?;
    Ok(RelayReply {
        status,
        datadome: answer.datadome,
        body: answer.body.into_bytes(),
    })
}

/// DataDome's check page, from its refusal (`{"url": "https://geo.captcha-delivery.com/…"}`).
fn captcha_url(body: &[u8]) -> Option<Url> {
    #[derive(Deserialize)]
    struct Refusal {
        url: String,
    }
    let refusal: Refusal = serde_json::from_slice(body).ok()?;
    let url = Url::parse(&refusal.url).ok()?;
    let host = url.host_str()?;
    let trusted = url.scheme() == "https"
        && (host == "captcha-delivery.com" || host.ends_with(".captcha-delivery.com"));
    trusted.then_some(url)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request(url: &str) -> RelayRequest {
        RelayRequest {
            method: "PUT".into(),
            url: Url::parse(url).unwrap(),
            authorization: "OAuth 2-1-2-a\"b</script>".into(),
            body: "{}".into(),
        }
    }

    #[test]
    fn the_script_carries_every_value_as_a_string_literal() {
        let js = script(
            7,
            &request("https://api-v2.soundcloud.com/users/1/track_likes/2"),
        );
        assert!(js.contains(r#"Authorization: "OAuth 2-1-2-a\"b</script>""#));
        assert!(js.contains(r#"method: "PUT""#));
        assert!(js.contains("box[7]"));
    }

    #[test]
    fn answers_are_read() {
        let ok = read_answer(r#"{"status":200,"datadome":false,"body":"{}"}"#).unwrap();
        assert_eq!(ok.status, 200);
        assert!(!ok.datadome);
        let refused = read_answer(r#"{"status":403,"datadome":true,"body":"x"}"#).unwrap();
        assert!(refused.datadome);
        assert_eq!(
            read_answer(r#"{"notSent":"TypeError"}"#).unwrap_err(),
            RelayFailed("TypeError".into())
        );
    }

    #[test]
    fn only_datadomes_own_check_is_opened() {
        let good = br#"{"url":"https://geo.captcha-delivery.com/captcha/?initialCid=x"}"#;
        assert!(captcha_url(good).is_some());
        for bad in [
            br#"{"url":"https://captcha-delivery.com.evil.net/"}"#.as_slice(),
            br#"{"url":"http://geo.captcha-delivery.com/"}"#,
            br#"{"url":"https://soundcloud.com/"}"#,
            b"not json",
        ] {
            assert!(captcha_url(bad).is_none());
        }
    }
}
