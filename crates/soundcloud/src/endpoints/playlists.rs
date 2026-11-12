use crate::client::Client;
use crate::error::{Error, Result};
use crate::http::Kind;
use crate::model::{Playlist, Track, is_system_urn, restore_order};
use crate::raw;

/// The longest system playlist URN accepted; real ones are under 80 characters.
const MAX_URN: usize = 200;

impl Client {
    /// A playlist or album with every track, complete and in order.
    pub async fn playlist(&self, id: u64) -> Result<Playlist> {
        let url = self.api_url(&format!("/playlists/{id}"), &[("representation", "full")]);
        let raw: raw::Playlist = self.get_json(url, Kind::Read).await?;
        self.hydrate(raw).await
    }

    /// One of SoundCloud's own playlists — a genre's trends from the home
    /// page, a station, a mix — with every track, complete and in order. They
    /// have no number, so they are opened by URN
    /// (`soundcloud:system-playlists:trending-by-genre:house`), the way the
    /// website opens them.
    ///
    /// The URN travels through the frontend, so it is checked before it goes
    /// into a path: SoundCloud's prefix, then only letters, digits, `-`, `_`
    /// and `:`.
    pub async fn system_playlist(&self, urn: &str) -> Result<Playlist> {
        if !is_safe_system_urn(urn) {
            return Err(Error::invalid(
                "not the URN of a SoundCloud system playlist",
            ));
        }
        let url = self.api_url(&format!("/system-playlists/{urn}"), &[]);
        let raw: raw::SystemPlaylist = self.get_json(url, Kind::Read).await?;
        let (mut playlist, entries) = Playlist::split_system(raw)
            .ok_or_else(|| Error::Decode("/system-playlists: a reply without its URN".into()))?;
        playlist = self.fill_in(playlist, entries).await?;
        // SoundCloud does not say how long it plays; the tracks do.
        playlist.duration_ms = playlist
            .tracks
            .iter()
            .flatten()
            .map(|track| track.full_duration_ms)
            .sum();
        Ok(playlist)
    }

    /// Only the first few tracks of a playlist arrive whole (5 of 479 in one
    /// measurement); the rest are stubs. Fills those in with `/tracks?ids=`
    /// and puts everything back in the playlist's order.
    pub(crate) async fn hydrate(&self, raw: raw::Playlist) -> Result<Playlist> {
        let (playlist, entries) = Playlist::split(raw);
        self.fill_in(playlist, entries).await
    }

    /// Gives `playlist` its tracks: the complete `entries` as they are, the
    /// stubs fetched, all in the entries' order.
    async fn fill_in(&self, mut playlist: Playlist, entries: Vec<raw::Track>) -> Result<Playlist> {
        let order: Vec<u64> = entries.iter().map(|track| track.id).collect();
        let (complete, stubs): (Vec<raw::Track>, Vec<raw::Track>) =
            entries.into_iter().partition(raw::Track::is_complete);

        let mut tracks: Vec<Track> = complete.into_iter().map(Track::from_raw).collect();
        if !stubs.is_empty() {
            let ids: Vec<u64> = stubs.iter().map(|track| track.id).collect();
            tracks.extend(self.tracks(&ids).await?);
        }
        playlist.tracks = Some(restore_order(&order, tracks));
        Ok(playlist)
    }
}

/// A system playlist URN that can go into a path as it is: nothing in it can
/// lead the request to another route.
fn is_safe_system_urn(urn: &str) -> bool {
    urn.len() <= MAX_URN
        && is_system_urn(urn)
        && urn
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b':'))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_system_urns_go_into_a_path() {
        for urn in [
            "soundcloud:system-playlists:trending-by-genre:house",
            "soundcloud:system-playlists:trending-by-genre:r-n-b",
            "soundcloud:system-playlists:artist-stations:183",
            "soundcloud:system-playlists:weekly:soundcloud:users:1_2",
        ] {
            assert!(is_safe_system_urn(urn), "{urn}");
        }
        for urn in [
            "",
            "soundcloud:system-playlists:",
            "soundcloud:playlists:5",
            "soundcloud:system-playlists:../../me",
            "soundcloud:system-playlists:x/y",
            "soundcloud:system-playlists:x?client_id=1",
            "soundcloud:system-playlists:x#y",
            "soundcloud:system-playlists:x y",
            "soundcloud:system-playlists:%2e%2e",
            "soundcloud:system-playlists:жанр",
            &format!("soundcloud:system-playlists:{}", "a".repeat(200)),
        ] {
            assert!(!is_safe_system_urn(urn), "{urn}");
        }
    }
}
