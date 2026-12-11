//! CLAP's front-end: ten seconds of sound as a log-mel picture, the way the
//! network was trained to see it.
//!
//! This reproduces `ClapFeatureExtractor` of Hugging Face `transformers` with
//! the model's `preprocessor_config.json` (`truncation: "rand_trunc"`,
//! `padding: "repeatpad"`) exactly, down to computing the transform in
//! float64 and rounding its result to float32 where the original stores it.
//! A front-end that is only nearly right still "works" but quietly gives
//! worse prints, so `tests/golden.rs` holds it against the original.

use std::sync::Arc;

use realfft::num_complex::Complex;
use realfft::{RealFftPlanner, RealToComplex};

/// The rate the network hears at.
pub const SAMPLE_RATE: u32 = 48_000;
/// Ten seconds: one window of sound.
pub const WINDOW_SAMPLES: usize = 480_000;
/// Time steps in one window's picture.
pub const FRAMES: usize = 1001;
/// Mel bands in each time step.
pub const MELS: usize = 64;

const FFT: usize = 1024;
const HOP: usize = 480;
const BINS: usize = FFT / 2 + 1;
const MIN_HZ: f64 = 50.0;
const MAX_HZ: f64 = 14_000.0;
/// The floor under the mel energies and the dB conversion.
const FLOOR: f64 = 1e-10;

/// The log-mel front-end, with its FFT plan and filter bank made once.
pub struct LogMel {
    fft: Arc<dyn RealToComplex<f64>>,
    window: Vec<f64>,
    /// Each filter's first non-zero bin and its weights from there.
    filters: Vec<(usize, Vec<f64>)>,
}

impl Default for LogMel {
    fn default() -> Self {
        Self::new()
    }
}

impl LogMel {
    pub fn new() -> Self {
        let fft = RealFftPlanner::<f64>::new().plan_fft_forward(FFT);
        // A periodic Hann window.
        let window = (0..FFT)
            .map(|n| 0.5 - 0.5 * (2.0 * std::f64::consts::PI * n as f64 / FFT as f64).cos())
            .collect();
        let filters = filter_bank()
            .into_iter()
            .map(|weights| {
                let first = weights.iter().position(|&w| w > 0.0).unwrap_or(0);
                let last = weights.iter().rposition(|&w| w > 0.0).unwrap_or(0);
                (first, weights[first..=last.max(first)].to_vec())
            })
            .collect();
        Self {
            fft,
            window,
            filters,
        }
    }

    /// The picture of one window of [`WINDOW_SAMPLES`] samples at
    /// [`SAMPLE_RATE`] (shorter audio is [`repeat_pad`]ded first, longer is
    /// cut), laid out time-major: `[FRAMES][MELS]`, as the network's
    /// `[1, 1, 1001, 64]` input wants it.
    pub fn picture(&self, samples: &[f32]) -> Vec<f32> {
        let padded;
        let samples = if samples.len() == WINDOW_SAMPLES {
            samples
        } else {
            padded = repeat_pad(samples);
            &padded
        };
        let centred = reflect_pad(samples, FFT / 2);
        let mut input = self.fft.make_input_vec();
        let mut spectrum = self.fft.make_output_vec();
        let mut scratch = self.fft.make_scratch_vec();
        let mut power = vec![0.0f64; BINS];
        let mut out = Vec::with_capacity(FRAMES * MELS);
        for frame in 0..FRAMES {
            let start = frame * HOP;
            for ((slot, &sample), &weight) in input
                .iter_mut()
                .zip(&centred[start..start + FFT])
                .zip(&self.window)
            {
                *slot = sample * weight;
            }
            // The plan and buffers are sized together, so this cannot fail.
            let _ = self
                .fft
                .process_with_scratch(&mut input, &mut spectrum, &mut scratch);
            for (slot, value) in power.iter_mut().zip(&spectrum) {
                *slot = power_of(*value);
            }
            for (first, weights) in &self.filters {
                let energy: f64 = weights
                    .iter()
                    .zip(&power[*first..])
                    .map(|(w, p)| w * p)
                    .sum();
                out.push((10.0 * energy.max(FLOOR).log10()) as f32);
            }
        }
        out
    }
}

/// `|X|²` the way the original gets it: the transform is kept as float32
/// complex numbers, their magnitude then squared in float64.
fn power_of(value: Complex<f64>) -> f64 {
    let re = f64::from(value.re as f32);
    let im = f64::from(value.im as f32);
    let magnitude = re.hypot(im);
    magnitude * magnitude
}

/// Audio shorter than a window, repeated whole as many times as fits and
/// then padded with silence; longer audio cut to a window.
pub fn repeat_pad(samples: &[f32]) -> Vec<f32> {
    if samples.len() >= WINDOW_SAMPLES || samples.is_empty() {
        let mut out = samples[..samples.len().min(WINDOW_SAMPLES)].to_vec();
        out.resize(WINDOW_SAMPLES, 0.0);
        return out;
    }
    let times = WINDOW_SAMPLES / samples.len();
    let mut out = Vec::with_capacity(WINDOW_SAMPLES);
    for _ in 0..times {
        out.extend_from_slice(samples);
    }
    out.resize(WINDOW_SAMPLES, 0.0);
    out
}

/// numpy's `reflect` padding: mirrored about the edge sample, which is not repeated.
fn reflect_pad(samples: &[f32], pad: usize) -> Vec<f64> {
    let n = samples.len();
    let mut out = Vec::with_capacity(n + 2 * pad);
    out.extend((1..=pad).rev().map(|i| f64::from(samples[i.min(n - 1)])));
    out.extend(samples.iter().map(|&s| f64::from(s)));
    out.extend((1..=pad).map(|i| f64::from(samples[n - 1 - i.min(n - 1)])));
    out
}

