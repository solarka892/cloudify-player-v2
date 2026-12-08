//! The two optional connections: Last.fm (scrobbling, by the person's own API
//! key — the keys and the session live in the keychain as one entry and never
//! go back to the window) and the «Играет в Discord» status (over Discord's
//! own local socket). Both do nothing until the person turns them on.

use std::collections::VecDeque;
use std::sync::Mutex;

use lastfm::{Play, Scrobble, Session};
use serde::{Deserialize, Serialize};

use crate::error::{CommandError, CommandResult};
use crate::keychain;

/// Plays waiting for Last.fm (no network, say), the newest kept.
const QUEUE_CAP: usize = 200;

/// What the keychain keeps for Last.fm.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Saved {
    key: String,
    secret: String,
    session: Option<String>,
    user: Option<String>,
}

/// What the window may know: never the key, the secret or the session.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LastfmStatus {
    pub has_keys: bool,
    pub connected: bool,
    pub user: Option<String>,
    /// The person was sent to last.fm and has not said «allowed» yet.
    pub waiting: bool,
    /// Plays waiting to be sent.
    pub queued: usize,
}

#[derive(Default)]
pub struct ConnectState {
    /// The token of a sign-in that is under way.
    token: Mutex<Option<String>>,
    queue: Mutex<VecDeque<Scrobble>>,
    #[cfg(desktop)]
    pub discord: crate::discord::DiscordState,
}

async fn saved() -> CommandResult<Saved> {
    Ok(keychain::load_lastfm()
        .await?
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default())
}

async fn keep(saved: &Saved) -> CommandResult<()> {
    let text =
        serde_json::to_string(saved).map_err(|error| CommandError::App(error.to_string()))?;
    keychain::save_lastfm(text).await
}

fn client(saved: &Saved) -> CommandResult<lastfm::Client> {
    if saved.key.is_empty() || saved.secret.is_empty() {
        return Err(CommandError::App("Last.fm has no API key yet".into()));
    }
    Ok(lastfm::Client::new(&saved.key, &saved.secret)?)
}

impl ConnectState {
    fn lock<T>(mutex: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
        mutex
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    pub async fn status(&self) -> CommandResult<LastfmStatus> {
        let saved = saved().await?;
        Ok(LastfmStatus {
            has_keys: !saved.key.is_empty() && !saved.secret.is_empty(),
            connected: saved.session.is_some(),
            user: saved.user,
            waiting: Self::lock(&self.token).is_some(),
            queued: Self::lock(&self.queue).len(),
        })
    }

    /// Keeps the person's own API key and secret; a new key means signing in again.
    pub async fn save_keys(&self, key: &str, secret: &str) -> CommandResult<LastfmStatus> {
        let (key, secret) = (key.trim(), secret.trim());
        if key.is_empty() && secret.is_empty() {
            return self.disconnect().await;
        }
        keep(&Saved {
            key: key.to_string(),
            secret: secret.to_string(),
            session: None,
            user: None,
        })
        .await?;
        *Self::lock(&self.token) = None;
        self.status().await
    }

    /// Asks Last.fm for a token and opens the page where the person allows it.
    pub async fn begin(&self) -> CommandResult<LastfmStatus> {
        let saved = saved().await?;
        let client = client(&saved)?;
        let token = client.token().await?;
        crate::commands::links::launch(&client.auth_url(&token))?;
        *Self::lock(&self.token) = Some(token);
        self.status().await
    }

    /// Turns the allowed token into a session. An error until the person has allowed it.
    pub async fn finish(&self) -> CommandResult<LastfmStatus> {
        let mut saved = saved().await?;
        let client = client(&saved)?;
        let token = Self::lock(&self.token)
            .clone()
            .ok_or_else(|| CommandError::App("sign-in to Last.fm was not started".into()))?;
        let Session { name, key } = client.session(&token).await?;
        saved.session = Some(key);
        saved.user = Some(name);
        keep(&saved).await?;
        *Self::lock(&self.token) = None;
        self.status().await
    }

    /// Forgets the keys, the session and what waited to be sent.
    pub async fn disconnect(&self) -> CommandResult<LastfmStatus> {
        keychain::forget_lastfm().await?;
        *Self::lock(&self.token) = None;
        Self::lock(&self.queue).clear();
        self.status().await
    }

    /// Says what plays now. Nothing happens while not signed in.
    pub async fn now_playing(&self, play: &Play) -> CommandResult<()> {
        let saved = saved().await?;
        let Some(session) = saved.session.clone() else {
            return Ok(());
        };
        let result = client(&saved)?.now_playing(&session, play).await;
        self.settle(result, saved).await
    }

    /// Queues a play and sends what is queued; a failed send keeps it for next time.
    pub async fn scrobble(&self, play: Scrobble) -> CommandResult<()> {
        let saved = saved().await?;
        let Some(session) = saved.session.clone() else {
            return Ok(());
        };
        {
            let mut queue = Self::lock(&self.queue);
            queue.push_back(play);
            while queue.len() > QUEUE_CAP {
                queue.pop_front();
            }
        }
        let client = client(&saved)?;
        loop {
            let batch: Vec<Scrobble> = Self::lock(&self.queue)
                .iter()
                .take(lastfm::BATCH)
                .cloned()
                .collect();
            if batch.is_empty() {
                return Ok(());
            }
            match client.scrobble(&session, &batch).await {
                Ok(()) => {
                    let mut queue = Self::lock(&self.queue);
                    for _ in 0..batch.len() {
                        queue.pop_front();
                    }
                }
                Err(error) => return self.settle(Err(error), saved).await,
            }
        }
    }

    /// A refused session is dropped (the person signs in again); a network
    /// error is not worth telling: the play stays queued.
    async fn settle(&self, result: lastfm::Result<()>, mut saved: Saved) -> CommandResult<()> {
        match result {
            Ok(()) | Err(lastfm::Error::Network(_)) => Ok(()),
            Err(lastfm::Error::Session) => {
                saved.session = None;
                keep(&saved).await?;
                Err(lastfm::Error::Session.into())
            }
            Err(error) => Err(error.into()),
        }
    }
}
