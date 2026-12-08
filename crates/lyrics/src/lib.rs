//! Song lyrics from LRCLIB (lrclib.net): free, open, no key — and the only
//! place besides SoundCloud the app talks to. Lyrics are looked up by the
//! track's real name (see the frontend's `features/names`), first exactly
//! (artist, title and length), then by search, keeping a match only when
//! its length is close: a different version's lyrics would be out of time.
//! Failing that, the same song at another length (a «slowed» or «sped up»
//! upload) is returned too, with its own length, so the window can stretch
//! the lines to fit.
//!
//! Only the artist's and the song's names and the length are sent, and the
//! app introduces itself without anything about the person using it.

#![forbid(unsafe_code)]

use std::time::Duration;

use serde::{Deserialize, Serialize};
use url::Url;

const BASE: &str = "https://lrclib.net";
const USER_AGENT: &str = "Cloudify (desktop music player)";
const TIMEOUT: Duration = Duration::from_secs(15);
/// A found song this much longer or shorter is another version.
const CLOSE_SECONDS: f64 = 4.0;
/// The slowest and the fastest version of a song the lines can still be stretched to.
const FIT_RATIOS: std::ops::RangeInclusive<f64> = 0.5..=2.0;

/// Lyrics as LRCLIB has them. Mirrored by `Lyrics` in `src/api/lyrics.ts`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Lyrics {
    /// LRC: `[mm:ss.xx] line`, when LRCLIB has them in time.
    pub synced: Option<String>,
    pub plain: Option<String>,
    /// The song has no words.
    pub instrumental: bool,
    /// How LRCLIB names what it found, to say what was matched.
    pub artist: String,
    pub title: String,
    /// Seconds.
    pub duration: f64,
}

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("LRCLIB could not be reached: {0}")]
    Network(String),
    #[error("LRCLIB answered {0}")]
    Status(u16),
    #[error("LRCLIB answered in a shape this app does not read: {0}")]
    Decode(String),
}

pub type Result<T> = std::result::Result<T, Error>;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Found {
    #[serde(default)]
    track_name: Option<String>,
    #[serde(default)]
    artist_name: Option<String>,
    #[serde(default)]
    duration: Option<f64>,
    #[serde(default)]
    instrumental: Option<bool>,
    #[serde(default)]
    plain_lyrics: Option<String>,
    #[serde(default)]
    synced_lyrics: Option<String>,
}

impl Found {
    fn into_lyrics(self) -> Option<Lyrics> {
        let synced = self.synced_lyrics.filter(|text| !text.trim().is_empty());
        let plain = self.plain_lyrics.filter(|text| !text.trim().is_empty());
        let instrumental = self.instrumental.unwrap_or(false);
        if synced.is_none() && plain.is_none() && !instrumental {
            return None;
        }
        Some(Lyrics {
            synced,
            plain,
            instrumental,
            artist: self.artist_name.unwrap_or_default(),
            title: self.track_name.unwrap_or_default(),
            duration: self.duration.unwrap_or_default(),
        })
    }
}

#[derive(Clone)]
pub struct Client {
    http: reqwest::Client,
    base: Url,
}

impl Client {
    pub fn new() -> Result<Self> {
        Self::with_base(BASE)
    }

    /// A client for another server (tests).
    pub fn with_base(base: &str) -> Result<Self> {
        let http = reqwest::Client::builder()
            .user_agent(USER_AGENT)
            .timeout(TIMEOUT)
            .build()
            .map_err(|error| Error::Network(error.to_string()))?;
        let base = Url::parse(base).map_err(|error| Error::Decode(error.to_string()))?;
        Ok(Self { http, base })
    }

