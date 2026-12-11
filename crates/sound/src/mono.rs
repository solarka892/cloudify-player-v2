//! A stretch of a track as one channel of plain samples, for something that
//! listens to the sound itself (the print of how a track sounds).
//!
//! Two cases:
//! - [`mono_file`]: everything in a short file held in memory (the app's
//!   ~30-second sample of a stream);
//! - [`mono_excerpt_path`]: a saved file of any length, of which only
//!   [`EXCERPT_SECONDS`] are kept, starting [`EXCERPT_AT`] of the way in:
//!   the same part of the song a stream sample covers. A long mix is never
//!   held whole.

use std::collections::VecDeque;
use std::io::Cursor;
use std::ops::ControlFlow;
use std::path::Path;

use crate::decode::Opened;
use crate::error::Result;

/// How much of a saved file is kept.
pub const EXCERPT_SECONDS: f64 = 30.0;
/// Where in a saved file that stretch starts, as a share of its length.
pub const EXCERPT_AT: f64 = 0.35;
/// When the container does not say how long it is, the stretch starts this
/// far in (or, for anything shorter, is the last [`EXCERPT_SECONDS`] there are).
pub const EXCERPT_UNKNOWN_FROM: f64 = 60.0;

/// One channel of audio: the mean of the file's channels.
#[derive(Debug, Clone, PartialEq)]
pub struct Mono {
    pub rate: u32,
    pub samples: Vec<f32>,
    /// Where the samples start in the file, seconds.
    pub from: f64,
    /// The whole file's length, when the container says it.
    pub seconds: Option<f64>,
}

impl Mono {
    /// Seconds of audio held.
    pub fn len_seconds(&self) -> f64 {
        if self.rate == 0 {
            0.0
        } else {
            self.samples.len() as f64 / f64::from(self.rate)
        }
    }
}

/// Decodes all of a short file held in memory (an `.m4a`, `.mp3`, …, named
/// by its extension) to one channel.
pub fn mono_file(bytes: Vec<u8>, extension: &str) -> Result<Mono> {
    let opened = Opened::new(Box::new(Cursor::new(bytes)), extension)?;
    let seconds = length(&opened);
    let mut rate = opened.rate.unwrap_or(0);
    let mut samples = Vec::new();
    opened.each(|piece_rate, channels, _, interleaved| {
        rate = piece_rate;
        samples.extend(interleaved.chunks_exact(channels).map(mean));
        ControlFlow::Continue(())
    })?;
    Ok(Mono {
        rate,
        samples,
        from: 0.0,
        seconds,
    })
}

/// Decodes only [`EXCERPT_SECONDS`] of a file on disk, starting
/// [`EXCERPT_AT`] of the way in (moved earlier when the file is too short for
/// a whole stretch from there). When the container does not say how long it
/// is, the stretch starts at [`EXCERPT_UNKNOWN_FROM`], or is the last stretch
/// of a shorter file.
pub fn mono_excerpt_path(path: &Path) -> Result<Mono> {
    let file = std::fs::File::open(path)?;
    let extension = path
        .extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    let mut opened = Opened::new(Box::new(file), &extension)?;
    let seconds = length(&opened);
    let start = seconds.map(excerpt_start);
    if let Some(start) = start.filter(|&start| start > 0.0) {
        // When the container cannot jump, decoding from the top and skipping still works.
        opened.seek(start);
    }
    let mut pick: Option<Pick> = None;
    opened.each(|rate, channels, at, interleaved| {
        pick.get_or_insert_with(|| Pick::new(rate, start))
            .push(at, channels, interleaved)
    })?;
    Ok(match pick {
        Some(pick) => pick.finish(seconds),
        None => Mono {
            rate: 0,
            samples: Vec::new(),
            from: 0.0,
            seconds,
        },
    })
}

/// Where the stretch of a file `seconds` long starts.
fn excerpt_start(seconds: f64) -> f64 {
    (seconds * EXCERPT_AT)
        .min(seconds - EXCERPT_SECONDS)
        .max(0.0)
}

