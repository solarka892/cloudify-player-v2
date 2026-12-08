//! An HLS media playlist: the segments of one encoding of a track.
//!
//! SoundCloud's look like this (2026-11): a VOD playlist, an fMP4 init
//! segment named by `#EXT-X-MAP`, then about ten-second `.m4s` segments with
//! absolute, signed URLs, and `#EXT-X-ENDLIST`. Anything this reader does not
//! know how to save (encryption, byte ranges, a live playlist, a master
//! playlist) is refused rather than guessed at.

use url::Url;

use crate::error::{Error, Result};

#[derive(Debug, Clone, PartialEq)]
pub struct MediaPlaylist {
    /// The initialisation segment the media segments need (fMP4), if any.
    pub init: Option<Url>,
    pub segments: Vec<Segment>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Segment {
    pub url: Url,
    /// Seconds, as the playlist says.
    pub duration: f64,
}

impl MediaPlaylist {
    /// The whole track's length, in seconds.
    pub fn duration(&self) -> f64 {
        self.segments.iter().map(|segment| segment.duration).sum()
    }
}

/// Reads a media playlist; relative URIs are resolved against `base` (the
/// playlist's own URL).
pub fn parse_media_playlist(text: &str, base: &Url) -> Result<MediaPlaylist> {
    let mut lines = text
        .lines()
        .map(|line| line.trim_start_matches('\u{feff}').trim())
        .filter(|line| !line.is_empty());
    if lines.next() != Some("#EXTM3U") {
        return Err(Error::playlist("it does not start with #EXTM3U"));
    }
    let mut init = None;
    let mut segments = Vec::new();
    let mut length: Option<f64> = None;
    let mut ended = false;
    for line in lines {
        if let Some(rest) = line.strip_prefix("#EXTINF:") {
            let value = rest.split(',').next().unwrap_or_default().trim();
            let seconds: f64 = value
                .parse()
                .map_err(|_| Error::playlist("a segment's length is not a number"))?;
            if !seconds.is_finite() || seconds < 0.0 {
                return Err(Error::playlist("a segment's length is not a length"));
            }
            length = Some(seconds);
        } else if let Some(rest) = line.strip_prefix("#EXT-X-MAP:") {
            if attribute(rest, "BYTERANGE").is_some() {
                return Err(Error::playlist("byte ranges are not supported"));
            }
            let uri = attribute(rest, "URI")
                .ok_or_else(|| Error::playlist("an init segment without a URI"))?;
            init = Some(join(base, &uri)?);
        } else if let Some(rest) = line.strip_prefix("#EXT-X-KEY:") {
            if attribute(rest, "METHOD").as_deref() != Some("NONE") {
                return Err(Error::Encrypted);
            }
        } else if line.starts_with("#EXT-X-BYTERANGE") {
            return Err(Error::playlist("byte ranges are not supported"));
        } else if line.starts_with("#EXT-X-STREAM-INF") {
            return Err(Error::playlist("a master playlist, not a media one"));
        } else if line == "#EXT-X-ENDLIST" {
            ended = true;
        } else if line.starts_with('#') {
            // Tags that change nothing for saving the track (version, target duration…).
        } else {
            let seconds = length
                .take()
                .ok_or_else(|| Error::playlist("a segment without #EXTINF"))?;
            segments.push(Segment {
                url: join(base, line)?,
                duration: seconds,
            });
        }
    }
    if !ended {
        return Err(Error::playlist("a live playlist, not a whole track"));
    }
    if segments.is_empty() {
        return Err(Error::playlist("the playlist has no segments"));
    }
    Ok(MediaPlaylist { init, segments })
}

fn join(base: &Url, reference: &str) -> Result<Url> {
    let url = base
        .join(reference)
        .map_err(|_| Error::playlist("a segment URL is not a URL"))?;
    if !matches!(url.scheme(), "http" | "https") {
        return Err(Error::playlist("a segment URL is not a web URL"));
    }
    Ok(url)
}

/// One attribute of an attribute list (`METHOD=AES-128,URI="…"`); quoted
/// values may hold commas.
fn attribute(list: &str, name: &str) -> Option<String> {
    let mut rest = list;
    while !rest.is_empty() {
        let (key, after) = rest.split_once('=')?;
        let (value, next) = if let Some(quoted) = after.strip_prefix('"') {
            let (value, tail) = quoted.split_once('"')?;
            (value, tail.strip_prefix(',').unwrap_or(tail))
        } else {
            match after.split_once(',') {
                Some((value, tail)) => (value, tail),
                None => (after, ""),
            }
        };
        if key.trim().eq_ignore_ascii_case(name) {
            return Some(value.trim().to_owned());
        }
        rest = next;
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base() -> Url {
        Url::parse("https://playback.example/abc/aac_160k/uuid/playlist.m3u8?expires=1").unwrap()
    }

    const SOUNDCLOUD_LIKE: &str = "#EXTM3U
#EXT-X-VERSION:7
#EXT-X-TARGETDURATION:10
#EXT-X-MEDIA-SEQUENCE:0
#EXT-X-PLAYLIST-TYPE:VOD
#EXT-X-MAP:URI=\"https://playback.example/abc/aac_160k/uuid/init.mp4?expires=1&sig=a,b\"
#EXTINF:10.007800,
https://playback.example/abc/aac_160k/uuid/data000.m4s?expires=1
#EXTINF:9.984580,
data001.m4s?expires=1
#EXTINF:3.885170,
https://playback.example/abc/aac_160k/uuid/data002.m4s?expires=1
#EXT-X-ENDLIST
";

    #[test]
    fn reads_soundclouds_shape() {
        let playlist = parse_media_playlist(SOUNDCLOUD_LIKE, &base()).unwrap();
        assert_eq!(
            playlist.init.as_ref().unwrap().as_str(),
            "https://playback.example/abc/aac_160k/uuid/init.mp4?expires=1&sig=a,b"
        );
        assert_eq!(playlist.segments.len(), 3);
        assert_eq!(
            playlist.segments[1].url.as_str(),
            "https://playback.example/abc/aac_160k/uuid/data001.m4s?expires=1"
        );
        assert!((playlist.duration() - 23.87755).abs() < 1e-6);
    }

    #[test]
    fn mp3_playlists_need_no_init() {
        let text = "#EXTM3U\n#EXTINF:5.0,\nhttps://cdn.example/a.mp3\n#EXTINF:2.5,\nhttps://cdn.example/b.mp3\n#EXT-X-ENDLIST\n";
        let playlist = parse_media_playlist(text, &base()).unwrap();
        assert!(playlist.init.is_none());
        assert_eq!(playlist.segments.len(), 2);
    }

    #[test]
    fn refuses_what_it_cannot_save() {
        let encrypted = "#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI=\"skd://x\"\n#EXTINF:5,\na.m4s\n#EXT-X-ENDLIST\n";
        assert!(matches!(
            parse_media_playlist(encrypted, &base()),
            Err(Error::Encrypted)
        ));
        let clear_key = "#EXTM3U\n#EXT-X-KEY:METHOD=NONE\n#EXTINF:5,\na.m4s\n#EXT-X-ENDLIST\n";
        assert!(parse_media_playlist(clear_key, &base()).is_ok());
        let live = "#EXTM3U\n#EXTINF:5,\na.m4s\n";
        assert!(parse_media_playlist(live, &base()).is_err());
        let master = "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nlow.m3u8\n#EXT-X-ENDLIST\n";
        assert!(parse_media_playlist(master, &base()).is_err());
        let ranges = "#EXTM3U\n#EXTINF:5,\n#EXT-X-BYTERANGE:100@0\na.m4s\n#EXT-X-ENDLIST\n";
        assert!(parse_media_playlist(ranges, &base()).is_err());
        assert!(parse_media_playlist("<html>", &base()).is_err());
        let empty = "#EXTM3U\n#EXT-X-ENDLIST\n";
        assert!(parse_media_playlist(empty, &base()).is_err());
        let bad_scheme = "#EXTM3U\n#EXTINF:5,\nfile:///etc/passwd\n#EXT-X-ENDLIST\n";
        assert!(parse_media_playlist(bad_scheme, &base()).is_err());
    }

    #[test]
    fn attributes_with_quoted_commas() {
        let list = "METHOD=NONE,URI=\"a,b\",BYTERANGE=10@0";
        assert_eq!(attribute(list, "uri").as_deref(), Some("a,b"));
        assert_eq!(attribute(list, "BYTERANGE").as_deref(), Some("10@0"));
        assert_eq!(attribute(list, "METHOD").as_deref(), Some("NONE"));
        assert_eq!(attribute(list, "IV"), None);
    }
}
