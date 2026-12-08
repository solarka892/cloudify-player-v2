//! Last.fm scrobbling (ws.audioscrobbler.com), for the person's own account
//! and by their own API key: Cloudify has no key of its own. Signing in is
//! the web flow a desktop app uses — a token, the person allows it on
//! last.fm, the token becomes a session key. Only what is played goes out:
//! artist, title, album, length and when it started.

#![forbid(unsafe_code)]

use std::collections::BTreeMap;
use std::fmt::Write as _;
use std::time::Duration;

use md5::{Digest, Md5};
use serde::Deserialize;

const BASE: &str = "https://ws.audioscrobbler.com/2.0/";
const AUTH_PAGE: &str = "https://www.last.fm/api/auth/";
const USER_AGENT: &str = "Cloudify (desktop music player)";
const TIMEOUT: Duration = Duration::from_secs(15);
/// Last.fm takes at most this many scrobbles in one call.
pub const BATCH: usize = 50;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("Last.fm could not be reached: {0}")]
    Network(String),
    /// The session key is no longer good (code 9): the person must sign in again.
    #[error("Last.fm no longer accepts this sign-in")]
    Session,
    /// The API key or secret is wrong (codes 10 and 26).
    #[error("Last.fm does not accept this API key")]
    Key,
    /// Last.fm said no for another reason.
    #[error("Last.fm answered {code}: {message}")]
    Api { code: i64, message: String },
    #[error("Last.fm answered in a shape this app does not read: {0}")]
    Decode(String),
}

pub type Result<T> = std::result::Result<T, Error>;

/// What is playing, as Last.fm wants to know it.
#[derive(Debug, Clone, PartialEq)]
pub struct Play {
    pub artist: String,
    pub title: String,
    pub album: Option<String>,
    pub seconds: u32,
}

/// A play to scrobble: what and when it started (Unix seconds).
#[derive(Debug, Clone, PartialEq)]
pub struct Scrobble {
    pub play: Play,
    pub started_at: i64,
}

/// The signed-in account.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct Session {
    pub name: String,
    pub key: String,
}

/// The signature Last.fm wants: the parameters (without `format`) sorted by
/// name, each as `name` + `value`, then the secret, through MD5.
pub fn sign(params: &BTreeMap<&str, String>, secret: &str) -> String {
    let mut text = String::new();
    for (name, value) in params {
        if *name == "format" || *name == "callback" {
            continue;
        }
        text.push_str(name);
        text.push_str(value);
    }
    text.push_str(secret);
    let mut out = String::with_capacity(32);
    for byte in Md5::digest(text.as_bytes()) {
        let _ = write!(out, "{byte:02x}");
    }
    out
}

#[derive(Clone)]
pub struct Client {
    http: reqwest::Client,
    base: String,
    key: String,
    secret: String,
}

impl Client {
    pub fn new(key: &str, secret: &str) -> Result<Self> {
        Self::with_base(key, secret, BASE)
    }

    /// A client for another server (tests).
    pub fn with_base(key: &str, secret: &str, base: &str) -> Result<Self> {
        let http = reqwest::Client::builder()
            .user_agent(USER_AGENT)
            .timeout(TIMEOUT)
            .build()
            .map_err(|error| Error::Network(error.to_string()))?;
        Ok(Self {
            http,
            base: base.to_string(),
            key: key.trim().to_string(),
            secret: secret.trim().to_string(),
        })
    }

    /// A one-use token to send the person to last.fm with.
    pub async fn token(&self) -> Result<String> {
        #[derive(Deserialize)]
        struct Reply {
            token: String,
        }
        let reply: Reply = self.call("auth.getToken", BTreeMap::new(), None).await?;
        Ok(reply.token)
    }

    /// The page where the person allows the app.
    pub fn auth_url(&self, token: &str) -> String {
        format!("{AUTH_PAGE}?api_key={}&token={token}", self.key)
    }

    /// The session, once the person has allowed the token (an error until then).
    pub async fn session(&self, token: &str) -> Result<Session> {
        #[derive(Deserialize)]
        struct Reply {
            session: Session,
        }
        let params = BTreeMap::from([("token", token.to_string())]);
        let reply: Reply = self.call("auth.getSession", params, None).await?;
        Ok(reply.session)
    }

    /// Says what is playing now (it is not kept in the history).
    pub async fn now_playing(&self, session: &str, play: &Play) -> Result<()> {
        let mut params = BTreeMap::from([
            ("artist", play.artist.clone()),
            ("track", play.title.clone()),
            ("duration", play.seconds.to_string()),
        ]);
        if let Some(album) = &play.album {
            params.insert("album", album.clone());
        }
        let _: serde_json::Value = self
            .call("track.updateNowPlaying", params, Some(session))
            .await?;
        Ok(())
    }

