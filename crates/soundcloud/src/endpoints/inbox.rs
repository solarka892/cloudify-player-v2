//! The signed-in user's notifications, read only.
//!
//! Nothing here writes: SoundCloud has no "mark as seen" for notifications,
//! so the app keeps what has been seen on its own. Every call needs a
//! session and is refused locally, without a request, when there is none.

use std::collections::{HashMap, HashSet};

use futures_util::{StreamExt, stream};

use crate::client::Client;
use crate::error::Result;
use crate::http::Kind;
use crate::model::{Draft, Notification, Playlist, TrackOrPlaylist, Wanted, notification};
use crate::paging::{Page, PageRequest};
use crate::raw;

/// Playlists named only by id, fetched at once to fill in one page.
const PARALLEL_PLAYLISTS: usize = 4;

impl Client {
    /// Notifications, newest first: likes, reposts, follows and comments on
    /// what the user posted, and new posts from the people they follow.
    ///
    /// An entry that names what it is about only by id gets it filled in —
    /// tracks in one batch, playlists one by one. A lookup that fails only
    /// leaves that entry without its title, never the page.
    pub async fn activities(&self, page: PageRequest) -> Result<Page<Notification>> {
        let me = self.my_user_id().await?;
        let drafts = self
            .page("/activities", &[], page, Kind::PrivateRead, |raw| {
                notification(raw, me)
            })
            .await?;
        Ok(Page {
            items: self.fill_in_notifications(drafts.items).await,
            next: drafts.next,
        })
    }

    async fn fill_in_notifications(&self, drafts: Vec<Draft>) -> Vec<Notification> {
        let mut track_ids = Vec::new();
        let mut playlist_ids = Vec::new();
        let mut seen = HashSet::new();
        for wanted in drafts.iter().filter_map(|draft| draft.wanted) {
            if !seen.insert(wanted) {
                continue;
            }
            match wanted {
                Wanted::Track(id) => track_ids.push(id),
                Wanted::Playlist(id) => playlist_ids.push(id),
            }
        }
        let mut found: HashMap<Wanted, TrackOrPlaylist> = HashMap::new();
        if !track_ids.is_empty() {
            match self.tracks(&track_ids).await {
                Ok(tracks) => found.extend(
                    tracks
                        .into_iter()
                        .map(|track| (Wanted::Track(track.id), TrackOrPlaylist::Track(track))),
                ),
                Err(error) => {
                    tracing::debug!(%error, "could not fill in the tracks notifications are about");
                }
            }
        }
        let playlists: Vec<Playlist> = stream::iter(playlist_ids)
            .map(|id| self.playlist_head(id))
            .buffer_unordered(PARALLEL_PLAYLISTS)
            .filter_map(|result| async move {
                result
                    .map_err(|error| {
                        tracing::debug!(%error, "could not fill in a playlist a notification is about");
                    })
                    .ok()
            })
            .collect()
            .await;
        found.extend(playlists.into_iter().map(|playlist| {
            (
                Wanted::Playlist(playlist.id),
                TrackOrPlaylist::Playlist(playlist),
            )
        }));
        drafts
            .into_iter()
            .map(|draft| {
                let mut notification = draft.notification;
                if notification.item.is_none() {
                    notification.item = draft.wanted.and_then(|wanted| found.get(&wanted).cloned());
                }
                notification
            })
            .collect()
    }

    /// A playlist's title, cover and owner, without filling in its tracks:
    /// all a notification needs to say what it is about.
    async fn playlist_head(&self, id: u64) -> Result<Playlist> {
        let url = self.api_url(&format!("/playlists/{id}"), &[]);
        let raw: raw::Playlist = self.get_json(url, Kind::Read).await?;
        Ok(Playlist::from_raw(raw))
    }
}
