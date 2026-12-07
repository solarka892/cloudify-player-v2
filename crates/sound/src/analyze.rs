//! What a track sounds like, measured from its audio.
//!
//! - **Loudness**: integrated loudness by ITU-R BS.1770-4 / EBU R 128
//!   (K-weighting, 400 ms blocks with 75 % overlap, the absolute gate at
//!   −70 LUFS and the relative gate 10 LU under), and the loudest sample.
//!   This is what levels tracks against each other.
//! - **Brightness**: where the spectrum's centre of mass sits, from dark
//!   (500 Hz) to bright (5 kHz).
//! - **Tempo**: the onset strength (spectral flux) correlated with itself;
//!   the strongest period between 60 and 200 BPM, nudged towards 120 the
//!   way people hear tempo, and how sure that is.
//! - **Energy**: loud, pulsing and bright together, as one 0…1 figure.
//!
//! [`Meter`] takes the audio in pieces, so a long mix is measured without
//! holding it all; [`analyse_file`] decodes an MP4 (AAC) or MP3 and feeds it.

use std::io::Cursor;
use std::sync::Arc;

use realfft::{RealFftPlanner, RealToComplex};
use serde::{Deserialize, Serialize};
use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::{CODEC_TYPE_NULL, DecoderOptions};
use symphonia::core::errors::Error as Decode;
use symphonia::core::formats::FormatOptions;
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::probe::Hint;

use crate::error::{Error, Result};

/// Raised whenever what is measured changes; older measurements are taken again.
pub const ANALYSER_VERSION: u32 = 1;

/// Spectral work stops after this much audio: a mix is judged by its first ten minutes.
const SPECTRUM_SECONDS: f64 = 600.0;
const FRAME: usize = 1024;
const HOP: usize = 512;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SoundProfile {
    /// Integrated loudness, LUFS.
    pub lufs: f64,
    /// The loudest sample, dBFS.
    pub peak_db: f64,
    /// Beats per minute, when the beat is clear enough to name.
    pub bpm: Option<f64>,
    /// 0…1: how clear the beat is.
    pub bpm_confidence: f64,
    /// 0…1: loud, pulsing and bright is high.
    pub energy: f64,
    /// 0…1: from dark (500 Hz and under) to bright (5 kHz and over).
    pub brightness: f64,
    /// Seconds of audio it was measured on.
    pub seconds: f64,
}

/// Decodes an MP4 (AAC) or an MP3 held in memory and measures it; `None`
/// when it holds no sound.
pub fn analyse_file(bytes: Vec<u8>, extension: &str) -> Result<Option<SoundProfile>> {
    analyse(Box::new(Cursor::new(bytes)), extension)
}

/// The same, read from a file on disk as it decodes (a long mix is never
/// held in memory whole).
pub fn analyse_path(path: &std::path::Path) -> Result<Option<SoundProfile>> {
    let file = std::fs::File::open(path)?;
    let extension = path
        .extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or_default()
        .to_owned();
    analyse(Box::new(file), &extension)
}

fn analyse(
    source: Box<dyn symphonia::core::io::MediaSource>,
    extension: &str,
) -> Result<Option<SoundProfile>> {
    let mut meter: Option<Meter> = None;
    decode_each(source, extension, |rate, channels, samples| {
        meter
            .get_or_insert_with(|| Meter::new(rate, channels))
            .push(samples);
    })?;
    Ok(meter.and_then(Meter::finish))
}

