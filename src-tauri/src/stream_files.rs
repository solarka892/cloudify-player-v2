//! Streams played as whole files, for windows whose Web Audio cannot hear
//! HLS (WebKit: a media element fed by Media Source Extensions gives the
//! equaliser exact silence; a plain file it hears).
//!
//! `stream_file` resolves a track's stream, fetches every segment (several at
//! once), joins them into one ordinary file — HLS AAC into an `.m4a` through
//! the same remuxer saving uses, HLS MP3 by putting the frames end to end — and
//! keeps it in the app's cache folder. The window then plays
//! `cloudify://localhost/stream/<id>`, in byte ranges, like a saved track. A
//! progressive MP3 needs none of this: the CDN's own file is heard already.
//!
//! Only the last few files are kept; the folder is emptied at every start.

use std::collections::{HashMap, VecDeque};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use sound::id3::strip_id3;
use sound::{Remuxer, Tags, parse_media_playlist};
use soundcloud::{Client, Stream, StreamProtocol};
use url::Url;

use crate::error::{CommandError, CommandResult};

/// Files kept at once: the playing track, the next one ready, and a couple gone back to.
const KEEP: usize = 4;
/// Segments fetched at the same time.
const AT_ONCE: usize = 6;

/// What one joined file is: where it lies and how the window should read it.
#[derive(Clone)]
struct Kept {
    track_id: u64,
    path: PathBuf,
    mime: &'static str,
    preview: bool,
}

pub struct StreamFilesState {
    folder: Option<PathBuf>,
    kept: Mutex<VecDeque<Kept>>,
    /// One fetch per track at a time: a second ask (the preload, then the play) waits for the first.
    busy: Mutex<HashMap<u64, Arc<tokio::sync::Mutex<()>>>>,
}

/// A track's stream as something the window can hear.
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamFile {
    /// `true`: `stream.url` is a path under the app's protocol (`stream/<id>`);
    /// `false`: the CDN's own address, played as it is.
    pub local: bool,
    pub stream: Stream,
}

impl StreamFilesState {
    pub fn open(cache: Option<&Path>) -> Self {
        let folder = cache.map(|folder| folder.join("streams"));
        if let Some(folder) = &folder {
            // What the last run left is of no use: its signed addresses are long gone anyway.
            let _ = std::fs::remove_dir_all(folder);
            let _ = std::fs::create_dir_all(folder);
        }
        Self {
            folder,
            kept: Mutex::new(VecDeque::new()),
            busy: Mutex::new(HashMap::new()),
        }
    }

    /// The joined file for a track, for the protocol.
    pub fn file(&self, track_id: u64) -> Option<(PathBuf, &'static str)> {
        let kept = self.kept.lock().ok()?;
        kept.iter()
            .find(|kept| kept.track_id == track_id)
            .map(|kept| (kept.path.clone(), kept.mime))
    }

    fn found(&self, track_id: u64) -> Option<Kept> {
        let mut kept = self.kept.lock().ok()?;
        let at = kept.iter().position(|kept| kept.track_id == track_id)?;
        // Asked again: it is the newest now, the last to go.
        let entry = kept.remove(at)?;
        kept.push_back(entry.clone());
        Some(entry)
    }

    fn keep(&self, entry: Kept) {
        let Ok(mut kept) = self.kept.lock() else {
            return;
        };
        kept.retain(|old| old.track_id != entry.track_id);
        kept.push_back(entry);
        while kept.len() > KEEP {
            if let Some(old) = kept.pop_front() {
                let _ = std::fs::remove_file(old.path);
            }
        }
    }

    fn lock_for(&self, track_id: u64) -> Arc<tokio::sync::Mutex<()>> {
        let mut busy = self
            .busy
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        busy.entry(track_id).or_default().clone()
    }

