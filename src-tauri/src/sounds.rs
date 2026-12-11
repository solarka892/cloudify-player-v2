//! How tracks sound, measured once each and kept in the stash: loudness
//! (for playing every track equally loud), and tempo, energy and brightness
//! (for the selection).
//!
//! A saved track is measured whole, from its file. Any other track is
//! measured on about thirty seconds from the middle of its stream — three
//! of SoundCloud's ten-second segments from a third of the way in — which is
//! a few hundred kilobytes, and says how the body of the song sounds rather
//! than its intro. One measurement at a time, so playing never waits behind
//! a crowd of them.
//!
//! Whatever audio a measurement reads is also handed to the hearing
//! (`ears.rs`), which makes the track's print in the background; a track
//! measured before there was a model gets its audio once more, for the
//! print only, the next time it is played.

use serde::{Deserialize, Serialize};
use sound::id3::strip_id3;
use sound::{ANALYSER_VERSION, Remuxer, SoundProfile, Tags, analyse_file, analyse_path};
use soundcloud::{Client, Stream};
use stash::StoredSound;
use tokio::sync::Semaphore;
use url::Url;

use crate::downloads::{DownloadsState, Shape, now_ms, shape_of};
use crate::ears::{Audio, EarsState};
use crate::error::{CommandError, CommandResult};
use crate::local_files::LocalFilesState;
use crate::stash_file::SharedStash;

/// Segments measured from a stream (about ten seconds each).
const SEGMENTS: usize = 3;
/// Where in the track they start, as a share of its length.
const FROM: f64 = 0.35;
/// A progressive MP3 is read from this byte (about a minute and a half in at
/// 128 kbps) for this many bytes (about forty seconds).
const MP3_FROM: u64 = 1_500_000;
const MP3_BYTES: usize = 640_000;

/// What is known of one track. Mirrored by `KnownSound` in `src/api/sound.ts`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KnownSound {
    pub track_id: u64,
    pub profile: SoundProfile,
    /// Measured on the whole track (its saved file), not on a part.
    pub whole: bool,
}

/// About thirty seconds of a track's stream, as a file the decoder reads.
pub(crate) struct Sample {
    pub bytes: Vec<u8>,
    pub extension: &'static str,
    /// The whole track's length, seconds, when the stream says it (an HLS
    /// playlist does, unless it is a preview; a progressive MP3 does not).
    pub seconds: Option<f64>,
    /// SoundCloud gave a 30-second preview, not the track.
    pub preview: bool,
}

/// How a measurement is kept in the stash.
#[derive(Serialize, Deserialize)]
struct Kept {
    profile: SoundProfile,
    whole: bool,
}

pub struct SoundsState {
    stash: Result<SharedStash, String>,
    one_at_a_time: Semaphore,
}

impl SoundsState {
    pub fn new(stash: Result<SharedStash, String>) -> Self {
        Self {
            stash,
            one_at_a_time: Semaphore::new(1),
        }
    }

    fn stash(&self) -> CommandResult<&SharedStash> {
        self.stash
            .as_ref()
            .map_err(|reason| CommandError::Storage(reason.clone()))
    }

    /// What is already known of these tracks (measured by this analyser).
    pub fn known(&self, track_ids: &[u64]) -> CommandResult<Vec<KnownSound>> {
        let stored = self
            .stash()?
            .lock()
            .sounds(track_ids)
            .map_err(|error| CommandError::Storage(error.to_string()))?;
        Ok(stored.into_iter().filter_map(read).collect())
    }