/// Decodes audio and hands each decoded piece on as interleaved samples,
/// with its sample rate and channel count.
pub(crate) fn decode_each(
    source: Box<dyn symphonia::core::io::MediaSource>,
    extension: &str,
    mut each: impl FnMut(u32, usize, &[f32]),
) -> Result<()> {
    let source = MediaSourceStream::new(source, Default::default());
    let mut hint = Hint::new();
    hint.with_extension(extension);
    let probed = symphonia::default::get_probe()
        .format(
            &hint,
            source,
            &FormatOptions::default(),
            &MetadataOptions::default(),
        )
        .map_err(|error| Error::Decode(error.to_string()))?;
    let mut format = probed.format;
    let track = format
        .tracks()
        .iter()
        .find(|track| track.codec_params.codec != CODEC_TYPE_NULL)
        .ok_or_else(|| Error::Decode("no audio track".into()))?;
    let track_id = track.id;
    let mut decoder = symphonia::default::get_codecs()
        .make(&track.codec_params, &DecoderOptions::default())
        .map_err(|error| Error::Decode(error.to_string()))?;
    let mut buffer: Option<SampleBuffer<f32>> = None;
    loop {
        let packet = match format.next_packet() {
            Ok(packet) => packet,
            Err(Decode::IoError(error)) if error.kind() == std::io::ErrorKind::UnexpectedEof => {
                break;
            }
            Err(Decode::ResetRequired) => break,
            Err(error) => return Err(Error::Decode(error.to_string())),
        };
        if packet.track_id() != track_id {
            continue;
        }
        let decoded = match decoder.decode(&packet) {
            Ok(decoded) => decoded,
            // A damaged frame is skipped, as players do.
            Err(Decode::DecodeError(_)) => continue,
            Err(error) => return Err(Error::Decode(error.to_string())),
        };
        let spec = *decoded.spec();
        let needed = decoded.capacity() as u64;
        let fits = buffer.as_ref().is_some_and(|buffer| {
            buffer.capacity() as u64 >= needed * spec.channels.count() as u64
        });
        if !fits {
            buffer = Some(SampleBuffer::new(needed, spec));
        }
        let Some(buffer) = buffer.as_mut() else {
            continue;
        };
        buffer.copy_interleaved_ref(decoded);
        each(spec.rate, spec.channels.count(), buffer.samples());
    }
    Ok(())
}

/// A K-weighting stage: one biquad, its state per channel.
#[derive(Clone)]
struct Biquad {
    b: [f64; 3],
    a: [f64; 2],
    state: Vec<[f64; 2]>,
}

impl Biquad {
    fn run(&mut self, channel: usize, x: f64) -> f64 {
        let state = &mut self.state[channel];
        // Transposed direct form II.
        let y = self.b[0] * x + state[0];
        state[0] = self.b[1] * x - self.a[0] * y + state[1];
        state[1] = self.b[2] * x - self.a[1] * y;
        y
    }
}

/// BS.1770's two K-weighting stages for any sample rate (the formulas
/// libebur128 uses: a high shelf, then the RLB high-pass).
fn k_weighting(rate: u32, channels: usize) -> (Biquad, Biquad) {
    let fs = f64::from(rate);
    let shelf = {
        let f0 = 1_681.974_450_955_533;
        let gain = 3.999_843_853_973_347;
        let q = 0.707_175_236_955_419_6;
        let k = (std::f64::consts::PI * f0 / fs).tan();
        let vh = 10f64.powf(gain / 20.0);
        let vb = vh.powf(0.499_666_774_154_541_6);
        let a0 = 1.0 + k / q + k * k;
        Biquad {
            b: [
                (vh + vb * k / q + k * k) / a0,
                2.0 * (k * k - vh) / a0,
                (vh - vb * k / q + k * k) / a0,
            ],
            a: [2.0 * (k * k - 1.0) / a0, (1.0 - k / q + k * k) / a0],
            state: vec![[0.0; 2]; channels],
        }
    };
    let high_pass = {
        let f0 = 38.135_470_876_024_44;
        let q = 0.500_327_037_323_877_3;
        let k = (std::f64::consts::PI * f0 / fs).tan();
        let a0 = 1.0 + k / q + k * k;
        Biquad {
            b: [1.0, -2.0, 1.0],
            a: [2.0 * (k * k - 1.0) / a0, (1.0 - k / q + k * k) / a0],
            state: vec![[0.0; 2]; channels],
        }
    };
    (shelf, high_pass)
}

/// Measures audio handed in as interleaved pieces.
pub struct Meter {
    rate: u32,
    channels: usize,
    shelf: Biquad,
    high_pass: Biquad,
    /// Samples per 100 ms step of the loudness blocks.
    step: usize,
    step_fill: usize,
    step_sum: Vec<f64>,
    /// Mean square per 100 ms step, summed over channels (K-weighted).
    steps: Vec<f64>,
    peak: f32,
    frames: u64,
    // The spectrum, on the mono mix.
    fft: Arc<dyn RealToComplex<f32>>,
    window: Vec<f32>,
    mono: Vec<f32>,
    input: Vec<f32>,
    spectrum: Vec<realfft::num_complex::Complex<f32>>,
    scratch: Vec<realfft::num_complex::Complex<f32>>,
    previous: Vec<f32>,
    /// Onset strength per hop.
    flux: Vec<f32>,
    centroid_weighted: f64,
    centroid_weight: f64,
    spectrum_frames: usize,
}

