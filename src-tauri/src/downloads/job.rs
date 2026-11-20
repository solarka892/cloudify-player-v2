//! One run of one download: from asking SoundCloud for the stream to the
//! finished file in the downloads folder.

use std::io::Write;
use std::sync::Arc;
use std::sync::atomic::{AtomicU8, Ordering};
use std::time::{Duration, Instant};

use sound::id3::{id3v23, strip_id3};
use sound::{Cover, Remuxer, Tags, parse_media_playlist};
use soundcloud::{Client, Stream, StreamProtocol, Track};
use stash::Download;
use tauri::Manager;
use url::Url;

use super::work::{Progress, Shape, Work, leading_id3_len, write_final};
use super::{CANCEL, GO, Inner, Outcome, Reason, Saved, now_ms};
use crate::state::AppState;

/// Progress events at most this often while bytes stream in.
const REPORT_EVERY: Duration = Duration::from_millis(250);

/// Why a run stopped early.
enum Stop {
    /// Paused or cancelled by a press.
    Asked(u8),
    Failed(Reason),
}

impl From<soundcloud::Error> for Stop {
    fn from(error: soundcloud::Error) -> Self {
        let kind = serde_json::to_value(error.kind())
            .ok()
            .and_then(|value| value.as_str().map(str::to_owned))
            .unwrap_or_else(|| "api".to_owned());
        Self::Failed(Reason::new(&kind, error.to_string()))
    }
}

impl From<sound::Error> for Stop {
    fn from(error: sound::Error) -> Self {
        match error {
            sound::Error::Encrypted => Self::Failed(Reason::new(
                "encrypted",
                "SoundCloud offers this track only encrypted",
            )),
            sound::Error::Io(error) => error.into(),
            other => Self::Failed(Reason::new("decode", other.to_string())),
        }
    }
}

impl From<std::io::Error> for Stop {
    fn from(error: std::io::Error) -> Self {
        Self::Failed(Reason::new("storage", error.to_string()))
    }
}

impl From<stash::Error> for Stop {
    fn from(error: stash::Error) -> Self {
        Self::Failed(Reason::new("storage", error.to_string()))
    }
}

pub(super) async fn run(inner: &Arc<Inner>, track: &Track, stop: &AtomicU8) -> Outcome {
    let work = Work::at(inner.work_folder(track.id));
    match save(inner, track, stop, &work).await {
        Ok(saved) => Outcome::Saved(Box::new(saved)),
        Err(Stop::Asked(CANCEL)) => {
            work.remove();
            Outcome::Cancelled
        }
        Err(Stop::Asked(_)) => Outcome::Paused(fraction(&work)),
        Err(Stop::Failed(reason)) => Outcome::Failed(reason, fraction(&work)),
    }
}

fn fraction(work: &Work) -> f64 {
    work.progress().map_or(0.0, |progress| progress.fraction())
}

/// A press arrived: stop between pieces.
fn check(stop: &AtomicU8) -> Result<(), Stop> {
    match stop.load(Ordering::SeqCst) {
        GO => Ok(()),
        asked => Err(Stop::Asked(asked)),
    }
}