    /// The track's sound: known already, or measured now. `None` when it holds no sound.
    pub async fn measure(
        &self,
        client: &Client,
        downloads: &DownloadsState,
        local: &LocalFilesState,
        ears: &EarsState,
        track_id: u64,
    ) -> CommandResult<Option<KnownSound>> {
        // An own file is measured whole, from where it is.
        let own = local.path(track_id);
        if let Some(known) = self.known(&[track_id])?.into_iter().next() {
            // A part measured earlier gives way once the whole track is saved.
            if known.whole || downloads.file(track_id).is_none() {
                hear_known(client, downloads, own, ears, track_id);
                return Ok(Some(known));
            }
        }
        let _turn = self
            .one_at_a_time
            .acquire()
            .await
            .map_err(|_| CommandError::App("measuring stopped".into()))?;
        // Someone may have measured it while this waited its turn.
        if let Some(known) = self.known(&[track_id])?.into_iter().next()
            && (known.whole || downloads.file(track_id).is_none())
        {
            hear_known(client, downloads, own, ears, track_id);
            return Ok(Some(known));
        }
        let saved = downloads.file(track_id).map(|(path, _)| path).or(own);
        // The same audio goes to the hearing once the profile is made: the
        // player waits on the profile, the print waits on nobody.
        let (profile, whole, heard) = match saved {
            Some(path) => {
                let heard = ears
                    .wants(track_id)
                    .then(|| (Audio::File(path.clone()), None));
                (blocking(move || analyse_path(&path)).await?, true, heard)
            }
            None => {
                let Sample {
                    bytes,
                    extension,
                    seconds,
                    preview,
                } = sample(client, track_id).await?;
                // About half a megabyte: a copy costs less than hearing it later from the network.
                // A preview is not the track: its print waits for the whole stream.
                let heard = (ears.wants(track_id) && !preview).then(|| {
                    let audio = Audio::Sample {
                        bytes: bytes.clone(),
                        extension: extension.to_owned(),
                    };
                    (audio, seconds)
                });
                (
                    blocking(move || analyse_file(bytes, extension)).await?,
                    false,
                    heard,
                )
            }
        };
        if let Some((audio, seconds)) = heard {
            ears.hear_later(track_id, audio, seconds);
        }
        let Some(profile) = profile else {
            return Ok(None);
        };
        let kept = Kept { profile, whole };
        self.stash()?
            .lock()
            .save_sound(&StoredSound {
                track_id,
                version: ANALYSER_VERSION,
                profile: serde_json::to_value(&kept).unwrap_or_default(),
                measured_at: now_ms(),
            })
            .map_err(|error| CommandError::Storage(error.to_string()))?;
        Ok(Some(KnownSound {
            track_id,
            profile: kept.profile,
            whole,
        }))
    }

    /// Forgets every measurement; returns how many there were.
    pub fn forget(&self) -> CommandResult<u64> {
        self.stash()?
            .lock()
            .forget_sounds()
            .map_err(|error| CommandError::Storage(error.to_string()))
    }
}

/// A track already measured but not yet heard (the model came later): its
/// audio once more, for the print only, in the background. A saved file is
/// read from disk; otherwise the same sample is fetched again. `wants` keeps
/// this to once per track per model.
fn hear_known(
    client: &Client,
    downloads: &DownloadsState,
    own: Option<std::path::PathBuf>,
    ears: &EarsState,
    track_id: u64,
) {
    if !ears.wants(track_id) {
        return;
    }
    if let Some(path) = downloads.file(track_id).map(|(path, _)| path).or(own) {
        ears.hear_later(track_id, Audio::File(path), None);
        return;
    }
    let client = client.clone();
    ears.fetch_and_hear(track_id, async move {
        match sample(&client, track_id).await {
            Ok(sample) if sample.preview => None,
            Ok(sample) => Some((
                Audio::Sample {
                    bytes: sample.bytes,
                    extension: sample.extension.to_owned(),
                },
                sample.seconds,
            )),
            Err(error) => {
                eprintln!("cloudify: no audio of track {track_id} to hear: {error}");
                None
            }
        }
    });
}

pub(crate) fn read(stored: StoredSound) -> Option<KnownSound> {
    if stored.version != ANALYSER_VERSION {
        return None;
    }
    let kept: Kept = serde_json::from_value(stored.profile).ok()?;
    Some(KnownSound {
        track_id: stored.track_id,
        profile: kept.profile,
        whole: kept.whole,
    })
}

async fn blocking<T: Send + 'static>(
    job: impl FnOnce() -> sound::Result<T> + Send + 'static,
) -> CommandResult<T> {
    tokio::task::spawn_blocking(job)
        .await
        .map_err(|_| CommandError::App("measuring stopped".into()))?
        .map_err(|error| CommandError::App(error.to_string()))
}

