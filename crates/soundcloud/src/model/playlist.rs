use std::collections::HashMap;

use serde::{Deserialize, Serialize};

use super::artwork::{is_default_avatar, playlist_artwork, track_artwork};
use super::tags::parse_tags;
use super::{Track, User, text};
use crate::raw;

/// How the URN of one of SoundCloud's own playlists begins.
const SYSTEM_URN: &str = "soundcloud:system-playlists:";

/// A playlist or an album — or one of SoundCloud's own playlists (genre
/// trends, stations, mixes), which has a URN and no number.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Playlist {
    /// `0` for one of SoundCloud's own playlists: those are named by `urn`
    /// alone (see [`Playlist::is_system`]).
    pub id: u64,
    /// `soundcloud:playlists:{id}`, or `soundcloud:system-playlists:…`.
    pub urn: String,
    pub title: String,
    pub permalink_url: Option<String>,
    /// Falls back to the first track's art, then to the owner's avatar.
    pub artwork_url: Option<String>,
    pub is_album: bool,
    /// The owner.
    pub user: Option<User>,
    pub track_count: u32,
    pub duration_ms: u64,
    pub private: bool,
    pub created_at: Option<String>,
    pub likes_count: Option<u64>,
    pub reposts_count: Option<u64>,
    pub description: Option<String>,
    pub genre: Option<String>,
    pub tags: Vec<String>,
    /// Up to four different artworks of its first tracks, for a 2×2 mosaic.
    /// Lists carry the first few tracks whole, so this costs no extra request.
    pub covers: Vec<String>,
    /// Every track, complete and in order — filled by `Client::playlist` and
    /// `Client::resolve` only. Lists leave it out to stay light; `track_count`
    /// still says how many there are.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tracks: Option<Vec<Track>>,
}

impl Playlist {
    /// The summary, without tracks: SoundCloud sends only the first few
    /// whole anyway.
    pub(crate) fn from_raw(raw: raw::Playlist) -> Self {
        Self::split(raw).0
    }

    /// The summary, and the track entries it came with (complete tracks and
    /// stubs, in order).
    pub(crate) fn split(mut raw: raw::Playlist) -> (Self, Vec<raw::Track>) {
        let entries = std::mem::take(&mut raw.tracks.0);
        let user = raw.user.map(User::from_raw);
        let artwork_url = playlist_artwork(
            text(raw.artwork_url),
            first_track_art(&entries),
            user.as_ref().and_then(|user| user.avatar_url.as_deref()),
        );
        let covers = mosaic(&entries);
        let playlist = Self {
            id: raw.id,
            urn: raw
                .urn
                .unwrap_or_else(|| format!("soundcloud:playlists:{}", raw.id)),
            title: raw.title.unwrap_or_default(),
            permalink_url: text(raw.permalink_url),
            artwork_url,
            is_album: raw.is_album.unwrap_or(false),
            user,
            track_count: raw.track_count.unwrap_or_default(),
            duration_ms: raw.duration.unwrap_or_default(),
            private: raw.sharing.as_deref() == Some("private"),
            created_at: text(raw.created_at),
            likes_count: raw.likes_count,
            reposts_count: raw.reposts_count,
            description: text(raw.description),
            genre: text(raw.genre),
            tags: raw.tag_list.as_deref().map(parse_tags).unwrap_or_default(),
            covers,
            tracks: None,
        };
        (playlist, entries)
    }

    /// One of SoundCloud's own playlists as a summary, without tracks; `None`
    /// for anything that is not named like one.
    pub(crate) fn from_system(raw: raw::SystemPlaylist) -> Option<Self> {
        Self::split_system(raw).map(|(playlist, _)| playlist)
    }

    /// One of SoundCloud's own playlists in the same shape as any other: `id`
    /// is `0`, the URN names it, and it counts the stubs it came with (they
    /// are all stubs). Its art is the one the website calculates when it has
    /// none of its own. `None` for anything that is not named like one.
    pub(crate) fn split_system(mut raw: raw::SystemPlaylist) -> Option<(Self, Vec<raw::Track>)> {
        let urn = text(raw.urn.take()).filter(|urn| is_system_urn(urn))?;
        let entries = std::mem::take(&mut raw.tracks.0);
        let user = raw.user.map(User::from_raw);
        let artwork_url = playlist_artwork(
            text(raw.artwork_url).or_else(|| text(raw.calculated_artwork_url)),
            first_track_art(&entries),
            user.as_ref().and_then(|user| user.avatar_url.as_deref()),
        );
        let playlist = Self {
            id: 0,
            urn,
            title: text(raw.title)
                .or_else(|| text(raw.short_title))
                .unwrap_or_default(),
            permalink_url: text(raw.permalink_url),
            artwork_url,
            is_album: false,
            user,
            track_count: u32::try_from(entries.len()).unwrap_or(u32::MAX),
            // Not sent; worked out once the tracks are filled in.
            duration_ms: 0,
            private: false,
            created_at: text(raw.last_updated),
            likes_count: raw.likes_count,
            reposts_count: None,
            description: text(raw.description),
            genre: None,
            tags: Vec::new(),
            covers: mosaic(&entries),
            tracks: None,
        };
        Some((playlist, entries))
    }

