//! Ways in that are not a search: radio stations, the home page and the
//! newest tracks of a genre or tag.

use crate::client::Client;
use crate::error::{Error, Result};
use crate::http::Kind;
use crate::model::{Selection, Track, selection};
use crate::paging::{Page, PageRequest, clamp_limit};
use crate::raw;

/// The longest genre or tag sent; SoundCloud's own are a few words.
const MAX_TAG: usize = 100;

/// A genre or tag as SoundCloud matches it: trimmed, lowercase (its search
/// finds nothing for `House` but 7 million for `house`), and one that can
/// only ever be a single path segment or a query value.
pub(crate) fn clean_tag(tag: &str) -> Result<String> {
    let tag = tag.trim().to_lowercase();
    if tag.is_empty() {
        return Err(Error::invalid("the genre is empty"));
    }
    if tag.chars().count() > MAX_TAG
        || tag == "."
        || tag == ".."
        || tag.chars().any(char::is_control)
    {
        return Err(Error::invalid(format!("not a genre: {tag:?}")));
    }
    Ok(tag)
}

impl Client {
    /// Radio from a track: about fifty tracks like it.
    pub async fn track_station(&self, track_id: u64, limit: u32) -> Result<Vec<Track>> {
        self.station(&format!("soundcloud:track-stations:{track_id}"), limit)
            .await
    }

    /// Radio from an artist.
    pub async fn artist_station(&self, user_id: u64, limit: u32) -> Result<Vec<Track>> {
        self.station(&format!("soundcloud:artist-stations:{user_id}"), limit)
            .await
    }

    /// Only the station's `/tracks` exists (the station object itself is a
    /// 404), it never pages, and it ignores `limit` — so the cut is made here.
    async fn station(&self, urn: &str, limit: u32) -> Result<Vec<Track>> {
        let limit = clamp_limit(Some(limit));
        let url = self.api_url(
            &format!("/stations/{urn}/tracks"),
            &[("limit", &limit.to_string())],
        );
        let raw: raw::Collection<raw::Track> = self.get_json(url, Kind::Read).await?;
        Ok(raw
            .collection
            .0
            .into_iter()
            .take(limit as usize)
            .map(Track::from_raw)
            .collect())
    }

    /// The website's home page: rows such as "Curated by SoundCloud" (of
    /// playlists) and "Trending by genre" (of SoundCloud's own playlists,
    /// opened with [`Client::system_playlist`]). Whatever else a row holds is
    /// left out. Each row comes whole; `limit` changed nothing in 2026-11.
    pub async fn mixed_selections(&self, limit: u32) -> Result<Vec<Selection>> {
        let limit = clamp_limit(Some(limit)).to_string();
        let url = self.api_url("/mixed-selections", &[("limit", &limit)]);
        let raw: raw::Collection<raw::Selection> = self.get_json(url, Kind::Read).await?;
        Ok(raw.collection.0.into_iter().filter_map(selection).collect())
    }

    /// The newest tracks of a genre or tag, newest first, cursor-paged: what
    /// the website's tag page lists as "recent". It matches the genre or any
    /// tag (`house` brings «Deep House» too), in any case and in any script.
    pub async fn recent_tracks(&self, tag: &str, page: PageRequest) -> Result<Page<Track>> {
        let url = match page.cursor {
            Some(cursor) => cursor.to_url(&self.inner.api_base)?,
            None => {
                let tag = clean_tag(tag)?;
                let limit = clamp_limit(page.limit).to_string();
                let mut url = self.api_url(
                    "/recent-tracks",
                    &[("linked_partitioning", "1"), ("limit", limit.as_str())],
                );
                // One segment, whatever it holds: `/` and `%` are escaped, not followed.
                url.path_segments_mut()
                    .map_err(|()| Error::invalid("the API address has no path"))?
                    .push(&tag);
                url
            }
        };
        let raw: raw::Collection<raw::Track> = self.get_json(url, Kind::Read).await?;
        Ok(self.finish_page(raw, |raw| Some(Track::from_raw(raw))))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tags_are_trimmed_and_lowercased() {
        assert_eq!(clean_tag("  Deep House ").unwrap(), "deep house");
        assert_eq!(clean_tag("R&B & Soul").unwrap(), "r&b & soul");
        assert_eq!(clean_tag("Русский рэп").unwrap(), "русский рэп");
    }

    #[test]
    fn odd_tags_are_refused() {
        for bad in ["", "   ", ".", "..", "a\nb", &"x".repeat(MAX_TAG + 1)] {
            let err = clean_tag(bad).unwrap_err();
            assert_eq!(err.kind(), crate::ErrorKind::InvalidInput, "{bad:?}");
        }
    }
}
