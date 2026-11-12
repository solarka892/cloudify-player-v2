//! Making and changing the signed-in user's own playlists.
//!
//! All of these are writes behind DataDome (see `writes.rs`). `PUT
//! /playlists/{id}` replaces whatever it is given — a `tracks` list replaces
//! the whole list — so a rename never sends `tracks`, and adding a track
//! first reads the complete list and refuses to send one that came back short.

use reqwest::Method;
use serde_json::{Value, json};

use crate::client::Client;
use crate::error::{Error, Result};
use crate::http::Kind;
use crate::model::Playlist;

impl Client {
    /// A new playlist with `tracks` in it, public or only for its owner.
    pub async fn create_playlist(
        &self,
        title: &str,
        public: bool,
        tracks: &[u64],
    ) -> Result<Playlist> {
        let title = title.trim();
        if title.is_empty() {
            return Err(Error::invalid("a playlist needs a name"));
        }
        let url = self.api_url("/playlists", &[]);
        let body = json!({
            "playlist": {
                "title": title,
                "sharing": if public { "public" } else { "private" },
                "tracks": tracks,
            }
        });
        let reply = self.write_json(Method::POST, url, &body).await?;
        let raw = serde_json::from_value(reply).map_err(|err| Error::decode("/playlists", &err))?;
        Ok(Playlist::from_raw(raw))
    }

    /// Gives a playlist a new name; its tracks are left alone.
    pub async fn rename_playlist(&self, id: u64, title: &str) -> Result<()> {
        let title = title.trim();
        if title.is_empty() {
            return Err(Error::invalid("a playlist needs a name"));
        }
        let url = self.api_url(&format!("/playlists/{id}"), &[]);
        self.write_json(Method::PUT, url, &json!({ "playlist": { "title": title } }))
            .await
            .map(drop)
    }

    /// Puts `track_id` at the end of a playlist. `false` when it was there
    /// already (nothing is sent then).
    pub async fn add_to_playlist(&self, id: u64, track_id: u64) -> Result<bool> {
        let mut tracks = self.playlist_track_ids(id).await?;
        if tracks.contains(&track_id) {
            return Ok(false);
        }
        tracks.push(track_id);
        let url = self.api_url(&format!("/playlists/{id}"), &[]);
        self.write_json(
            Method::PUT,
            url,
            &json!({ "playlist": { "tracks": tracks } }),
        )
        .await?;
        Ok(true)
    }

    pub async fn delete_playlist(&self, id: u64) -> Result<()> {
        let url = self.api_url(&format!("/playlists/{id}"), &[]);
        self.write(Method::DELETE, url).await
    }

    /// Every track id of a playlist in order, stubs included, read as plain
    /// JSON so nothing is dropped for an odd field. A list shorter than the
    /// playlist's own count is refused: sending it back would cut tracks out.
    async fn playlist_track_ids(&self, id: u64) -> Result<Vec<u64>> {
        let url = self.api_url(&format!("/playlists/{id}"), &[("representation", "full")]);
        let playlist: Value = self.get_json(url, Kind::Read).await?;
        let ids: Vec<u64> = playlist["tracks"]
            .as_array()
            .map(|tracks| {
                tracks
                    .iter()
                    .filter_map(|track| track["id"].as_u64())
                    .collect()
            })
            .unwrap_or_default();
        let count = playlist["track_count"].as_u64();
        if count.is_some_and(|count| (ids.len() as u64) < count) {
            return Err(Error::Decode(format!(
                "the playlist came back with {} of its {} tracks; nothing was changed",
                ids.len(),
                count.unwrap_or_default()
            )));
        }
        Ok(ids)
    }
}
