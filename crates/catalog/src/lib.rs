//! The original of a re-upload: «Вязки» by Баста, with its real spelling and
//! cover, found in the public catalogs of iTunes, Deezer and MusicBrainz. The
//! lookup is asked for only when the person turns it on, and sends nothing but
//! the artist's and the song's names (the artist may be unknown) — the app
//! introduces itself without anything about the person using it.
//!
//! A song is accepted only when the title is alike, the artist is alike when
//! it is known, and the length is within a few seconds: a «slowed» upload or
//! another song of the same name finds nothing rather than something wrong.

#![forbid(unsafe_code)]

use std::time::Duration;

use serde::{Deserialize, Serialize};
use url::Url;

const ITUNES: &str = "https://itunes.apple.com";
const DEEZER: &str = "https://api.deezer.com";
const MUSICBRAINZ: &str = "https://musicbrainz.org";
const USER_AGENT: &str = "Cloudify (desktop music player)";
const TIMEOUT: Duration = Duration::from_secs(15);
/// A found song this much longer or shorter is another recording.
const CLOSE_SECONDS: f64 = 4.0;
/// Within this, with no artist to go by, a title alone is trusted by the app.
const SURE_SECONDS: f64 = 1.5;
/// From this on a source's answer is taken without asking the next one.
const GOOD: f64 = 0.8;