async fn save(
    inner: &Arc<Inner>,
    asked: &Track,
    stop: &AtomicU8,
    work: &Work,
) -> Result<Saved, Stop> {
    if asked.access.go_plus {
        return Err(Stop::Failed(Reason::go_plus()));
    }
    let client = {
        let state = inner.app.state::<AppState>();
        state.client().await.clone()
    };
    check(stop)?;
    let (track, stream) = client.download_source(asked.id).await?;
    if track.access.go_plus || stream.preview {
        return Err(Stop::Failed(Reason::go_plus()));
    }
    check(stop)?;
    let cover = match track.artwork_url.as_deref() {
        Some(url) => client.cover(url).await.ok().and_then(Cover::sniff),
        None => None,
    };
    let tags = tags_of(&track, cover.clone());

    let shape = shape_of(&stream).ok_or_else(|| {
        Stop::Failed(Reason::new(
            "not-available",
            format!("this app cannot save {}", stream.mime_type),
        ))
    })?;
    work.ensure()?;
    let progress = match work.progress() {
        Some(progress) if progress.shape == shape && progress.mime == stream.mime_type => progress,
        _ => {
            work.reset()?;
            Progress::new(shape, &stream.mime_type)
        }
    };

    let report = |fraction: f64| inner.report(asked.id, fraction);
    let (extension, seconds) = match shape {
        Shape::Fmp4 => {
            let remuxer = save_fmp4(&client, &stream, progress, work, stop, &report).await?;
            let head = remuxer.header(&tags)?;
            let target = inner.folder.join(format!("{}.m4a", asked.id));
            write_final(&target, &head, &work.audio_path(), 0)?;
            ("m4a", remuxer.duration())
        }
        Shape::Mp3Segments => {
            let seconds =
                save_mp3_segments(&client, &stream, progress, work, stop, &report).await?;
            let target = inner.folder.join(format!("{}.mp3", asked.id));
            write_final(&target, &id3v23(&tags), &work.audio_path(), 0)?;
            ("mp3", seconds)
        }
        Shape::Progressive => {
            save_progressive(&client, &stream, progress, work, stop, &report).await?;
            let skip = leading_id3_len(&work.audio_path())?;
            let target = inner.folder.join(format!("{}.mp3", asked.id));
            write_final(&target, &id3v23(&tags), &work.audio_path(), skip)?;
            ("mp3", track.duration_ms as f64 / 1000.0)
        }
    };
    if let Some(cover) = &cover {
        let name = format!(
            "{}.{}",
            asked.id,
            if cover.mime() == "image/png" {
                "png"
            } else {
                "jpg"
            }
        );
        // The cover beside the file is for the window's offline lists; losing it costs only a picture.
        let _ = std::fs::write(inner.folder.join(name), &cover.bytes);
    }

    let file = format!("{}.{extension}", asked.id);
    let bytes = std::fs::metadata(inner.folder.join(&file))?.len();
    let added_at = now_ms();
    inner.stash().save_download(&Download {
        track_id: asked.id,
        file,
        format: extension.to_owned(),
        bytes,
        seconds,
        added_at,
        track: serde_json::to_value(&track).unwrap_or_default(),
    })?;
    work.remove();
    Ok(Saved {
        track,
        format: extension.to_owned(),
        bytes,
        seconds,
        added_at,
    })
}

pub(crate) fn shape_of(stream: &Stream) -> Option<Shape> {
    let mime = stream
        .mime_type
        .split(';')
        .next()
        .unwrap_or_default()
        .trim()
        .to_ascii_lowercase();
    match (stream.protocol, mime.as_str()) {
        (StreamProtocol::Hls, "audio/mp4") => Some(Shape::Fmp4),
        (StreamProtocol::Hls, "audio/mpeg") => Some(Shape::Mp3Segments),
        (StreamProtocol::Progressive, "audio/mpeg") => Some(Shape::Progressive),
        _ => None,
    }
}

fn tags_of(track: &Track, cover: Option<Cover>) -> Tags {
    Tags {
        title: Some(track.title.clone()),
        artist: track.user.as_ref().map(|user| user.username.clone()),
        album: None,
        year: track.created_at.clone(),
        genre: track.genre.clone(),
        comment: track.permalink_url.clone(),
        cover,
    }
}

async fn playlist(client: &Client, url: &str) -> Result<sound::MediaPlaylist, Stop> {
    let text = client.media(url).await?;
    let base =
        Url::parse(url).map_err(|_| Stop::Failed(Reason::new("decode", "a bad stream URL")))?;
    Ok(parse_media_playlist(
        &String::from_utf8_lossy(&text),
        &base,
    )?)
}

