//! A file's outline: how loud it is along its length, for drawing a waveform.

use crate::analyze::decode_each;
use crate::error::Result;

/// Pieces this long are measured first, then gathered into the points asked for.
const PIECE_SECONDS: f64 = 0.05;

/// A file's outline. Mirrored by `LocalWaveform` in the window.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Peaks {
    /// The file's length, in seconds, as decoded.
    pub seconds: f64,
    /// The loudest sample in each even step across the file, 0…1.
    pub peaks: Vec<f32>,
}

/// Decodes a file on disk and measures its outline at `points` even steps.
pub fn peaks_path(path: &std::path::Path, points: usize) -> Result<Peaks> {
    let file = std::fs::File::open(path)?;
    let extension = path
        .extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or_default()
        .to_owned();
    let mut outline = Outline::default();
    decode_each(Box::new(file), &extension, |rate, channels, samples| {
        outline.push(rate, channels, samples);
    })?;
    Ok(outline.finish(points))
}

/// Peaks of short pieces, gathered as the audio decodes.
#[derive(Default)]
struct Outline {
    rate: u32,
    piece: usize,
    fill: usize,
    loudest: f32,
    pieces: Vec<f32>,
    frames: u64,
}

impl Outline {
    fn push(&mut self, rate: u32, channels: usize, interleaved: &[f32]) {
        if self.rate == 0 {
            self.rate = rate.max(1);
            self.piece = ((f64::from(self.rate) * PIECE_SECONDS) as usize).max(1);
        }
        for frame in interleaved.chunks_exact(channels.max(1)) {
            let loudest = frame
                .iter()
                .fold(0f32, |most, sample| most.max(sample.abs()));
            self.loudest = self.loudest.max(loudest);
            self.fill += 1;
            self.frames += 1;
            if self.fill == self.piece {
                self.pieces.push(self.loudest.min(1.0));
                self.loudest = 0.0;
                self.fill = 0;
            }
        }
    }

    fn finish(mut self, points: usize) -> Peaks {
        if self.fill > 0 {
            self.pieces.push(self.loudest.min(1.0));
        }
        let seconds = if self.rate == 0 {
            0.0
        } else {
            self.frames as f64 / f64::from(self.rate)
        };
        Peaks {
            seconds,
            peaks: gather(&self.pieces, points),
        }
    }
}

/// `pieces` gathered into `points` even steps, each the loudest of its share.
fn gather(pieces: &[f32], points: usize) -> Vec<f32> {
    if pieces.is_empty() || points == 0 {
        return Vec::new();
    }
    (0..points)
        .map(|i| {
            let from = (i * pieces.len() / points).min(pieces.len() - 1);
            let to = ((i + 1) * pieces.len() / points).clamp(from + 1, pieces.len());
            pieces[from..to]
                .iter()
                .fold(0f32, |most, &peak| most.max(peak))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn gathers_pieces_into_even_steps() {
        assert_eq!(gather(&[0.1, 0.5, 0.2, 0.9], 2), [0.5, 0.9]);
        // Fewer pieces than points: each piece is spread out.
        assert_eq!(gather(&[0.3, 0.6], 4), [0.3, 0.3, 0.6, 0.6]);
        assert!(gather(&[], 4).is_empty());
    }

    #[test]
    fn measures_the_outline_and_the_length() {
        let mut outline = Outline::default();
        // One second of stereo at 100 Hz: quiet, then loud.
        let mut samples = Vec::new();
        for frame in 0..100 {
            let level: f32 = if frame < 50 { 0.1 } else { -0.8 };
            samples.extend([level, level / 2.0]);
        }
        outline.push(100, 2, &samples);
        let peaks = outline.finish(2);
        assert!((peaks.seconds - 1.0).abs() < 1e-9);
        assert_eq!(peaks.peaks, [0.1, 0.8]);
    }
}
