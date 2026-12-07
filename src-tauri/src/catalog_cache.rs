//! Originals of re-uploads, asked of the public catalogs (iTunes, Deezer,
//! MusicBrainz) once per track and kept in the stash. A lookup that found
//! nothing is kept too, and asked again after a month. The window asks only
//! when the person has turned the lookup on.

use catalog::Original;

use crate::downloads::now_ms;
use crate::error::{CommandError, CommandResult};
use crate::stash_file::SharedStash;

const ASK_AGAIN_MS: i64 = 30 * 24 * 3_600_000;

pub struct CatalogState {
    client: Option<catalog::Client>,
    stash: Result<SharedStash, String>,
}

impl CatalogState {
    pub fn new(stash: Result<SharedStash, String>) -> Self {
        Self {
            client: catalog::Client::new().ok(),
            stash,
        }
    }

    /// The track's original by the name and length asked with; `None` when no catalog has one that fits.
    pub async fn find(
        &self,
        track_id: u64,
        artist: &str,
        title: &str,
        seconds: f64,
    ) -> CommandResult<Option<Original>> {
        if let Ok(stash) = &self.stash {
            let kept = stash
                .lock()
                .original(track_id)
                .map_err(|error| CommandError::Storage(error.to_string()))?;
            match kept {
                Some((Some(found), _)) => {
                    if let Ok(original) = serde_json::from_value(found) {
                        return Ok(Some(original));
                    }
                }
                Some((None, asked_at)) if now_ms() - asked_at < ASK_AGAIN_MS => return Ok(None),
                _ => {}
            }
        }
        let client = self
            .client
            .as_ref()
            .ok_or_else(|| CommandError::App("no connection to the catalogs".into()))?;
        let found = client.find(artist, title, seconds).await?;
        if let Ok(stash) = &self.stash {
            let value = found
                .as_ref()
                .and_then(|original| serde_json::to_value(original).ok());
            // A cache that cannot be written only means asking again next time.
            let _ = stash
                .lock()
                .save_original(track_id, value.as_ref(), now_ms());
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
            .forget_originals()
            .map_err(|error| CommandError::Storage(error.to_string()))
    }
}