    /// One of SoundCloud's own playlists, opened by URN
    /// (`Client::system_playlist`) rather than by id.
    pub fn is_system(&self) -> bool {
        is_system_urn(&self.urn)
    }
}

pub(crate) fn is_system_urn(urn: &str) -> bool {
    urn.strip_prefix(SYSTEM_URN)
        .is_some_and(|rest| !rest.is_empty())
}

/// The first entry's own art, when it came whole enough to have some.
fn first_track_art(entries: &[raw::Track]) -> Option<&str> {
    entries
        .first()
        .and_then(|track| track.artwork_url.as_deref())
        .filter(|url| !url.trim().is_empty())
}

/// Covers in a playlist mosaic.
const MOSAIC: usize = 4;

/// The first different artworks among the complete entries, each falling back
/// to its uploader's avatar the way a track's own artwork does.
fn mosaic(entries: &[raw::Track]) -> Vec<String> {
    let mut covers: Vec<String> = Vec::with_capacity(MOSAIC);
    for entry in entries.iter().filter(|entry| entry.is_complete()) {
        let avatar = entry
            .user
            .as_ref()
            .and_then(|user| user.avatar_url.as_deref())
            .filter(|url| !url.trim().is_empty() && !is_default_avatar(url));
        let Some(cover) = track_artwork(text(entry.artwork_url.clone()), avatar) else {
            continue;
        };
        if !covers.contains(&cover) {
            covers.push(cover);
        }
        if covers.len() == MOSAIC {
            break;
        }
    }
    covers
}