fn length(opened: &Opened) -> Option<f64> {
    match (opened.frames, opened.rate) {
        (Some(frames), Some(rate)) => Some(frames as f64 / f64::from(rate)),
        _ => None,
    }
}

fn mean(frame: &[f32]) -> f32 {
    frame.iter().sum::<f32>() / frame.len() as f32
}

/// Keeps the frames of one stretch as they decode: the last `keep` frames
/// seen at or after `from`, stopping at `until`. With the start known that is
/// exactly the stretch; with it unknown, the stretch before `until` or the
/// end of a shorter file.
struct Pick {
    rate: u32,
    from: u64,
    until: u64,
    keep: usize,
    ring: VecDeque<f32>,
    /// The frame just after the last one kept.
    end: u64,
}

impl Pick {
    fn new(rate: u32, start: Option<f64>) -> Self {
        let frames = |seconds: f64| (seconds * f64::from(rate)).round() as u64;
        let keep = frames(EXCERPT_SECONDS);
        let (from, until) = match start {
            Some(start) => (frames(start), frames(start) + keep),
            None => (0, frames(EXCERPT_UNKNOWN_FROM) + keep),
        };
        Self {
            rate,
            from,
            until,
            keep: keep as usize,
            ring: VecDeque::with_capacity(keep as usize),
            end: from,
        }
    }

    fn push(&mut self, at: u64, channels: usize, interleaved: &[f32]) -> ControlFlow<()> {
        for (offset, frame) in interleaved.chunks_exact(channels).enumerate() {
            let position = at + offset as u64;
            if position < self.from {
                continue;
            }
            if position >= self.until {
                return ControlFlow::Break(());
            }
            if self.ring.len() == self.keep {
                self.ring.pop_front();
            }
            self.ring.push_back(mean(frame));
            self.end = position + 1;
        }
        ControlFlow::Continue(())
    }