/// A song as the catalogs name it. Mirrored by `Original` in `src/api/catalog.ts`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Original {
    pub artist: String,
    pub title: String,
    pub album: Option<String>,
    /// A picture of the cover, large.
    pub cover: Option<String>,
    /// Which catalog said so: «iTunes», «Deezer» or «MusicBrainz».
    pub source: String,
    /// 0..1: how sure the match is (see `score`).
    pub confidence: f64,
}

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("{0} could not be reached: {1}")]
    Network(&'static str, String),
    #[error("{0} answered {1}")]
    Status(&'static str, u16),
    #[error("{0} answered in a shape this app does not read: {1}")]
    Decode(&'static str, String),
}

pub type Result<T> = std::result::Result<T, Error>;

/// One song a catalog offered, before it is judged.
struct Candidate {
    artist: String,
    title: String,
    album: Option<String>,
    cover: Option<String>,
    /// Seconds; `None` when the catalog does not say.
    seconds: Option<f64>,
}

#[derive(Clone)]
pub struct Client {
    http: reqwest::Client,
    itunes: Url,
    deezer: Url,
    musicbrainz: Url,
}

impl Client {
    pub fn new() -> Result<Self> {
        Self::with_bases(ITUNES, DEEZER, MUSICBRAINZ)
    }

    /// A client for other servers (tests).
    pub fn with_bases(itunes: &str, deezer: &str, musicbrainz: &str) -> Result<Self> {
        let http = reqwest::Client::builder()
            .user_agent(USER_AGENT)
            .timeout(TIMEOUT)
            .build()
            .map_err(|error| Error::Network("catalog", error.to_string()))?;
        let url = |base: &str| {
            Url::parse(base).map_err(|error| Error::Decode("catalog", error.to_string()))
        };
        Ok(Self {
            http,
            itunes: url(itunes)?,
            deezer: url(deezer)?,
            musicbrainz: url(musicbrainz)?,
        })
    }

    /// The original of the song: iTunes first, then Deezer, then MusicBrainz,
    /// stopping at the first that is sure. `artist` is empty when the upload
    /// does not say who sings it. `None` when no catalog has a song that fits;
    /// an error only when no catalog could be asked at all.
    pub async fn find(&self, artist: &str, title: &str, seconds: f64) -> Result<Option<Original>> {
        let artist = artist.trim();
        let mut best: Option<Original> = None;
        let mut answered = false;
        let mut failure = None;
        for source in ["iTunes", "Deezer", "MusicBrainz"] {
            let asked = match source {
                "iTunes" => self.itunes(artist, title).await,
                "Deezer" => self.deezer(artist, title).await,
                _ => self.musicbrainz(artist, title).await,
            };
            let candidates = match asked {
                Ok(candidates) => {
                    answered = true;
                    candidates
                }
                Err(error) => {
                    failure.get_or_insert(error);
                    continue;
                }
            };
            if let Some(found) = pick(candidates, artist, title, seconds, source) {
                if found.confidence >= GOOD {
                    return Ok(Some(found));
                }
                if best
                    .as_ref()
                    .is_none_or(|kept| found.confidence > kept.confidence)
                {
                    best = Some(found);
                }
            }
        }
        match (best, answered, failure) {
            (Some(found), _, _) => Ok(Some(found)),
            (None, false, Some(error)) => Err(error),
            _ => Ok(None),
        }
    }

    async fn get(&self, source: &'static str, url: Url) -> Result<String> {
        let response = self
            .http
            .get(url)
            .send()
            .await
            .map_err(|error| Error::Network(source, error.without_url().to_string()))?;
        let status = response.status();
        if !status.is_success() {
            return Err(Error::Status(source, status.as_u16()));
        }
        response
            .text()
            .await
            .map_err(|error| Error::Network(source, error.without_url().to_string()))
    }

    async fn itunes(&self, artist: &str, title: &str) -> Result<Vec<Candidate>> {
        #[derive(Deserialize)]
        #[serde(rename_all = "camelCase")]
        struct Reply {
            #[serde(default)]
            results: Vec<Song>,
        }
        #[derive(Deserialize)]
        #[serde(rename_all = "camelCase")]
        struct Song {
            track_name: Option<String>,
            artist_name: Option<String>,
            collection_name: Option<String>,
            artwork_url100: Option<String>,
            track_time_millis: Option<f64>,
        }
        let term = format!("{artist} {title}");
        let mut url = self.itunes.clone();
        url.set_path("/search");
        url.query_pairs_mut()
            .append_pair("term", term.trim())
            .append_pair("media", "music")
            .append_pair("entity", "song")
            .append_pair("limit", "10");
        let text = self.get("iTunes", url).await?;
        let reply: Reply = serde_json::from_str(&text)
            .map_err(|error| Error::Decode("iTunes", error.to_string()))?;
        Ok(reply
            .results
            .into_iter()
            .filter_map(|song| {
                Some(Candidate {
                    artist: song.artist_name?,
                    title: song.track_name?,
                    album: song.collection_name,
                    // The picture's size is in its address.
                    cover: song
                        .artwork_url100
                        .map(|url| url.replace("100x100bb", "600x600bb")),
                    seconds: song.track_time_millis.map(|ms| ms / 1000.0),
                })
            })
            .collect())
    }

    async fn deezer(&self, artist: &str, title: &str) -> Result<Vec<Candidate>> {
        #[derive(Deserialize)]
        struct Reply {
            #[serde(default)]
            data: Vec<Song>,
        }
        #[derive(Deserialize)]
        struct Song {
            title: Option<String>,
            duration: Option<f64>,
            artist: Option<Named>,
            album: Option<Album>,
        }
        #[derive(Deserialize)]
        struct Named {
            name: Option<String>,
        }
        #[derive(Deserialize)]
        struct Album {
            title: Option<String>,
            cover_xl: Option<String>,
        }
        let query = if artist.is_empty() {
            format!("track:\"{}\"", title.replace('"', " "))
        } else {
            format!(
                "artist:\"{}\" track:\"{}\"",
                artist.replace('"', " "),
                title.replace('"', " ")
            )
        };
        let mut url = self.deezer.clone();
        url.set_path("/search");
        url.query_pairs_mut()
            .append_pair("q", &query)
            .append_pair("limit", "10");
        let text = self.get("Deezer", url).await?;
        let reply: Reply = serde_json::from_str(&text)
            .map_err(|error| Error::Decode("Deezer", error.to_string()))?;
        Ok(reply
            .data
            .into_iter()
            .filter_map(|song| {
                let album = song.album;
                Some(Candidate {
                    artist: song.artist?.name?,
                    title: song.title?,
                    album: album.as_ref().and_then(|album| album.title.clone()),
                    cover: album.and_then(|album| album.cover_xl),
                    seconds: song.duration,
                })
            })
            .collect())
    }

    async fn musicbrainz(&self, artist: &str, title: &str) -> Result<Vec<Candidate>> {
        #[derive(Deserialize)]
        struct Reply {
            #[serde(default)]
            recordings: Vec<Recording>,
        }
        #[derive(Deserialize)]
        struct Recording {
            title: Option<String>,
            length: Option<f64>,
            #[serde(default, rename = "artist-credit")]
            artist_credit: Vec<Credit>,
            #[serde(default)]
            releases: Vec<Release>,
        }
        #[derive(Deserialize)]
        struct Credit {
            name: Option<String>,
        }
        #[derive(Deserialize)]
        struct Release {
            title: Option<String>,
        }
        let lucene = |text: &str| text.replace(['"', '\\'], " ");
        let query = if artist.is_empty() {
            format!("recording:\"{}\"", lucene(title))
        } else {
            format!(
                "recording:\"{}\" AND artist:\"{}\"",
                lucene(title),
                lucene(artist)
            )
        };
        let mut url = self.musicbrainz.clone();
        url.set_path("/ws/2/recording");
        url.query_pairs_mut()
            .append_pair("query", &query)
            .append_pair("fmt", "json")
            .append_pair("limit", "10");
        let text = self.get("MusicBrainz", url).await?;
        let reply: Reply = serde_json::from_str(&text)
            .map_err(|error| Error::Decode("MusicBrainz", error.to_string()))?;
        Ok(reply
            .recordings
            .into_iter()
            .filter_map(|recording| {
                let artist = recording
                    .artist_credit
                    .into_iter()
                    .filter_map(|credit| credit.name)
                    .collect::<Vec<_>>()
                    .join(", ");
                if artist.is_empty() {
                    return None;
                }
                Some(Candidate {
                    artist,
                    title: recording.title?,
                    album: recording
                        .releases
                        .into_iter()
                        .find_map(|release| release.title),
                    // Pictures need a second service (the Cover Art Archive): names only.
                    cover: None,
                    seconds: recording.length.map(|ms| ms / 1000.0),
                })
            })
            .collect())
    }
}

/// Letters and digits only, lower case: «Вязки!» and «вязки» meet.
fn plain(text: &str) -> String {
    text.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}

fn alike(a: &str, b: &str) -> bool {
    !a.is_empty() && !b.is_empty() && (a.contains(b) || b.contains(a))
}

/// How sure a candidate is the asked-for song; `None` when it is not it.
/// 0.95: artist alike, title the same, length close. 0.85: artist alike, title
/// only contained. 0.8: no artist known, title the same, length within a
/// second and a half. 0.7: the same, within four.
fn score(candidate: &Candidate, artist: &str, title: &str, seconds: f64) -> Option<f64> {
    let gap = (candidate.seconds? - seconds).abs();
    if gap > CLOSE_SECONDS {
        return None;
    }
    let (found_title, asked_title) = (plain(&candidate.title), plain(title));
    let same_title = !asked_title.is_empty() && found_title == asked_title;
    if !same_title && !alike(&found_title, &asked_title) {
        return None;
    }
    let asked_artist = plain(artist);
    if asked_artist.is_empty() {
        return same_title.then_some(if gap <= SURE_SECONDS { 0.8 } else { 0.7 });
    }
    if !alike(&plain(&candidate.artist), &asked_artist) {
        return None;
    }
    Some(if same_title { 0.95 } else { 0.85 })
}

/// The best candidate that fits, by sureness and then by how near its length is.
fn pick(
    candidates: Vec<Candidate>,
    artist: &str,
    title: &str,
    seconds: f64,
    source: &str,
) -> Option<Original> {
    candidates
        .into_iter()
        .filter_map(|candidate| {
            let confidence = score(&candidate, artist, title, seconds)?;
            let gap = (candidate.seconds.unwrap_or(seconds) - seconds).abs();
            Some((confidence, gap, candidate))
        })
        .max_by(|a, b| a.0.total_cmp(&b.0).then_with(|| b.1.total_cmp(&a.1)))
        .map(|(confidence, _, candidate)| Original {
            artist: candidate.artist,
            title: candidate.title,
            album: candidate.album,
            cover: candidate.cover,
            source: source.to_string(),
            confidence,
        })
}

#[cfg(test)]
mod tests {
    use super::*;
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    fn itunes(songs: serde_json::Value) -> serde_json::Value {
        serde_json::json!({ "resultCount": 1, "results": songs })
    }

    fn song(artist: &str, title: &str, seconds: f64) -> serde_json::Value {
        serde_json::json!({
            "trackName": title, "artistName": artist, "collectionName": "Альбом",
            "artworkUrl100": "https://cdn.example/a/100x100bb.jpg",
            "trackTimeMillis": seconds * 1000.0
        })
    }

    async fn silent(server: &MockServer, route: &str) {
        Mock::given(method("GET"))
            .and(path(route))
            .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!({})))
            .mount(server)
            .await;
    }

    fn client(server: &MockServer) -> Client {
        let base = server.uri();
        Client::with_bases(&base, &base, &base).unwrap()
    }

    #[tokio::test]
    async fn a_sure_itunes_match_is_taken_with_a_big_cover() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/search"))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(itunes(serde_json::json!([
                    song("Баста", "Вязки (Remix)", 300.0),
                    song("Баста", "Вязки", 329.4),
                ]))),
            )
            .mount(&server)
            .await;
        let found = client(&server)
            .find("Баста", "Вязки", 329.0)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(found.source, "iTunes");
        assert_eq!(found.title, "Вязки");
        assert_eq!(found.album.as_deref(), Some("Альбом"));
        assert_eq!(
            found.cover.as_deref(),
            Some("https://cdn.example/a/600x600bb.jpg")
        );
        assert!(found.confidence >= 0.9);
    }

    #[tokio::test]
    async fn without_an_artist_the_title_and_the_length_decide() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/search"))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(itunes(serde_json::json!([
                    song("Другой", "Вязки", 250.0),
                    song("Баста", "Вязки", 329.5),
                ]))),
            )
            .mount(&server)
            .await;
        let found = client(&server)
            .find("", "Вязки", 329.0)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(found.artist, "Баста");
        assert!((found.confidence - 0.8).abs() < 1e-9);
    }

    #[tokio::test]
    async fn another_length_or_another_artist_is_no_match() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/search"))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(itunes(serde_json::json!([
                    song("Баста", "Вязки", 410.0),
                    song("Нигатив", "Вязки", 329.0),
                ]))),
            )
            .mount(&server)
            .await;
        silent(&server, "/ws/2/recording").await;
        assert_eq!(
            client(&server).find("Баста", "Вязки", 329.0).await.unwrap(),
            None
        );
    }

    #[tokio::test]
    async fn deezer_answers_when_itunes_has_nothing() {
        let server = MockServer::start().await;
        // Both iTunes and Deezer use `/search`: one mock answers both shapes.
        Mock::given(method("GET"))
            .and(path("/search"))
            .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!({
                "results": [],
                "data": [{
                    "title": "Вязки", "duration": 329,
                    "artist": { "name": "Баста" },
                    "album": { "title": "Баста 5", "cover_xl": "https://cdn.example/xl.jpg" }
                }]
            })))
            .mount(&server)
            .await;
        let found = client(&server)
            .find("Баста", "Вязки", 329.0)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(found.source, "Deezer");
        assert_eq!(found.cover.as_deref(), Some("https://cdn.example/xl.jpg"));
    }

    #[tokio::test]
    async fn musicbrainz_gives_names_without_a_cover() {
        let server = MockServer::start().await;
        silent(&server, "/search").await;
        Mock::given(method("GET"))
            .and(path("/ws/2/recording"))
            .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!({
                "recordings": [{
                    "title": "Вязки", "length": 329000,
                    "artist-credit": [{ "name": "Баста" }],
                    "releases": [{ "title": "Баста 5" }]
                }]
            })))
            .mount(&server)
            .await;
        let found = client(&server)
            .find("Баста", "Вязки", 329.0)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(found.source, "MusicBrainz");
        assert_eq!(found.cover, None);
    }

    #[tokio::test]
    async fn only_when_no_catalog_answers_it_is_an_error() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .respond_with(ResponseTemplate::new(503))
            .mount(&server)
            .await;
        assert!(matches!(
            client(&server).find("Баста", "Вязки", 329.0).await,
            Err(Error::Status("iTunes", 503))
        ));
    }
}
