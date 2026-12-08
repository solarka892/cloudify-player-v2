//! A track's whole audio as one file, for «Распознать по звуку»: the saved
//! copy or an own file when there is one, else the stream put together (all
//! of SoundCloud's segments, remuxed into one `.m4a` or joined into one
//! `.mp3`). Only ever on the person's press, never while choosing what to play.

use sound::id3::strip_id3;
use sound::{Remuxer, Tags};
use soundcloud::{Client, Stream};
use url::Url;

use crate::downloads::{DownloadsState, Shape, shape_of};
use crate::error::{CommandError, CommandResult};
use crate::local_files::LocalFilesState;

/// What `/audio/transcriptions` takes at most.
pub const LIMIT_BYTES: usize = 25 * 1024 * 1024;

pub enum Audio {
    Ready {
        bytes: Vec<u8>,
        file_name: String,
        mime: &'static str,
    },
    /// Longer than a transcription service takes in one go.
    TooBig,
}

fn mime_of(extension: &str) -> &'static str {
    match extension {
        "mp3" => "audio/mpeg",
        "m4a" | "mp4" | "aac" => "audio/mp4",
        "ogg" | "oga" | "opus" => "audio/ogg",
        "flac" => "audio/flac",
        "wav" => "audio/wav",
        "webm" => "audio/webm",
        _ => "application/octet-stream",
    }
}

fn ready(bytes: Vec<u8>, extension: &str) -> Audio {
    if bytes.len() > LIMIT_BYTES {
        return Audio::TooBig;
    }
    Audio::Ready {
        bytes,
        file_name: format!("track.{extension}"),
        mime: mime_of(extension),
    }
}

pub async fn audio_of(
    client: &Client,
    downloads: &DownloadsState,
    local: &LocalFilesState,
    track_id: u64,
) -> CommandResult<Audio> {
    let saved = downloads
        .file(track_id)
        .map(|(path, mime)| {
            (
                path,
                if mime == "audio/mpeg" { "mp3" } else { "m4a" }.to_owned(),
            )
        })
        .or_else(|| {
            local.path(track_id).map(|path| {
                let extension = path
                    .extension()
                    .and_then(|ext| ext.to_str())
                    .unwrap_or("mp3")
                    .to_lowercase();
                (path, extension)
            })
        });
    if let Some((path, extension)) = saved {
        let size = tokio::fs::metadata(&path)
            .await
            .map_err(|error| CommandError::Storage(error.to_string()))?
            .len();
        if size as usize > LIMIT_BYTES {
            return Ok(Audio::TooBig);
        }
        let bytes = tokio::fs::read(&path)
            .await
            .map_err(|error| CommandError::Storage(error.to_string()))?;
        return Ok(ready(bytes, &extension));
    }
    streamed(client, track_id).await
}

async fn streamed(client: &Client, track_id: u64) -> CommandResult<Audio> {
    let stream = client.stream(track_id).await?;
    let shape = shape_of(&stream)
        .ok_or_else(|| CommandError::App(format!("cannot read {}", stream.mime_type)))?;
    match shape {
        Shape::Fmp4 => {
            let playlist = playlist(client, &stream).await?;
            let init_url = playlist
                .init
                .as_ref()
                .ok_or_else(|| CommandError::App("an MP4 stream without its init".into()))?;
            let init = client.media(init_url.as_str()).await?;
            let mut remuxer =
                Remuxer::new(&init).map_err(|error| CommandError::App(error.to_string()))?;
            let mut data = Vec::new();
            for segment in &playlist.segments {
                let bytes = client.media(segment.url.as_str()).await?;
                remuxer
                    .push_segment(&bytes, &mut data)
                    .map_err(|error| CommandError::App(error.to_string()))?;
                if data.len() > LIMIT_BYTES {
                    return Ok(Audio::TooBig);
                }
            }
            let mut file = remuxer
                .header(&Tags::default())
                .map_err(|error| CommandError::App(error.to_string()))?;
            file.extend_from_slice(&data);
            Ok(ready(file, "m4a"))
        }
        Shape::Mp3Segments => {
            let playlist = playlist(client, &stream).await?;
            let mut file = Vec::new();
            for segment in &playlist.segments {
                let bytes = client.media(segment.url.as_str()).await?;
                file.extend_from_slice(strip_id3(&bytes));
                if file.len() > LIMIT_BYTES {
                    return Ok(Audio::TooBig);
                }
            }
            Ok(ready(file, "mp3"))
        }
        Shape::Progressive => {
            let mut body = client.media_body(&stream.url, 0).await?;
            let mut file = Vec::new();
            while let Some(chunk) = body.chunk().await? {
                file.extend_from_slice(&chunk);
                if file.len() > LIMIT_BYTES {
                    return Ok(Audio::TooBig);
                }
            }
            Ok(ready(file, "mp3"))
        }
    }
}

async fn playlist(client: &Client, stream: &Stream) -> CommandResult<sound::MediaPlaylist> {
    let text = client.media(&stream.url).await?;
    let base = Url::parse(&stream.url).map_err(|_| CommandError::App("a bad stream URL".into()))?;
    sound::parse_media_playlist(&String::from_utf8_lossy(&text), &base)
        .map_err(|error| CommandError::App(error.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_the_file_by_its_kind_and_refuses_one_too_big() {
        match ready(vec![0; 10], "mp3") {
            Audio::Ready {
                file_name, mime, ..
            } => {
                assert_eq!(file_name, "track.mp3");
                assert_eq!(mime, "audio/mpeg");
            }
            Audio::TooBig => panic!("small enough"),
        }
        assert!(matches!(
            ready(vec![0; LIMIT_BYTES + 1], "m4a"),
            Audio::TooBig
        ));
    }
}