    /// The song's lyrics: an exact match first, then the closest search
    /// result of about the same length; `None` when LRCLIB has nothing that fits.
    pub async fn find(&self, artist: &str, title: &str, seconds: f64) -> Result<Option<Lyrics>> {
        let exact = self
            .get(
                "/api/get",
                &[
                    ("artist_name", artist),
                    ("track_name", title),
                    ("duration", &format!("{}", seconds.round() as i64)),
                ],
            )
            .await?;
        if let Some(text) = exact {
            let found: Found =
                serde_json::from_str(&text).map_err(|error| Error::Decode(error.to_string()))?;
            if let Some(lyrics) = found.into_lyrics() {
                return Ok(Some(lyrics));
            }
        }
        let mut other_length: Option<Lyrics> = None;
        for query in [
            vec![("artist_name", artist), ("track_name", title)],
            vec![("q", &*format!("{artist} {title}"))],
        ] {
            let Some(text) = self.get("/api/search", &query).await? else {
                continue;
            };
            let found: Vec<Found> =
                serde_json::from_str(&text).map_err(|error| Error::Decode(error.to_string()))?;
            let found: Vec<Lyrics> = found.into_iter().filter_map(Found::into_lyrics).collect();
            if let Some(lyrics) = closest(&found, seconds) {
                return Ok(Some(lyrics));
            }
            if let Some(lyrics) = stretchable(&found, artist, title, seconds) {
                let better = other_length
                    .as_ref()
                    .is_none_or(|kept| fit_rank(&lyrics, seconds) < fit_rank(kept, seconds));
                if better {
                    other_length = Some(lyrics);
                }
            }
        }
        Ok(other_length)
    }

    /// The body, or `None` for a 404.
    async fn get(&self, path: &str, query: &[(&str, &str)]) -> Result<Option<String>> {
        let mut url = self.base.clone();
        url.set_path(path);
        url.query_pairs_mut().extend_pairs(query);
        let response = self
            .http
            .get(url)
            .send()
            .await
            .map_err(|error| Error::Network(error.without_url().to_string()))?;
        let status = response.status();
        if status.as_u16() == 404 {
            return Ok(None);
        }
        if !status.is_success() {
            return Err(Error::Status(status.as_u16()));
        }
        response
            .text()
            .await
            .map(Some)
            .map_err(|error| Error::Network(error.without_url().to_string()))
    }
}

/// Of the search results about as long as the track, the best: synced lyrics
/// before plain ones, then the closest length.
fn closest(found: &[Lyrics], seconds: f64) -> Option<Lyrics> {
    found
        .iter()
        .filter(|lyrics| (lyrics.duration - seconds).abs() <= CLOSE_SECONDS)
        .min_by_key(|lyrics| {
            (
                lyrics.synced.is_none(),
                ((lyrics.duration - seconds).abs() * 1000.0) as i64,
            )
        })
        .cloned()
}

/// Lower is better: synced before plain, then the length nearest the track's.
fn fit_rank(lyrics: &Lyrics, seconds: f64) -> (bool, i64) {
    let ratio = if lyrics.duration > 0.0 {
        seconds / lyrics.duration
    } else {
        1.0
    };
    (
        lyrics.synced.is_none(),
        (ratio.ln().abs() * 1_000_000.0) as i64,
    )
}

/// Letters and digits only, lower case: «Вязки (Slowed)» and «вязки slowed» meet.
fn plain_name(text: &str) -> String {
    text.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}

/// Of the results of the same song (names alike) at a length the lines can be
/// stretched to, the best: the version a «slowed» or «sped up» upload is made from.
fn stretchable(found: &[Lyrics], artist: &str, title: &str, seconds: f64) -> Option<Lyrics> {
    let (artist, title) = (plain_name(artist), plain_name(title));
    let alike =
        |a: &str, b: &str| !a.is_empty() && !b.is_empty() && (a.contains(b) || b.contains(a));
    found
        .iter()
        .filter(|lyrics| lyrics.duration > 0.0 && FIT_RATIOS.contains(&(seconds / lyrics.duration)))
        .filter(|lyrics| {
            alike(&plain_name(&lyrics.artist), &artist) && alike(&plain_name(&lyrics.title), &title)
        })
        .min_by_key(|lyrics| fit_rank(lyrics, seconds))
        .cloned()
}