    fn finish(self, seconds: Option<f64>) -> Mono {
        let first = self.end.saturating_sub(self.ring.len() as u64);
        Mono {
            rate: self.rate,
            from: first as f64 / f64::from(self.rate.max(1)),
            samples: self.ring.into(),
            seconds,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A 16-bit stereo PCM WAV whose two channels differ but average to `value(i)`.
    fn wav(rate: u32, frames: u32, value: impl Fn(u32) -> f32) -> Vec<u8> {
        let channels = 2u16;
        let data_len = frames * 2 * u32::from(channels);
        let mut bytes = Vec::new();
        bytes.extend_from_slice(b"RIFF");
        bytes.extend_from_slice(&(36 + data_len).to_le_bytes());
        bytes.extend_from_slice(b"WAVEfmt ");
        bytes.extend_from_slice(&16u32.to_le_bytes());
        bytes.extend_from_slice(&1u16.to_le_bytes());
        bytes.extend_from_slice(&channels.to_le_bytes());
        bytes.extend_from_slice(&rate.to_le_bytes());
        bytes.extend_from_slice(&(rate * 2 * u32::from(channels)).to_le_bytes());
        bytes.extend_from_slice(&(2 * channels).to_le_bytes());
        bytes.extend_from_slice(&16u16.to_le_bytes());
        bytes.extend_from_slice(b"data");
        bytes.extend_from_slice(&data_len.to_le_bytes());
        for i in 0..frames {
            let level = value(i);
            let left = ((0.9 * level + 0.1) * 32_767.0) as i16;
            let right = ((1.1 * level - 0.1) * 32_767.0) as i16;
            bytes.extend_from_slice(&left.to_le_bytes());
            bytes.extend_from_slice(&right.to_le_bytes());
        }
        bytes
    }

    /// A slow ramp that says where in the file a sample came from: 0 at the
    /// start, 1 at `total` frames.
    fn ramp(total: u32) -> impl Fn(u32) -> f32 {
        move |i| i as f32 / total as f32
    }

    #[test]
    fn a_file_in_memory_decodes_whole_to_one_channel() {
        let rate = 8000;
        let bytes = wav(rate, rate * 3, |i| if i % 2 == 0 { 0.5 } else { -0.25 });
        let mono = mono_file(bytes, "wav").unwrap();
        assert_eq!(mono.rate, rate);
        assert_eq!(mono.samples.len(), (rate * 3) as usize);
        assert!((mono.samples[0] - 0.5).abs() < 1e-3);
        assert!((mono.samples[1] + 0.25).abs() < 1e-3);
        assert_eq!(mono.from, 0.0);
        assert!((mono.seconds.unwrap() - 3.0).abs() < 1e-6);
        assert!((mono.len_seconds() - 3.0).abs() < 1e-6);
    }

    #[test]
    fn stereo_is_averaged() {
        let mut pick = Pick::new(10, Some(0.0));
        assert!(pick.push(0, 2, &[1.0, 0.0, 0.5, -0.5]).is_continue());
        let mono = pick.finish(None);
        assert_eq!(mono.samples, [0.5, 0.0]);
    }

    fn excerpt_of(rate: u32, seconds: u32) -> Mono {
        let folder =
            std::env::temp_dir().join(format!("cloudify-mono-{}-{seconds}", std::process::id()));
        std::fs::create_dir_all(&folder).unwrap();
        let path = folder.join("ramp.wav");
        let total = rate * seconds;
        std::fs::write(&path, wav(rate, total, ramp(total))).unwrap();
        let mono = mono_excerpt_path(&path).unwrap();
        std::fs::remove_dir_all(folder).unwrap();
        mono
    }

    #[test]
    fn a_saved_file_gives_thirty_seconds_from_a_third_of_the_way_in() {
        let rate = 4000;
        let mono = excerpt_of(rate, 200);
        assert_eq!(mono.samples.len(), (rate * 30) as usize);
        assert!((mono.from - 70.0).abs() < 0.01, "{}", mono.from);
        assert!((mono.seconds.unwrap() - 200.0).abs() < 1e-6);
        // The ramp says where the first and last samples were in the file.
        assert!((mono.samples[0] - 0.35).abs() < 1e-3, "{}", mono.samples[0]);
        let last = *mono.samples.last().unwrap();
        assert!((last - 0.5).abs() < 1e-3, "{last}");
    }

    #[test]
    fn a_short_saved_file_gives_its_last_thirty_seconds_or_all_of_it() {
        let rate = 4000;
        let mono = excerpt_of(rate, 40);
        assert_eq!(mono.samples.len(), (rate * 30) as usize);
        assert!((mono.from - 10.0).abs() < 0.01, "{}", mono.from);
        let mono = excerpt_of(rate, 12);
        assert_eq!(mono.samples.len(), (rate * 12) as usize);
        assert_eq!(mono.from, 0.0);
    }

    /// Pieces of `piece` frames with a ramp in them, handed in as a decoder would.
    fn feed(pick: &mut Pick, frames: u64, piece: u64) {
        let mut at = 0;
        while at < frames {
            let len = piece.min(frames - at);
            let samples: Vec<f32> = (at..at + len).map(|i| i as f32).collect();
            if pick.push(at, 1, &samples).is_break() {
                return;
            }
            at += len;
        }
    }

    #[test]
    fn without_a_length_it_starts_a_minute_in() {
        let rate = 100;
        let mut pick = Pick::new(rate, None);
        feed(&mut pick, 600 * u64::from(rate), 37);
        let mono = pick.finish(None);
        assert_eq!(mono.samples.len(), 30 * rate as usize);
        assert_eq!(mono.from, 60.0);
        assert_eq!(mono.samples[0], 6000.0);
    }

    #[test]
    fn without_a_length_a_short_file_gives_its_last_thirty_seconds() {
        let rate = 100;
        let mut pick = Pick::new(rate, None);
        feed(&mut pick, 70 * u64::from(rate), 37);
        let mono = pick.finish(None);
        assert_eq!(mono.samples.len(), 30 * rate as usize);
        assert_eq!(mono.from, 40.0);
        assert_eq!(*mono.samples.last().unwrap(), 6999.0);
    }

    #[test]
    fn not_audio_is_an_error() {
        assert!(mono_file(b"not audio".to_vec(), "mp3").is_err());
    }
}