impl Meter {
    pub fn new(rate: u32, channels: usize) -> Self {
        let channels = channels.max(1);
        let (shelf, high_pass) = k_weighting(rate, channels);
        let mut planner = RealFftPlanner::<f32>::new();
        let fft = planner.plan_fft_forward(FRAME);
        let spectrum = fft.make_output_vec();
        let scratch = fft.make_scratch_vec();
        let window = (0..FRAME)
            .map(|i| {
                let phase = 2.0 * std::f32::consts::PI * i as f32 / FRAME as f32;
                0.5 - 0.5 * phase.cos()
            })
            .collect();
        Self {
            rate,
            channels,
            shelf,
            high_pass,
            step: (rate as usize / 10).max(1),
            step_fill: 0,
            step_sum: vec![0.0; channels],
            steps: Vec::new(),
            peak: 0.0,
            frames: 0,
            fft,
            window,
            mono: Vec::with_capacity(FRAME * 2),
            input: vec![0.0; FRAME],
            previous: vec![0.0; spectrum.len()],
            spectrum,
            scratch,
            flux: Vec::new(),
            centroid_weighted: 0.0,
            centroid_weight: 0.0,
            spectrum_frames: 0,
        }
    }

    /// Takes the next piece of interleaved samples.
    pub fn push(&mut self, interleaved: &[f32]) {
        let spectral_limit = (SPECTRUM_SECONDS * f64::from(self.rate)) as u64;
        for frame in interleaved.chunks_exact(self.channels) {
            let mut mono = 0.0f32;
            for (channel, &sample) in frame.iter().enumerate() {
                self.peak = self.peak.max(sample.abs());
                mono += sample;
                let weighted = self
                    .high_pass
                    .run(channel, self.shelf.run(channel, f64::from(sample)));
                self.step_sum[channel] += weighted * weighted;
            }
            self.step_fill += 1;
            if self.step_fill == self.step {
                let power: f64 = self.step_sum.iter().map(|sum| sum / self.step as f64).sum();
                self.steps.push(power);
                self.step_sum.iter_mut().for_each(|sum| *sum = 0.0);
                self.step_fill = 0;
            }
            if self.frames < spectral_limit {
                self.mono.push(mono / self.channels as f32);
                if self.mono.len() >= FRAME {
                    self.spectral_frame();
                    self.mono.drain(..HOP);
                }
            }
            self.frames += 1;
        }
    }

    fn spectral_frame(&mut self) {
        for (slot, (sample, weight)) in self
            .input
            .iter_mut()
            .zip(self.mono.iter().zip(&self.window))
        {
            *slot = sample * weight;
        }
        if self
            .fft
            .process_with_scratch(&mut self.input, &mut self.spectrum, &mut self.scratch)
            .is_err()
        {
            return;
        }
        let bin_hz = self.rate as f32 / FRAME as f32;
        let mut flux = 0.0f32;
        let mut magnitude_sum = 0.0f64;
        let mut weighted = 0.0f64;
        for (bin, (value, before)) in self
            .spectrum
            .iter()
            .zip(self.previous.iter_mut())
            .enumerate()
        {
            let magnitude = value.norm();
            let compressed = (1.0 + 100.0 * magnitude).ln();
            flux += (compressed - *before).max(0.0);
            *before = compressed;
            // The centre of mass of the magnitudes (not the powers, which the bass would own).
            magnitude_sum += f64::from(magnitude);
            weighted += f64::from(magnitude) * f64::from(bin as f32 * bin_hz);
        }
        self.flux.push(flux);
        if magnitude_sum > 1e-3 {
            // Louder frames say more about how the track sounds.
            let centroid = weighted / magnitude_sum;
            self.centroid_weighted += centroid * magnitude_sum;
            self.centroid_weight += magnitude_sum;
        }
        self.spectrum_frames += 1;
    }

    /// The measurement, or `None` when there was no sound worth measuring.
    pub fn finish(self) -> Option<SoundProfile> {
        let seconds = self.frames as f64 / f64::from(self.rate);
        let lufs = integrated_loudness(&self.steps)?;
        let peak_db = 20.0 * f64::from(self.peak.max(1e-9)).log10();
        let brightness = if self.centroid_weight > 0.0 {
            let centroid = self.centroid_weighted / self.centroid_weight;
            ((centroid.max(1.0) / 500.0).log2() / 10f64.log2()).clamp(0.0, 1.0)
        } else {
            0.0
        };
        let hops_per_second = f64::from(self.rate) / HOP as f64;
        let (bpm, bpm_confidence) = tempo(&self.flux, hops_per_second);
        let loud = ((lufs + 30.0) / 22.0).clamp(0.0, 1.0);
        let pulse = bpm.map_or(0.0, |bpm| bpm_confidence * (bpm / 180.0).clamp(0.0, 1.0));
        let energy = (0.55 * loud + 0.25 * pulse + 0.2 * brightness).clamp(0.0, 1.0);
        Some(SoundProfile {
            lufs,
            peak_db,
            bpm,
            bpm_confidence,
            energy,
            brightness,
            seconds,
        })
    }
}