async fn save_fmp4(
    client: &Client,
    stream: &Stream,
    mut progress: Progress,
    work: &Work,
    stop: &AtomicU8,
    report: &impl Fn(f64),
) -> Result<Remuxer, Stop> {
    let playlist = playlist(client, &stream.url).await?;
    let init_url = playlist.init.as_ref().ok_or_else(|| {
        Stop::Failed(Reason::new(
            "decode",
            "an MP4 stream without an init segment",
        ))
    })?;
    let init = client.media(init_url.as_str()).await?;
    // Another number of segments means another encoding: start over.
    if progress.pieces_done > 0 && progress.pieces_total != playlist.segments.len() {
        work.reset()?;
        progress = Progress::new(progress.shape, &progress.mime);
    }
    progress.pieces_total = playlist.segments.len();
    // Go on from the table the last run vouched for; anything doubtful starts over.
    let resumed = if progress.pieces_done > 0 {
        work.read_table(progress.chunks)
            .ok()
            .flatten()
            .and_then(|table| Remuxer::resume(&init, table).ok())
    } else {
        None
    };
    let mut remuxer = match resumed {
        Some(remuxer) => remuxer,
        None => {
            let _ = work.read_table(0);
            progress.pieces_done = 0;
            progress.chunks = 0;
            progress.bytes_done = 0;
            Remuxer::new(&init)?
        }
    };
    let mut audio = work.audio_from(remuxer.table().data_len)?;
    report(progress.fraction());
    for segment in playlist.segments.iter().skip(progress.pieces_done) {
        check(stop)?;
        let bytes = client.media(segment.url.as_str()).await?;
        let chunks_before = remuxer.table().chunks.len();
        remuxer.push_segment(&bytes, &mut audio)?;
        audio.flush()?;
        work.append_table(remuxer.table(), chunks_before)?;
        progress.pieces_done += 1;
        progress.chunks = remuxer.table().chunks.len();
        progress.bytes_done = remuxer.table().data_len;
        work.save_progress(&progress)?;
        report(progress.fraction());
    }
    audio.sync_all()?;
    Ok(remuxer)
}

async fn save_mp3_segments(
    client: &Client,
    stream: &Stream,
    mut progress: Progress,
    work: &Work,
    stop: &AtomicU8,
    report: &impl Fn(f64),
) -> Result<f64, Stop> {
    let playlist = playlist(client, &stream.url).await?;
    if progress.pieces_done > 0 && progress.pieces_total != playlist.segments.len() {
        work.reset()?;
        progress = Progress::new(progress.shape, &progress.mime);
    }
    progress.pieces_total = playlist.segments.len();
    let mut audio = work.audio_from(progress.bytes_done)?;
    report(progress.fraction());
    for segment in playlist.segments.iter().skip(progress.pieces_done) {
        check(stop)?;
        let bytes = client.media(segment.url.as_str()).await?;
        let frames = strip_id3(&bytes);
        audio.write_all(frames)?;
        audio.flush()?;
        progress.pieces_done += 1;
        progress.bytes_done += frames.len() as u64;
        work.save_progress(&progress)?;
        report(progress.fraction());
    }
    audio.sync_all()?;
    Ok(playlist.duration())
}

