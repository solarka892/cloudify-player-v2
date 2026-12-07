//! Saving a track: playlists, segments and files from SoundCloud's media CDN,
//! and covers. The URLs come out of payloads (a resolved stream, a playlist,
//! an artwork URL), so each is checked against the media domains first, and
//! neither the key nor the session ever goes along.

use std::time::Duration;

use reqwest::StatusCode;
use reqwest::header::{
    ACCEPT, CONTENT_DISPOSITION, CONTENT_LENGTH, CONTENT_RANGE, CONTENT_TYPE, RANGE,
};
use url::Url;

use crate::client::Client;
use crate::error::{self, Error, Result};
use crate::http;
use crate::links;
use crate::model::{ArtworkSize, artwork_url};

/// One segment or playlist: small, but a slow line deserves patience.
const PIECE_TIMEOUT: Duration = Duration::from_secs(60);
/// A whole progressive file is read in chunks; this only bounds a stall.
const FILE_TIMEOUT: Duration = Duration::from_secs(30 * 60);

/// A progressive file being read from the CDN, chunk by chunk.
pub struct MediaBody {
    response: reqwest::Response,
    /// Where this body starts in the file: the byte asked for, or 0 when the
    /// CDN ignored the range and sent the whole file again.
    pub from: u64,
    /// The whole file's size, when the CDN says.
    pub total: Option<u64>,
    /// What kind of file it is (`audio/wav`…), when the CDN says.
    pub content_type: Option<String>,
    /// The file's own name from `Content-Disposition`, when the CDN gives one.
    pub file_name: Option<String>,
}

impl MediaBody {
    /// The next piece, or `None` at the end.
    pub async fn chunk(&mut self) -> Result<Option<Vec<u8>>> {
        self.response
            .chunk()
            .await
            .map(|chunk| chunk.map(|bytes| bytes.to_vec()))
            .map_err(Error::network)
    }
}

impl Client {
    /// A playlist or a segment from SoundCloud's media CDN.
    pub async fn media(&self, url: &str) -> Result<Vec<u8>> {
        let url = media_url(url)?;
        http::fetch_plain(&self.inner.http, url, "*/*", Some(PIECE_TIMEOUT)).await
    }

    /// A progressive file from the CDN, from byte `from` on (a paused
    /// download goes on where it stopped).
    pub async fn media_body(&self, url: &str, from: u64) -> Result<MediaBody> {
        let url = media_url(url)?;
        let mut request = self
            .inner
            .http
            .get(url)
            .header(ACCEPT, "*/*")
            .timeout(FILE_TIMEOUT);
        if from > 0 {
            request = request.header(RANGE, format!("bytes={from}-"));
        }
        let response = request.send().await.map_err(Error::network)?;
        let status = response.status();
        if !status.is_success() {
            let headers = response.headers().clone();
            let body = response.bytes().await.map_err(Error::network)?;
            return Err(error::from_reply(status, &headers, &body, false));
        }
        let partial = status == StatusCode::PARTIAL_CONTENT;
        let total = if partial {
            response
                .headers()
                .get(CONTENT_RANGE)
                .and_then(|value| value.to_str().ok())
                .and_then(|value| value.rsplit('/').next())
                .and_then(|total| total.parse().ok())
        } else {
            response
                .headers()
                .get(CONTENT_LENGTH)
                .and_then(|value| value.to_str().ok())
                .and_then(|length| length.parse().ok())
        };
        let header = |name| {
            response
                .headers()
                .get(name)
                .and_then(|value| value.to_str().ok())
                .map(str::to_owned)
        };
        let content_type = header(CONTENT_TYPE);
        let file_name = header(CONTENT_DISPOSITION)
            .as_deref()
            .and_then(disposition_name);
        Ok(MediaBody {
            response,
            from: if partial { from } else { 0 },
            total,
            content_type,
            file_name,
        })
    }

    /// A track's or a person's picture at 500×500, for a saved file's cover.
    pub async fn cover(&self, artwork: &str) -> Result<Vec<u8>> {
        let url = media_url(&artwork_url(artwork, ArtworkSize::Px500))?;
        http::fetch_plain(&self.inner.http, url, "image/*", Some(PIECE_TIMEOUT)).await
    }
}

/// `attachment; filename="Song.wav"` → `Song.wav`. Only the plain form; the
/// encoded `filename*=` one is read when it is UTF-8 without escapes.
fn disposition_name(value: &str) -> Option<String> {
    value.split(';').find_map(|part| {
        let part = part.trim();
        let name = part
            .strip_prefix("filename=")
            .or_else(|| part.strip_prefix("filename*=UTF-8''"))?;
        let name = name.trim_matches('"').trim();
        (!name.is_empty() && !name.contains('%')).then(|| name.to_owned())
    })
}

fn media_url(text: &str) -> Result<Url> {
    let url = Url::parse(text).map_err(|_| Error::invalid("a media URL that is not a URL"))?;
    if !links::is_media_url(&url) {
        return Err(Error::invalid(
            "media only comes from SoundCloud's media hosts",
        ));
    }
    Ok(url)
}

#[cfg(test)]
mod disposition_tests {
    use super::disposition_name;

    #[test]
    fn reads_the_file_name() {
        assert_eq!(
            disposition_name(r#"attachment; filename="My Song.wav""#).as_deref(),
            Some("My Song.wav")
        );
        assert_eq!(
            disposition_name("attachment;filename*=UTF-8''Песня.flac").as_deref(),
            Some("Песня.flac")
        );
        assert_eq!(disposition_name("attachment"), None);
        assert_eq!(
            disposition_name("attachment; filename*=UTF-8''a%20b.mp3"),
            None
        );
    }
}