/// BS.1770-4's gated loudness from 100 ms step powers.
fn integrated_loudness(steps: &[f64]) -> Option<f64> {
    if steps.len() < 4 {
        return None;
    }
    let blocks: Vec<f64> = steps
        .windows(4)
        .map(|w| w.iter().sum::<f64>() / 4.0)
        .collect();
    let loudness = |power: f64| -0.691 + 10.0 * power.max(1e-12).log10();
    let above: Vec<f64> = blocks
        .iter()
        .copied()
        .filter(|&power| loudness(power) > -70.0)
        .collect();
    if above.is_empty() {
        return None;
    }
    let mean = above.iter().sum::<f64>() / above.len() as f64;
    let gate = loudness(mean) - 10.0;
    let kept: Vec<f64> = above
        .into_iter()
        .filter(|&power| loudness(power) > gate)
        .collect();
    if kept.is_empty() {
        return None;
    }
    Some(loudness(kept.iter().sum::<f64>() / kept.len() as f64))
}

/// The tempo from the onset strength: its autocorrelation between 60 and
/// 200 BPM, weighted towards 120 (people hear a beat at 120 before 60 or
/// 240), and how clearly that period stands out.
fn tempo(flux: &[f32], rate: f64) -> (Option<f64>, f64) {
    if flux.len() < (rate * 8.0) as usize {
        return (None, 0.0);
    }
    // Take away the slow swell (a moving mean over about a second), keep the rises.
    let half = (rate / 2.0) as usize;
    let mut prefix = vec![0.0f64; flux.len() + 1];
    for (i, value) in flux.iter().enumerate() {
        prefix[i + 1] = prefix[i] + f64::from(*value);
    }
    let onset: Vec<f64> = (0..flux.len())
        .map(|i| {
            let from = i.saturating_sub(half);
            let to = (i + half + 1).min(flux.len());
            let local = (prefix[to] - prefix[from]) / (to - from) as f64;
            (f64::from(flux[i]) - local).max(0.0)
        })
        .collect();
    let zero: f64 = onset.iter().map(|v| v * v).sum();
    // A steady sound wobbles a little from frame to frame; a beat rises well
    // above its own average. Without such rises there is no beat to name.
    let flux_mean = flux.iter().map(|v| f64::from(*v)).sum::<f64>() / flux.len() as f64;
    let onset_mean = onset.iter().sum::<f64>() / onset.len() as f64;
    if onset_mean < 0.15 * flux_mean {
        return (None, 0.0);
    }
    if zero <= 1e-12 {
        return (None, 0.0);
    }
    let lag_for = |bpm: f64| 60.0 * rate / bpm;
    let shortest = lag_for(200.0).floor() as usize;
    let longest = (lag_for(60.0).ceil() as usize).min(onset.len() / 2);
    let acf = |lag: usize| -> f64 {
        onset[lag..]
            .iter()
            .zip(&onset)
            .map(|(a, b)| a * b)
            .sum::<f64>()
            * onset.len() as f64
            / (onset.len() - lag) as f64
    };
    let values: Vec<(usize, f64)> = (shortest..=longest).map(|lag| (lag, acf(lag))).collect();
    let Some(&(best_lag, best)) = values.iter().max_by(|(lag_a, a), (lag_b, b)| {
        let weigh = |lag: usize, value: f64| {
            let bpm = 60.0 * rate / lag as f64;
            value * (-0.5 * (bpm / 120.0).log2().powi(2)).exp()
        };
        weigh(*lag_a, *a).total_cmp(&weigh(*lag_b, *b))
    }) else {
        return (None, 0.0);
    };
    // A finer period between the neighbouring lags.
    let at = |lag: usize| values.iter().find(|(l, _)| *l == lag).map(|(_, v)| *v);
    let refined = match (at(best_lag.wrapping_sub(1)), at(best_lag + 1)) {
        (Some(left), Some(right)) => {
            let curve = left - 2.0 * best + right;
            if curve.abs() > 1e-12 {
                best_lag as f64 + 0.5 * (left - right) / curve
            } else {
                best_lag as f64
            }
        }
        _ => best_lag as f64,
    };
    let confidence = ((best / zero - 0.1) / 0.5).clamp(0.0, 1.0);
    let bpm = 60.0 * rate / refined;
    if confidence < 0.15 {
        return (None, confidence);
    }
    (Some((bpm * 10.0).round() / 10.0), confidence)
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: u32 = 44_100;

    fn measure(samples: &[f32], channels: usize) -> Option<SoundProfile> {
        let mut meter = Meter::new(RATE, channels);
        // In uneven pieces, as a decoder hands them over.
        for piece in samples.chunks(channels * 1000 + channels * 7) {
            meter.push(piece);
        }
        meter.finish()
    }

    fn sine(hz: f32, amplitude: f32, seconds: f32, channels: usize) -> Vec<f32> {
        let count = (seconds * RATE as f32) as usize;
        (0..count)
            .flat_map(|i| {
                let value =
                    amplitude * (2.0 * std::f32::consts::PI * hz * i as f32 / RATE as f32).sin();
                std::iter::repeat_n(value, channels)
            })
            .collect()
    }

    /// A noise burst every `period` seconds, like a kick drum on every beat.
    fn clicks(bpm: f32, seconds: f32) -> Vec<f32> {
        let count = (seconds * RATE as f32) as usize;
        let period = (60.0 / bpm * RATE as f32) as usize;
        let mut seed = 12_345u32;
        (0..count)
            .map(|i| {
                let into = i % period;
                if into < 2000 {
                    seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                    let noise = (seed >> 9) as f32 / (1u32 << 23) as f32 * 2.0 - 1.0;
                    noise * 0.8 * (1.0 - into as f32 / 2000.0)
                } else {
                    0.0
                }
            })
            .collect()
    }

    #[test]
    fn a_stereo_1k_sine_at_minus_20_reads_minus_20_lufs() {
        let profile = measure(&sine(1000.0, 0.1, 10.0, 2), 2).unwrap();
        assert!((profile.lufs + 20.0).abs() < 0.15, "{}", profile.lufs);
        assert!((profile.peak_db + 20.0).abs() < 0.1, "{}", profile.peak_db);
        assert!((profile.seconds - 10.0).abs() < 0.01);
    }

    #[test]
    fn mono_reads_three_db_under_the_same_stereo() {
        let profile = measure(&sine(1000.0, 0.1, 10.0, 1), 1).unwrap();
        assert!((profile.lufs + 23.01).abs() < 0.15, "{}", profile.lufs);
    }

    #[test]
    fn quiet_parts_do_not_drag_the_loudness_down() {
        // Ten seconds of tone, then ten of near silence: the gates keep the tone's loudness.
        let mut samples = sine(1000.0, 0.1, 10.0, 2);
        samples.extend(sine(1000.0, 0.0001, 10.0, 2));
        let profile = measure(&samples, 2).unwrap();
        assert!((profile.lufs + 20.0).abs() < 0.3, "{}", profile.lufs);
    }

    #[test]
    fn silence_has_no_profile() {
        assert_eq!(measure(&vec![0.0; RATE as usize * 4], 2), None);
        assert_eq!(measure(&[0.5; 100], 1), None);
    }

    #[test]
    fn finds_the_beat_of_a_click_track() {
        for bpm in [96.0, 120.0, 140.0] {
            let profile = measure(&clicks(bpm, 30.0), 1).unwrap();
            let found = profile.bpm.unwrap_or_default();
            assert!(
                (found - f64::from(bpm)).abs() < 2.0,
                "{bpm} read as {found} ({:.2})",
                profile.bpm_confidence
            );
            assert!(profile.bpm_confidence > 0.5);
        }
        // A steady tone has no beat.
        let tone = measure(&sine(440.0, 0.3, 20.0, 1), 1).unwrap();
        assert!(tone.bpm.is_none(), "{:?}", tone.bpm);
    }

    #[test]
    fn low_is_dark_and_noise_is_bright() {
        let low = measure(&sine(100.0, 0.3, 10.0, 1), 1).unwrap();
        assert!(low.brightness < 0.1, "{}", low.brightness);
        let mut seed = 7u32;
        let noise: Vec<f32> = (0..RATE as usize * 10)
            .map(|_| {
                seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                ((seed >> 9) as f32 / (1u32 << 23) as f32 * 2.0 - 1.0) * 0.3
            })
            .collect();
        let bright = measure(&noise, 1).unwrap();
        assert!(bright.brightness > 0.8, "{}", bright.brightness);
        assert!(bright.energy > low.energy);
    }
}