/// Slaney's mel scale: linear under 1 kHz, logarithmic above.
fn hz_to_mel(hz: f64) -> f64 {
    if hz >= 1000.0 {
        15.0 + (hz / 1000.0).ln() * 27.0 / 6.4f64.ln()
    } else {
        3.0 * hz / 200.0
    }
}

fn mel_to_hz(mel: f64) -> f64 {
    if mel >= 15.0 {
        1000.0 * ((mel - 15.0) * 6.4f64.ln() / 27.0).exp()
    } else {
        200.0 * mel / 3.0
    }
}

/// The 64 triangular filters over the 513 FFT bins, Slaney-normalized (each
/// triangle scaled to the same area), as `[MELS][BINS]`.
pub(crate) fn filter_bank() -> Vec<Vec<f64>> {
    let low = hz_to_mel(MIN_HZ);
    let high = hz_to_mel(MAX_HZ);
    let edges: Vec<f64> = (0..MELS + 2)
        .map(|i| mel_to_hz(low + (high - low) * i as f64 / (MELS + 1) as f64))
        .collect();
    let nyquist = f64::from(SAMPLE_RATE / 2);
    let bin_hz: Vec<f64> = (0..BINS)
        .map(|k| nyquist * k as f64 / (BINS - 1) as f64)
        .collect();
    (0..MELS)
        .map(|m| {
            let (left, centre, right) = (edges[m], edges[m + 1], edges[m + 2]);
            let scale = 2.0 / (right - left);
            bin_hz
                .iter()
                .map(|&f| {
                    let up = (f - left) / (centre - left);
                    let down = (right - f) / (right - centre);
                    up.min(down).max(0.0) * scale
                })
                .collect()
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_scale_turns_at_a_thousand_hertz_and_comes_back() {
        assert!((hz_to_mel(1000.0) - 15.0).abs() < 1e-12);
        assert!((hz_to_mel(600.0) - 9.0).abs() < 1e-12);
        for hz in [50.0, 700.0, 1000.0, 3000.0, 14_000.0] {
            assert!((mel_to_hz(hz_to_mel(hz)) - hz).abs() < 1e-9);
        }
    }

    #[test]
    fn filters_rise_in_order_and_hold_equal_area() {
        let bank = filter_bank();
        assert_eq!(bank.len(), MELS);
        let peaks: Vec<usize> = bank
            .iter()
            .map(|weights| {
                weights
                    .iter()
                    .enumerate()
                    .max_by(|a, b| a.1.total_cmp(b.1))
                    .unwrap()
                    .0
            })
            .collect();
        assert!(peaks.windows(2).all(|pair| pair[0] <= pair[1]), "{peaks:?}");
        // Nothing under 50 Hz or over 14 kHz.
        let bin_hz = 24_000.0 / 512.0;
        for weights in &bank {
            for (k, &w) in weights.iter().enumerate() {
                if w > 0.0 {
                    let hz = k as f64 * bin_hz;
                    assert!((50.0..=14_000.0).contains(&hz), "{hz}");
                }
            }
        }
        // Slaney's normalization: a triangle of height 2/width has area 1 (in Hz);
        // the upper filters are wide enough for the bins to sample that well.
        for weights in &bank[30..] {
            let area: f64 = weights.iter().sum::<f64>() * bin_hz;
            assert!((area - 1.0).abs() < 0.05, "{area}");
        }
    }

    #[test]
    fn a_pure_tone_lights_its_own_band() {
        let hz = 2000.0;
        let tone: Vec<f32> = (0..WINDOW_SAMPLES)
            .map(|i| {
                (0.5 * (2.0 * std::f64::consts::PI * hz * i as f64 / f64::from(SAMPLE_RATE)).sin())
                    as f32
            })
            .collect();
        let picture = LogMel::new().picture(&tone);
        let frame = &picture[500 * MELS..501 * MELS];
        let loudest = frame
            .iter()
            .enumerate()
            .max_by(|a, b| a.1.total_cmp(b.1))
            .unwrap()
            .0;
        // The band whose centre is nearest 2 kHz.
        let bank = filter_bank();
        let bin = (hz / (24_000.0 / 512.0)).round() as usize;
        let expected = (0..MELS)
            .max_by(|&a, &b| bank[a][bin].total_cmp(&bank[b][bin]))
            .unwrap();
        assert_eq!(loudest, expected);
        // Its level: the Hann-windowed peak of a 0.5 sine is (0.5 · 1024/4)² in
        // power, spread over the main lobe (1.5× in total), times the filter.
        let expected_db = 10.0 * (bank[expected][bin] * (0.5 * 256.0f64).powi(2) * 1.5).log10();
        assert!(
            (f64::from(frame[loudest]) - expected_db).abs() < 1.5,
            "{} vs {expected_db}",
            frame[loudest]
        );
        // Silence sits on the floor.
        let quiet = LogMel::new().picture(&vec![0.0; WINDOW_SAMPLES]);
        assert!(quiet.iter().all(|&db| db == -100.0));
    }

    #[test]
    fn short_audio_repeats_then_pads() {
        let padded = repeat_pad(&[1.0; 200_000]);
        assert_eq!(padded.len(), WINDOW_SAMPLES);
        assert_eq!(padded[399_999], 1.0);
        assert_eq!(padded[400_000], 0.0);
        assert_eq!(repeat_pad(&[]).len(), WINDOW_SAMPLES);
    }

    #[test]
    fn reflect_padding_does_not_repeat_the_edge() {
        assert_eq!(
            reflect_pad(&[1.0, 2.0, 3.0, 4.0], 2),
            [3.0, 2.0, 1.0, 2.0, 3.0, 4.0, 3.0, 2.0]
        );
    }
}