#[cfg(test)]
mod tests {
    use super::*;
    use wiremock::matchers::{method, path, query_param};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    fn found(name: &str, duration: f64, synced: bool) -> serde_json::Value {
        serde_json::json!({
            "trackName": name, "artistName": "Баста", "duration": duration, "instrumental": false,
            "plainLyrics": "строка", "syncedLyrics": if synced { "[00:01.00] строка" } else { "" }
        })
    }

    #[tokio::test]
    async fn an_exact_match_comes_first() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/get"))
            .and(query_param("artist_name", "Баста"))
            .and(query_param("track_name", "Вязки"))
            .and(query_param("duration", "329"))
            .respond_with(ResponseTemplate::new(200).set_body_json(found("Вязки", 328.9, true)))
            .mount(&server)
            .await;
        let client = Client::with_base(&server.uri()).unwrap();
        let lyrics = client
            .find("Баста", "Вязки", 328.86)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(lyrics.title, "Вязки");
        assert_eq!(lyrics.synced.as_deref(), Some("[00:01.00] строка"));
    }

    #[tokio::test]
    async fn a_search_keeps_only_about_the_same_length() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/get"))
            .respond_with(ResponseTemplate::new(404))
            .mount(&server)
            .await;
        Mock::given(method("GET"))
            .and(path("/api/search"))
            .and(query_param("track_name", "Вязки"))
            .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!([
                found("Вязки (slowed)", 410.0, true),
                found("Вязки", 330.0, false),
                found("Вязки", 331.5, true),
            ])))
            .mount(&server)
            .await;
        let client = Client::with_base(&server.uri()).unwrap();
        let lyrics = client.find("Баста", "Вязки", 329.0).await.unwrap().unwrap();
        // Synced wins over a closer plain one; the slowed version is another length.
        assert!(lyrics.synced.is_some());
        assert!((lyrics.duration - 331.5).abs() < 1e-9);
    }

    #[tokio::test]
    async fn nothing_that_fits_is_none() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/get"))
            .respond_with(ResponseTemplate::new(404))
            .mount(&server)
            .await;
        Mock::given(method("GET"))
            .and(path("/api/search"))
            .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!([
                found("Вязки", 100.0, true),
                found("Другая песня", 200.0, true),
            ])))
            .mount(&server)
            .await;
        let client = Client::with_base(&server.uri()).unwrap();
        assert_eq!(client.find("Баста", "Вязки", 329.0).await.unwrap(), None);
    }

    #[tokio::test]
    async fn the_same_song_at_another_length_comes_back_to_be_stretched() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/get"))
            .respond_with(ResponseTemplate::new(404))
            .mount(&server)
            .await;
        Mock::given(method("GET"))
            .and(path("/api/search"))
            .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!([
                found("Вязки", 200.0, true),
                found("Вязки", 330.0, false),
                found("Вязки", 340.0, true),
                found("Другая песня", 250.0, true),
            ])))
            .mount(&server)
            .await;
        let client = Client::with_base(&server.uri()).unwrap();
        // A slowed upload of 410 s: the 340 s timed lines, to be stretched by the window.
        let lyrics = client.find("Баста", "Вязки", 410.0).await.unwrap().unwrap();
        assert!(lyrics.synced.is_some());
        assert!((lyrics.duration - 340.0).abs() < 1e-9);
    }

    #[tokio::test]
    async fn a_refusal_is_an_error() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .respond_with(ResponseTemplate::new(500))
            .mount(&server)
            .await;
        let client = Client::with_base(&server.uri()).unwrap();
        assert!(matches!(
            client.find("a", "b", 100.0).await,
            Err(Error::Status(500))
        ));
    }
}
