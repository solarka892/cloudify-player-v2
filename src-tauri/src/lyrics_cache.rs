//! Lyrics, asked of LRCLIB once per track and kept in the stash. A lookup
//! that found nothing is kept too, and asked again after a week (LRCLIB
//! grows: someone may have added the song meanwhile).

use lyrics::Lyrics;

use crate::downloads::now_ms;
use crate::error::{CommandError, CommandResult};
use crate::stash_file::SharedStash;

const ASK_AGAIN_MS: i64 = 7 * 24 * 3_600_000;

pub struct LyricsState {
    client: Option<lyrics::Client>,
    stash: Result<SharedStash, String>,
}

impl LyricsState {
    pub fn new(stash: Result<SharedStash, String>) -> Self {
        Self {
            client: lyrics::Client::new().ok(),
            stash,
        }
    }

    /// The track's lyrics, by its real name and length; `None` when LRCLIB has none that fit.
    pub async fn find(
        &self,
        track_id: u64,
        artist: &str,
        title: &str,
        seconds: f64,
    ) -> CommandResult<Option<Lyrics>> {
        if let Ok(stash) = &self.stash {
            let kept = stash
                .lock()
                .lyrics(track_id)
                .map_err(|error| CommandError::Storage(error.to_string()))?;
            match kept {
                Some((Some(found), _)) => {
                    if let Ok(lyrics) = serde_json::from_value(found) {
                        return Ok(Some(lyrics));
                    }
                }
                Some((None, asked_at)) if now_ms() - asked_at < ASK_AGAIN_MS => return Ok(None),
                _ => {}
            }
        }
        let client = self
            .client
            .as_ref()
            .ok_or_else(|| CommandError::App("no connection to LRCLIB".into()))?;
        let found = client.find(artist, title, seconds).await?;
        if let Ok(stash) = &self.stash {
            let value = found
                .as_ref()
                .and_then(|lyrics| serde_json::to_value(lyrics).ok());
            // A cache that cannot be written only means asking again next time.
            let _ = stash.lock().save_lyrics(track_id, value.as_ref(), now_ms());
        }
        Ok(found)
    }

    /// Forgets every lookup; returns how many there were.
    pub fn forget(&self) -> CommandResult<u64> {
        let stash = self
            .stash
            .as_ref()
            .map_err(|reason| CommandError::Storage(reason.clone()))?;
        stash
            .lock()
            .forget_lyrics()
            .map_err(|error| CommandError::Storage(error.to_string()))
    }
}