/// About thirty seconds of the track's stream, as a file the decoder reads.
pub(crate) async fn sample(client: &Client, track_id: u64) -> CommandResult<Sample> {
    let stream = client.stream(track_id).await?;
    let preview = stream.preview;
    let sample = |bytes, extension, seconds: Option<f64>| Sample {
        bytes,
        extension,
        // A preview's playlist is the preview's length, not the track's.
        seconds: seconds.filter(|_| !preview),
        preview,
    };
    let shape = shape_of(&stream)
        .ok_or_else(|| CommandError::App(format!("cannot measure {}", stream.mime_type)))?;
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
            for segment in middle(&playlist.segments) {
                let bytes = client.media(segment.url.as_str()).await?;
                remuxer
                    .push_segment(&bytes, &mut data)
                    .map_err(|error| CommandError::App(error.to_string()))?;
            }
            let mut file = remuxer
                .header(&Tags::default())
                .map_err(|error| CommandError::App(error.to_string()))?;
            file.extend_from_slice(&data);
            Ok(sample(file, "m4a", length(&playlist)))
        }
        Shape::Mp3Segments => {
            let playlist = playlist(client, &stream).await?;
            let mut file = Vec::new();
            for segment in middle(&playlist.segments) {
                let bytes = client.media(segment.url.as_str()).await?;
                file.extend_from_slice(strip_id3(&bytes));
            }
            Ok(sample(file, "mp3", length(&playlist)))
        }
        Shape::Progressive => {
            let mut body = match client.media_body(&stream.url, MP3_FROM).await {
                Ok(body) => body,
                // Shorter than that: from the start, then.
                Err(_) => client.media_body(&stream.url, 0).await?,
            };
            let mut file = Vec::with_capacity(MP3_BYTES);
            while file.len() < MP3_BYTES {
                match body.chunk().await? {
                    Some(chunk) => file.extend_from_slice(&chunk),
                    None => break,
                }
            }
            Ok(sample(file, "mp3", None))
        }
    }
}

async fn playlist(client: &Client, stream: &Stream) -> CommandResult<sound::MediaPlaylist> {
    let text = client.media(&stream.url).await?;
    let base = Url::parse(&stream.url).map_err(|_| CommandError::App("a bad stream URL".into()))?;
    sound::parse_media_playlist(&String::from_utf8_lossy(&text), &base)
        .map_err(|error| CommandError::App(error.to_string()))
}

/// The whole track's length: every segment of the playlist, not just those fetched.
fn length(playlist: &sound::MediaPlaylist) -> Option<f64> {
    let seconds = playlist.duration();
    (seconds > 0.0).then_some(seconds)
}

/// The segments to measure: `SEGMENTS` of them from `FROM` of the way in.
fn middle(segments: &[sound::Segment]) -> &[sound::Segment] {
    let count = SEGMENTS.min(segments.len());
    let start = ((segments.len() as f64 * FROM) as usize).min(segments.len() - count);
    &segments[start..start + count]
}

#[cfg(test)]
mod tests {
    use super::*;

    fn segments(count: usize) -> Vec<sound::Segment> {
        (0..count)
            .map(|i| sound::Segment {
                url: Url::parse(&format!("https://cdn.example/{i}.m4s")).unwrap(),
                duration: 10.0,
            })
            .collect()
    }

    fn names(picked: &[sound::Segment]) -> Vec<String> {
        picked.iter().map(|s| s.url.path().to_owned()).collect()
    }

    /// Measures thirty seconds of "Flickermood" from SoundCloud. Run with
    /// `cargo test -p cloudify -- --ignored --nocapture`.
    #[test]
    #[ignore = "talks to the real SoundCloud"]
    fn measures_a_real_stream() {
        let runtime = tokio::runtime::Builder::new_multi_thread()
            .enable_all()
            .build()
            .unwrap();
        runtime.block_on(async {
            let client = Client::new().unwrap();
            let sample = sample(&client, 293).await.unwrap();
            println!("{:?} s in all", sample.seconds);
            assert!(sample.seconds.is_none_or(|seconds| seconds > 60.0));
            let profile = analyse_file(sample.bytes, sample.extension)
                .unwrap()
                .expect("sound");
            println!("{profile:?}");
            assert!(
                (25.0..35.0).contains(&profile.seconds),
                "{}",
                profile.seconds
            );
            assert!((-30.0..-3.0).contains(&profile.lufs), "{}", profile.lufs);
            // Decoded lossy audio may overshoot full scale a little.
            assert!(profile.peak_db <= 3.0, "{}", profile.peak_db);
            assert!(profile.brightness > 0.1, "{}", profile.brightness);
        });
    }

    #[test]
    fn measures_the_body_of_the_song() {
        assert_eq!(names(middle(&segments(22))), ["/7.m4s", "/8.m4s", "/9.m4s"]);
        assert_eq!(names(middle(&segments(3))), ["/0.m4s", "/1.m4s", "/2.m4s"]);
        assert_eq!(names(middle(&segments(2))), ["/0.m4s", "/1.m4s"]);
    }
}