async fn save_progressive(
    client: &Client,
    stream: &Stream,
    mut progress: Progress,
    work: &Work,
    stop: &AtomicU8,
    report: &impl Fn(f64),
) -> Result<(), Stop> {
    let mut body = client.media_body(&stream.url, progress.bytes_done).await?;
    if body.from != progress.bytes_done {
        // The CDN sent the whole file again: so be it.
        progress.bytes_done = body.from;
    }
    if let Some(total) = body.total {
        progress.bytes_total = Some(total);
    }
    let mut audio = work.audio_from(progress.bytes_done)?;
    let mut reported = Instant::now();
    while let Some(chunk) = body.chunk().await? {
        audio.write_all(&chunk)?;
        progress.bytes_done += chunk.len() as u64;
        if reported.elapsed() >= REPORT_EVERY {
            audio.flush()?;
            work.save_progress(&progress)?;
            report(progress.fraction());
            reported = Instant::now();
            // Only between flushed chunks, so what was vouched for is on disk.
            check(stop)?;
        }
    }
    audio.sync_all()?;
    progress.bytes_total = Some(progress.bytes_done);
    work.save_progress(&progress)?;
    report(1.0);
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::super::PAUSE;
    use super::*;

    fn folder(name: &str) -> PathBuf {
        let folder =
            std::env::temp_dir().join(format!("cloudify-save-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&folder);
        std::fs::create_dir_all(&folder).unwrap();
        folder
    }

    /// Saves "Flickermood" twice, once straight and once paused at about
    /// 40 % and then resumed, and checks both files are the same, whole and
    /// as long as the track. Run with `cargo test -p cloudify -- --ignored`;
    /// `afinfo` (macOS) reads the result.
    #[test]
    #[ignore = "talks to the real SoundCloud"]
    fn saves_a_real_track_and_resumes_the_same() {
        let runtime = tokio::runtime::Builder::new_multi_thread()
            .enable_all()
            .build()
            .unwrap();
        runtime.block_on(async {
            let client = Client::new().unwrap();
            let (track, stream) = client.download_source(293).await.unwrap();
            let shape = shape_of(&stream).expect("a stream this app can save");
            assert_eq!(shape, Shape::Fmp4, "SoundCloud sends {}", stream.mime_type);
            let cover = match track.artwork_url.as_deref() {
                Some(url) => client.cover(url).await.ok().and_then(Cover::sniff),
                None => None,
            };
            let tags = tags_of(&track, cover);

            let straight = folder("straight");
            let work = Work::at(straight.join("work"));
            work.reset().unwrap();
            let stop = AtomicU8::new(GO);
            let Ok(remuxer) = save_fmp4(
                &client,
                &stream,
                Progress::new(shape, &stream.mime_type),
                &work,
                &stop,
                &|_| {},
            )
            .await
            else {
                panic!("the straight run failed");
            };
            let first = straight.join("293.m4a");
            write_final(
                &first,
                &remuxer.header(&tags).unwrap(),
                &work.audio_path(),
                0,
            )
            .unwrap();
            let seconds = remuxer.duration();
            println!("saved {} ({seconds:.2} s)", first.display());
            assert!((seconds - track.duration_ms as f64 / 1000.0).abs() < 2.0);

            let paused = folder("paused");
            let work = Work::at(paused.join("work"));
            work.reset().unwrap();
            let stop = AtomicU8::new(GO);
            let pause_at = |fraction: f64| {
                if fraction > 0.4 {
                    stop.store(PAUSE, Ordering::SeqCst);
                }
            };
            let first_run = save_fmp4(
                &client,
                &stream,
                Progress::new(shape, &stream.mime_type),
                &work,
                &stop,
                &pause_at,
            )
            .await;
            assert!(matches!(first_run, Err(Stop::Asked(PAUSE))));
            let halfway = work.progress().unwrap();
            assert!(halfway.pieces_done > 0 && halfway.pieces_done < halfway.pieces_total);
            stop.store(GO, Ordering::SeqCst);
            // A fresh stream URL, as after a restart.
            let (_, again) = client.download_source(293).await.unwrap();
            let Ok(remuxer) = save_fmp4(&client, &again, halfway, &work, &stop, &|_| {}).await
            else {
                panic!("the resumed run failed");
            };
            let second = paused.join("293.m4a");
            write_final(
                &second,
                &remuxer.header(&tags).unwrap(),
                &work.audio_path(),
                0,
            )
            .unwrap();
            assert_eq!(
                std::fs::read(&first).unwrap(),
                std::fs::read(&second).unwrap()
            );
            std::fs::remove_dir_all(paused).unwrap();
        });
    }
}