    /// Writes plays into the history; at most `BATCH` at once.
    pub async fn scrobble(&self, session: &str, plays: &[Scrobble]) -> Result<()> {
        if plays.is_empty() {
            return Ok(());
        }
        let mut params: BTreeMap<&str, String> = BTreeMap::new();
        let names: Vec<(String, &str, String)> = plays
            .iter()
            .take(BATCH)
            .enumerate()
            .flat_map(|(i, scrobble)| {
                let mut rows = vec![
                    (
                        format!("artist[{i}]"),
                        "artist",
                        scrobble.play.artist.clone(),
                    ),
                    (format!("track[{i}]"), "track", scrobble.play.title.clone()),
                    (
                        format!("timestamp[{i}]"),
                        "timestamp",
                        scrobble.started_at.to_string(),
                    ),
                    (
                        format!("duration[{i}]"),
                        "duration",
                        scrobble.play.seconds.to_string(),
                    ),
                ];
                if let Some(album) = &scrobble.play.album {
                    rows.push((format!("album[{i}]"), "album", album.clone()));
                }
                rows
            })
            .collect();
        // Keys borrow from `names`, which lives to the end of the call.
        for (name, _, value) in &names {
            params.insert(name.as_str(), value.clone());
        }
        let _: serde_json::Value = self.call("track.scrobble", params, Some(session)).await?;
        Ok(())
    }

    async fn call<T: for<'de> Deserialize<'de>>(
        &self,
        method: &str,
        mut params: BTreeMap<&str, String>,
        session: Option<&str>,
    ) -> Result<T> {
        params.insert("method", method.to_string());
        params.insert("api_key", self.key.clone());
        if let Some(session) = session {
            params.insert("sk", session.to_string());
        }
        let signature = sign(&params, &self.secret);
        params.insert("api_sig", signature);
        params.insert("format", "json".to_string());
        let body = url::form_urlencoded::Serializer::new(String::new())
            .extend_pairs(params.iter())
            .finish();
        let response = self
            .http
            .post(&self.base)
            .header("Content-Type", "application/x-www-form-urlencoded")
            .body(body)
            .send()
            .await
            .map_err(|error| Error::Network(error.without_url().to_string()))?;
        let text = response
            .text()
            .await
            .map_err(|error| Error::Network(error.without_url().to_string()))?;
        let value: serde_json::Value =
            serde_json::from_str(&text).map_err(|error| Error::Decode(error.to_string()))?;
        if let Some(code) = value.get("error").and_then(serde_json::Value::as_i64) {
            let message = value
                .get("message")
                .and_then(serde_json::Value::as_str)
                .unwrap_or_default()
                .to_string();
            return Err(match code {
                9 => Error::Session,
                10 | 26 => Error::Key,
                _ => Error::Api { code, message },
            });
        }
        serde_json::from_value(value).map_err(|error| Error::Decode(error.to_string()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use wiremock::matchers::{body_string_contains, method};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    #[test]
    fn signs_by_sorted_names_then_the_secret() {
        let params = BTreeMap::from([
            ("b", "2".to_string()),
            ("a", "1".to_string()),
            ("format", "json".to_string()),
        ]);
        // md5("a1b2secret")
        assert_eq!(sign(&params, "secret"), "670699129dd49818b5abd9e7c2fd6569");
    }

    fn client(server: &MockServer) -> Client {
        Client::with_base("key", "secret", &server.uri()).unwrap()
    }

    #[tokio::test]
    async fn signing_in_makes_a_token_then_a_session() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(body_string_contains("method=auth.getToken"))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(serde_json::json!({"token": "T1"})),
            )
            .mount(&server)
            .await;
        Mock::given(method("POST"))
            .and(body_string_contains("method=auth.getSession"))
            .and(body_string_contains("token=T1"))
            .respond_with(ResponseTemplate::new(200).set_body_json(
                serde_json::json!({"session": {"name": "solar", "key": "SK", "subscriber": 0}}),
            ))
            .mount(&server)
            .await;
        let client = client(&server);
        let token = client.token().await.unwrap();
        assert_eq!(token, "T1");
        assert!(client.auth_url(&token).contains("token=T1"));
        let session = client.session(&token).await.unwrap();
        assert_eq!(
            session,
            Session {
                name: "solar".into(),
                key: "SK".into()
            }
        );
    }

    #[tokio::test]
    async fn a_scrobble_carries_every_play_with_its_time() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(body_string_contains("method=track.scrobble"))
            .and(body_string_contains("artist%5B1%5D=B"))
            .and(body_string_contains("timestamp%5B0%5D=1000"))
            .and(body_string_contains("sk=SK"))
            .and(body_string_contains("api_sig="))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(serde_json::json!({"scrobbles": {}})),
            )
            .mount(&server)
            .await;
        let play = |artist: &str| Play {
            artist: artist.into(),
            title: "T".into(),
            album: None,
            seconds: 200,
        };
        client(&server)
            .scrobble(
                "SK",
                &[
                    Scrobble {
                        play: play("A"),
                        started_at: 1000,
                    },
                    Scrobble {
                        play: play("B"),
                        started_at: 1300,
                    },
                ],
            )
            .await
            .unwrap();
    }

    #[tokio::test]
    async fn refusals_are_told_apart() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(body_string_contains("method=track.updateNowPlaying"))
            .respond_with(
                ResponseTemplate::new(403).set_body_json(
                    serde_json::json!({"error": 9, "message": "Invalid session key"}),
                ),
            )
            .mount(&server)
            .await;
        Mock::given(method("POST"))
            .and(body_string_contains("method=auth.getToken"))
            .respond_with(
                ResponseTemplate::new(403)
                    .set_body_json(serde_json::json!({"error": 10, "message": "Invalid API key"})),
            )
            .mount(&server)
            .await;
        let client = client(&server);
        let play = Play {
            artist: "A".into(),
            title: "T".into(),
            album: None,
            seconds: 1,
        };
        assert!(matches!(
            client.now_playing("SK", &play).await,
            Err(Error::Session)
        ));
        assert!(matches!(client.token().await, Err(Error::Key)));
    }
}