/// Puts fetched tracks back in the playlist's order.
///
/// `/tracks?ids=` answers in its own order. A playlist can hold the same
/// track twice, and ids SoundCloud no longer returns (deleted, made private)
/// simply drop out.
pub(crate) fn restore_order(order: &[u64], fetched: Vec<Track>) -> Vec<Track> {
    let by_id: HashMap<u64, Track> = fetched.into_iter().map(|track| (track.id, track)).collect();
    order
        .iter()
        .filter_map(|id| by_id.get(id).cloned())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn track(id: u64) -> Track {
        Track::from_raw(
            serde_json::from_value(serde_json::json!({ "id": id, "title": format!("t{id}") }))
                .unwrap(),
        )
    }

    fn ids(tracks: &[Track]) -> Vec<u64> {
        tracks.iter().map(|t| t.id).collect()
    }

    #[test]
    fn restores_the_requested_order() {
        let fetched = vec![track(3), track(1), track(2)];
        assert_eq!(ids(&restore_order(&[1, 2, 3], fetched)), [1, 2, 3]);
    }

    #[test]
    fn keeps_repeats_and_drops_missing() {
        let fetched = vec![track(2), track(1)];
        assert_eq!(ids(&restore_order(&[1, 9, 2, 1], fetched)), [1, 2, 1]);
        assert!(restore_order(&[], vec![track(1)]).is_empty());
    }

    #[test]
    fn artwork_falls_back_to_first_track_then_owner() {
        let raw: raw::Playlist = serde_json::from_str(
            r#"{"id":5,"title":"p","artwork_url":null,
                "user":{"id":1,"username":"u","avatar_url":"https://i1.sndcdn.com/avatars-1-large.jpg"},
                "tracks":[{"id":10,"title":"a","artwork_url":"https://i1.sndcdn.com/artworks-10-large.jpg"},
                          {"id":11,"kind":"track","policy":"ALLOW"}]}"#,
        )
        .unwrap();
        let playlist = Playlist::from_raw(raw.clone());
        assert_eq!(
            playlist.artwork_url.as_deref(),
            Some("https://i1.sndcdn.com/artworks-10-large.jpg")
        );
        assert_eq!(playlist.urn, "soundcloud:playlists:5");
        assert_eq!(playlist.tracks, None);

        let mut bare = raw;
        bare.tracks.0.clear();
        let playlist = Playlist::from_raw(bare);
        assert_eq!(
            playlist.artwork_url.as_deref(),
            Some("https://i1.sndcdn.com/avatars-1-large.jpg")
        );
    }

    #[test]
    fn covers_are_the_first_different_artworks_of_complete_tracks() {
        let raw: raw::Playlist = serde_json::from_str(
            r#"{"id":5,"title":"p","tracks":[
                {"id":1,"title":"a","artwork_url":"https://i1.sndcdn.com/artworks-1-large.jpg"},
                {"id":2,"title":"b","artwork_url":"https://i1.sndcdn.com/artworks-1-large.jpg"},
                {"id":3,"title":"c","artwork_url":null,
                 "user":{"id":9,"username":"u","avatar_url":"https://i1.sndcdn.com/avatars-9-large.jpg"}},
                {"id":4,"title":"d","artwork_url":"",
                 "user":{"id":8,"username":"v","avatar_url":"https://a1.sndcdn.com/images/default_avatar_large.png"}},
                {"id":5,"kind":"track","policy":"ALLOW"},
                {"id":6,"title":"f","artwork_url":"https://i1.sndcdn.com/artworks-6-large.jpg"},
                {"id":7,"title":"g","artwork_url":"https://i1.sndcdn.com/artworks-7-large.jpg"},
                {"id":8,"title":"h","artwork_url":"https://i1.sndcdn.com/artworks-8-large.jpg"}
            ]}"#,
        )
        .unwrap();
        let playlist = Playlist::from_raw(raw);
        assert_eq!(
            playlist.covers,
            [
                "https://i1.sndcdn.com/artworks-1-large.jpg",
                "https://i1.sndcdn.com/avatars-9-large.jpg",
                "https://i1.sndcdn.com/artworks-6-large.jpg",
                "https://i1.sndcdn.com/artworks-7-large.jpg",
            ]
        );
        let bare: raw::Playlist = serde_json::from_str(r#"{"id":6,"title":"empty"}"#).unwrap();
        let json = serde_json::to_value(Playlist::from_raw(bare)).unwrap();
        assert_eq!(json["covers"], serde_json::json!([]));
    }

    #[test]
    fn system_playlists_take_the_same_shape() {
        // As `/mixed-selections` and `/system-playlists/{urn}` sent one (2026-11).
        let raw: raw::SystemPlaylist = serde_json::from_str(
            r#"{"urn":"soundcloud:system-playlists:trending-by-genre:trap",
                "id":"soundcloud:system-playlists:trending-by-genre:trap",
                "kind":"system-playlist","title":"Trap","short_title":"Trap",
                "description":"Trending tracks in Trap","short_description":"Trending",
                "permalink_url":"https://soundcloud.com/discover/sets/trending-by-genre:trap",
                "artwork_url":null,
                "calculated_artwork_url":"https://i1.sndcdn.com/artworks-jrvIRzVaug2O-0-large.jpg",
                "likes_count":2185,"last_updated":null,"is_public":true,
                "user":{"id":193,"username":"SoundCloud","verified":true},
                "tracks":[{"id":2429028426,"kind":"track","policy":"MONETIZE"},
                          {"id":2433254058,"kind":"track","policy":"MONETIZE"}]}"#,
        )
        .unwrap();
        let (playlist, entries) = Playlist::split_system(raw).unwrap();
        assert_eq!(playlist.id, 0);
        assert_eq!(
            playlist.urn,
            "soundcloud:system-playlists:trending-by-genre:trap"
        );
        assert!(playlist.is_system());
        assert_eq!(playlist.title, "Trap");
        assert_eq!(
            playlist.artwork_url.as_deref(),
            Some("https://i1.sndcdn.com/artworks-jrvIRzVaug2O-0-large.jpg")
        );
        assert_eq!(playlist.track_count, 2);
        assert_eq!(playlist.user.as_ref().unwrap().username, "SoundCloud");
        assert!(playlist.covers.is_empty(), "stubs have no art");
        assert_eq!(entries.len(), 2);
        assert!(entries.iter().all(|entry| !entry.is_complete()));

        let json = serde_json::to_value(&playlist).unwrap();
        assert_eq!(json["id"], 0);
        assert!(json.get("tracks").is_none());
    }

    #[test]
    fn only_system_urns_make_system_playlists() {
        for urn in [
            r#""soundcloud:playlists:5""#,
            r#""soundcloud:system-playlists:""#,
            r#""""#,
            "null",
        ] {
            let raw: raw::SystemPlaylist =
                serde_json::from_str(&format!(r#"{{"urn":{urn},"title":"x"}}"#)).unwrap();
            assert!(Playlist::from_system(raw).is_none(), "{urn}");
        }
        let short: raw::SystemPlaylist = serde_json::from_str(
            r#"{"urn":"soundcloud:system-playlists:weekly:1","title":"","short_title":"Weekly"}"#,
        )
        .unwrap();
        assert_eq!(Playlist::from_system(short).unwrap().title, "Weekly");

        let regular: raw::Playlist = serde_json::from_str(r#"{"id":5,"title":"p"}"#).unwrap();
        assert!(!Playlist::from_raw(regular).is_system());
    }

    #[test]
    fn summaries_serialize_without_tracks() {
        let raw: raw::Playlist =
            serde_json::from_str(r#"{"id":5,"title":"p","is_album":true}"#).unwrap();
        let json = serde_json::to_value(Playlist::from_raw(raw)).unwrap();
        assert!(json.get("tracks").is_none());
        assert_eq!(json["isAlbum"], true);
    }
}