    /// The track's stream as a file: joined now, or kept from before.
    ///
    /// `whole`: a stream the CDN would play as it is (a progressive file) is
    /// fetched here too — for a client behind a proxy, whose signed address the
    /// window itself could not use.
    pub async fn get(
        &self,
        client: &Client,
        track_id: u64,
        whole: bool,
    ) -> CommandResult<StreamFile> {
        let lock = self.lock_for(track_id);
        let _held = lock.lock().await;
        if let Some(kept) = self.found(track_id) {
            return Ok(local(&kept));
        }
        let stream = client.stream(track_id).await?;
        let Some(folder) = &self.folder else {
            return Ok(StreamFile {
                local: false,
                stream,
            });
        };
        let (bytes, mime, extension) = match shape(&stream) {
            Some(Shape::Fmp4) => (join_fmp4(client, &stream.url).await?, "audio/mp4", "m4a"),
            Some(Shape::Mp3Segments) => (join_mp3(client, &stream.url).await?, "audio/mpeg", "mp3"),
            // The CDN's own file is heard as it is.
            None if !whole => {
                return Ok(StreamFile {
                    local: false,
                    stream,
                });
            }
            None => {
                let mime = stream
                    .mime_type
                    .split(';')
                    .next()
                    .unwrap_or_default()
                    .trim()
                    .to_ascii_lowercase();
                let (mime, extension) = match mime.as_str() {
                    "audio/mpeg" => ("audio/mpeg", "mp3"),
                    "audio/mp4" => ("audio/mp4", "m4a"),
                    _ => return Err(unplayable("a stream of a kind this app cannot keep")),
                };
                (client.media(&stream.url).await?.to_vec(), mime, extension)
            }
        };
        let path = folder.join(format!("{track_id}.{extension}"));
        tokio::fs::write(&path, &bytes).await.map_err(|error| {
            CommandError::Storage(format!("a stream could not be kept: {error}"))
        })?;
        let entry = Kept {
            track_id,
            path,
            mime,
            preview: stream.preview,
        };
        self.keep(entry.clone());
        Ok(local(&entry))
    }
}

fn local(kept: &Kept) -> StreamFile {
    StreamFile {
        local: true,
        stream: Stream {
            url: format!("stream/{}", kept.track_id),
            protocol: StreamProtocol::Progressive,
            mime_type: kept.mime.to_owned(),
            preview: kept.preview,
        },
    }
}

enum Shape {
    Fmp4,
    Mp3Segments,
}

fn shape(stream: &Stream) -> Option<Shape> {
    if stream.protocol != StreamProtocol::Hls {
        return None;
    }
    let mime = stream
        .mime_type
        .split(';')
        .next()
        .unwrap_or_default()
        .trim()
        .to_ascii_lowercase();
    match mime.as_str() {
        "audio/mp4" => Some(Shape::Fmp4),
        "audio/mpeg" => Some(Shape::Mp3Segments),
        _ => None,
    }
}

fn unplayable(message: impl std::fmt::Display) -> CommandError {
    CommandError::SoundCloud(soundcloud::Error::NotAvailable(format!(
        "the stream could not be joined into a file: {message}"
    )))
}

async fn playlist(client: &Client, url: &str) -> CommandResult<sound::MediaPlaylist> {
    let text = client.media(url).await?;
    let base = Url::parse(url).map_err(unplayable)?;
    parse_media_playlist(&String::from_utf8_lossy(&text), &base).map_err(unplayable)
}

/// Every segment's bytes, in order, fetched a few at a time.
async fn fetch_all(client: &Client, urls: Vec<String>) -> CommandResult<Vec<Vec<u8>>> {
    let gate = Arc::new(tokio::sync::Semaphore::new(AT_ONCE));
    let mut tasks = tokio::task::JoinSet::new();
    let count = urls.len();
    for (index, url) in urls.into_iter().enumerate() {
        let client = client.clone();
        let gate = gate.clone();
        tasks.spawn(async move {
            let _turn = gate.acquire_owned().await;
            (index, client.media(&url).await)
        });
    }
    let mut pieces: Vec<Option<Vec<u8>>> = vec![None; count];
    while let Some(done) = tasks.join_next().await {
        let (index, bytes) = done.map_err(unplayable)?;
        pieces[index] = Some(bytes?);
    }
    pieces
        .into_iter()
        .map(|piece| piece.ok_or_else(|| unplayable("a segment went missing")))
        .collect()
}

async fn join_fmp4(client: &Client, url: &str) -> CommandResult<Vec<u8>> {
    let playlist = playlist(client, url).await?;
    let init = playlist
        .init
        .as_ref()
        .ok_or_else(|| unplayable("an MP4 stream without an init segment"))?;
    let mut urls = vec![init.to_string()];
    urls.extend(
        playlist
            .segments
            .iter()
            .map(|segment| segment.url.to_string()),
    );
    let mut pieces = fetch_all(client, urls).await?.into_iter();
    let init = pieces.next().unwrap_or_default();
    let mut remuxer = Remuxer::new(&init).map_err(unplayable)?;
    let mut audio = Vec::new();
    for segment in pieces {
        remuxer
            .push_segment(&segment, &mut audio)
            .map_err(unplayable)?;
    }
    let mut file = remuxer.header(&Tags::default()).map_err(unplayable)?;
    file.extend_from_slice(&audio);
    Ok(file)
}

async fn join_mp3(client: &Client, url: &str) -> CommandResult<Vec<u8>> {
    let playlist = playlist(client, url).await?;
    let urls = playlist
        .segments
        .iter()
        .map(|segment| segment.url.to_string())
        .collect();
    let mut file = Vec::new();
    for segment in fetch_all(client, urls).await? {
        file.extend_from_slice(strip_id3(&segment));
    }
    Ok(file)
}
