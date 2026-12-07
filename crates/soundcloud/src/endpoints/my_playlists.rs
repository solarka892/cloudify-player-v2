//! Making and changing the signed-in user's own playlists.
//!
//! All of these are writes behind DataDome (see `writes.rs`). `PUT
//! /playlists/{id}` replaces whatever it is given — a `tracks` list replaces
//! the whole list — so a rename never sends `tracks`, and adding, taking out
//! or moving a track first reads the complete list and refuses to send one
//! that came back short.

use std::collections::{HashMap, HashSet};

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

    /// Takes `removed` out of a playlist and puts the tracks named in `order`
    /// in that order, and returns the list as it now stands on SoundCloud.
    ///
    /// The list SoundCloud holds is read first (and refused when it comes
    /// back short), and the change is made to that list, not to what the app
    /// showed: a track the app never knew about keeps its place, a track that
    /// is no longer there is not brought back, and nothing outside `order`
    /// moves (see [`arrange`]). Nothing is sent when nothing would change.
    pub async fn arrange_playlist(
        &self,
        id: u64,
        order: &[u64],
        removed: &[u64],
    ) -> Result<Vec<u64>> {
        let current = self.playlist_track_ids(id).await?;
        let tracks = arrange(&current, order, removed);
        if tracks == current {
            return Ok(current);
        }
        let url = self.api_url(&format!("/playlists/{id}"), &[]);
        self.write_json(
            Method::PUT,
            url,
            &json!({ "playlist": { "tracks": tracks } }),
        )
        .await?;
        Ok(tracks)
    }

    pub async fn delete_playlist(&self, id: u64) -> Result<()> {
        let url = self.api_url(&format!("/playlists/{id}"), &[]);
        self.write(Method::DELETE, url).await
    }

    /// Every track id of a playlist in order (see [`whole_track_ids`]).
    async fn playlist_track_ids(&self, id: u64) -> Result<Vec<u64>> {
        let url = self.api_url(&format!("/playlists/{id}"), &[("representation", "full")]);
        let playlist: Value = self.get_json(url, Kind::Read).await?;
        whole_track_ids(&playlist)
    }
}

/// Every track id of a playlist in order, stubs included, read as plain JSON
/// so nothing is dropped for an odd field. A list shorter than the playlist's
/// own count is refused: sending it back would cut tracks out.
fn whole_track_ids(playlist: &Value) -> Result<Vec<u64>> {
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

/// `current` with every track in `removed` taken out and the tracks named in
/// `order` put in that order, each in one of the places those tracks held.
///
/// Only what was asked changes. A track `order` does not name stays exactly
/// where it was; a track `order` names that `current` does not hold (gone
/// meanwhile, or never in it, like a file of the computer's own) is ignored,
/// and so is a name repeated more often than the playlist holds the track.
/// So the list that goes back is always `current`'s own tracks, less only
/// those in `removed`.
fn arrange(current: &[u64], order: &[u64], removed: &[u64]) -> Vec<u64> {
    let removed: HashSet<u64> = removed.iter().copied().collect();
    let mut held: HashMap<u64, usize> = HashMap::new();
    for id in current.iter().filter(|id| !removed.contains(id)) {
        *held.entry(*id).or_default() += 1;
    }
    // What `order` names that is really there, as often as it is there.
    let mut named: HashMap<u64, usize> = HashMap::new();
    let order: Vec<u64> = order
        .iter()
        .copied()
        .filter(|id| {
            let left = held.get(id).copied().unwrap_or_default();
            let used = named.entry(*id).or_default();
            if *used < left {
                *used += 1;
                true
            } else {
                false
            }
        })
        .collect();
    // The places of the named tracks take them in the new order.
    let mut next = order.into_iter();
    current
        .iter()
        .filter(|id| !removed.contains(id))
        .filter_map(|id| match named.get_mut(id) {
            Some(slots) if *slots > 0 => {
                *slots -= 1;
                next.next()
            }
            _ => Some(*id),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_short_list_is_refused_and_a_whole_one_kept_in_order() {
        let whole = json!({ "track_count": 3, "tracks": [{ "id": 3 }, { "id": 1, "title": "x" }, { "id": 2 }] });
        assert_eq!(whole_track_ids(&whole).unwrap(), [3, 1, 2]);
        let short = json!({ "track_count": 4, "tracks": [{ "id": 1 }] });
        assert!(whole_track_ids(&short).is_err());
        // A track without an id does not count towards the whole.
        let odd = json!({ "track_count": 2, "tracks": [{ "id": 1 }, { "title": "no id" }] });
        assert!(whole_track_ids(&odd).is_err());
        let uncounted = json!({ "tracks": [{ "id": 5 }] });
        assert_eq!(whole_track_ids(&uncounted).unwrap(), [5]);
    }

    #[test]
    fn a_new_order_is_taken_as_it_is() {
        assert_eq!(arrange(&[1, 2, 3, 4], &[4, 1, 2, 3], &[]), [4, 1, 2, 3]);
        assert_eq!(arrange(&[1, 2, 3], &[1, 2, 3], &[]), [1, 2, 3]);
    }

    #[test]
    fn removing_takes_out_only_what_was_named() {
        assert_eq!(arrange(&[1, 2, 3, 4], &[], &[2]), [1, 3, 4]);
        assert_eq!(arrange(&[1, 2, 3], &[], &[9]), [1, 2, 3]);
        // A track held twice goes in both places.
        assert_eq!(arrange(&[1, 2, 1, 3], &[], &[1]), [2, 3]);
    }

    #[test]
    fn tracks_the_app_never_saw_keep_their_places() {
        // 7 and 8 were not in the app's list: they stay second and fourth.
        assert_eq!(arrange(&[1, 7, 2, 8, 3], &[3, 2, 1], &[]), [3, 7, 2, 8, 1]);
    }

    #[test]
    fn what_is_no_longer_there_is_not_brought_back() {
        // 2 went from the playlist elsewhere; a local file (huge id) never was in it.
        let local = 1_000_000_000_000_001;
        assert_eq!(arrange(&[1, 3], &[3, 2, local, 1], &[]), [3, 1]);
    }

    #[test]
    fn moving_and_removing_at_once() {
        assert_eq!(arrange(&[1, 2, 3, 4], &[4, 2, 3, 1], &[2]), [4, 3, 1]);
    }

    #[test]
    fn a_track_held_twice_moves_as_often_as_it_is_named() {
        assert_eq!(arrange(&[1, 2, 1], &[2, 1, 1], &[]), [2, 1, 1]);
        // Named three times, held twice: the third is ignored.
        assert_eq!(arrange(&[1, 2, 1], &[1, 1, 1, 2], &[]), [1, 1, 2]);
        // Named once: one of its places takes it, the other keeps the other copy.
        assert_eq!(arrange(&[1, 2, 1], &[2, 1], &[]), [2, 1, 1]);
    }
}
