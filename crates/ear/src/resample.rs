//! Any sample rate to the 48 kHz the network hears at: a windowed-sinc
//! (Kaiser) resampler. SoundCloud is mostly 44.1 kHz; 48 kHz passes through
//! untouched.
//!
//! For a rate whose ratio to 48 kHz is a small fraction (44.1 kHz is
//! 147 : 160) the filter is worked out once per phase; for an odd rate it is
//! worked out for every output sample, which is slower but the same filter.

use crate::mel::SAMPLE_RATE;

/// Zero crossings of the sinc on each side: the filter's sharpness.
const ZEROS: f64 = 24.0;
/// The passband stops this far short of the lower Nyquist frequency, leaving
/// room for the filter to fall.
const ROLLOFF: f64 = 0.94;
/// Kaiser β: about 80 dB of stopband.
const BETA: f64 = 8.6;
/// More phases than this are not kept in a table.
const MAX_PHASES: u64 = 4096;

/// `samples` at `rate` as samples at 48 kHz. Nothing comes back for a rate of 0.
pub fn to_48k(samples: &[f32], rate: u32) -> Vec<f32> {
    if rate == SAMPLE_RATE {
        return samples.to_vec();
    }
    if rate == 0 || samples.is_empty() {
        return Vec::new();
    }
    let common = gcd(u64::from(rate), u64::from(SAMPLE_RATE));
    // Output sample n sits at input time n · down / up.
    let up = u64::from(SAMPLE_RATE) / common;
    let down = u64::from(rate) / common;
    let cutoff = (up as f64 / down as f64).min(1.0) * ROLLOFF;
    let half = (ZEROS / cutoff).ceil() as i64;
    let taps = 2 * half as usize;
    let count = (samples.len() as u64 * up).div_ceil(down) as usize;
    let table: Option<Vec<f64>> = (up <= MAX_PHASES).then(|| {
        let mut table = vec![0.0; up as usize * taps];
        for (phase, row) in table.chunks_exact_mut(taps).enumerate() {
            kernel(phase as f64 / up as f64, cutoff, half, row);
        }
        table
    });
    let mut row = vec![0.0; taps];
    let mut out = Vec::with_capacity(count);
    for n in 0..count as u64 {
        let position = n * down;
        let base = (position / up) as i64;
        let phase = position % up;
        let weights: &[f64] = match &table {
            Some(table) => &table[phase as usize * taps..(phase as usize + 1) * taps],
            None => {
                kernel(phase as f64 / up as f64, cutoff, half, &mut row);
                &row
            }
        };
        // Input j sits at base − half + 1 + j.
        let first = base - half + 1;
        let mut sum = 0.0f64;
        for (j, &weight) in weights.iter().enumerate() {
            let at = first + j as i64;
            if at >= 0
                && let Some(&sample) = samples.get(at as usize)
            {
                sum += weight * f64::from(sample);
            }
        }
        out.push(sum as f32);
    }
    out
}

/// The filter taps for an output `frac` of a sample past its base input:
/// tap j weighs input `base − half + 1 + j`. Each row adds up to one, so a
/// steady level passes unchanged.
fn kernel(frac: f64, cutoff: f64, half: i64, row: &mut [f64]) {
    let norm = bessel_i0(BETA);
    for (j, slot) in row.iter_mut().enumerate() {
        let t = frac + half as f64 - 1.0 - j as f64;
        let edge = t / half as f64;
        *slot = if edge.abs() >= 1.0 {
            0.0
        } else {
            cutoff * sinc(cutoff * t) * bessel_i0(BETA * (1.0 - edge * edge).sqrt()) / norm
        };
    }
    let sum: f64 = row.iter().sum();
    if sum.abs() > 1e-12 {
        row.iter_mut().for_each(|w| *w /= sum);
    }
}

fn sinc(x: f64) -> f64 {
    if x.abs() < 1e-12 {
        1.0
    } else {
        let y = std::f64::consts::PI * x;
        y.sin() / y
    }
}

/// The modified Bessel function of the first kind, order zero, by its series.
fn bessel_i0(x: f64) -> f64 {
    let quarter = x * x / 4.0;
    let mut term = 1.0;
    let mut sum = 1.0;
    for k in 1..64 {
        term *= quarter / (k * k) as f64;
        sum += term;
        if term < sum * 1e-17 {
            break;
        }
    }
    sum
}

fn gcd(mut a: u64, mut b: u64) -> u64 {
    while b != 0 {
        (a, b) = (b, a % b);
    }
    a
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sine(hz: f64, amplitude: f64, rate: u32, seconds: f64) -> Vec<f32> {
        (0..(seconds * f64::from(rate)) as usize)
            .map(|i| {
                (amplitude * (2.0 * std::f64::consts::PI * hz * i as f64 / f64::from(rate)).sin())
                    as f32
            })
            .collect()
    }

    /// The amplitude of `hz` in `samples` at 48 kHz (a single-frequency DFT
    /// over the middle, away from the edges).
    fn amplitude_at(samples: &[f32], hz: f64) -> f64 {
        let middle = &samples[samples.len() / 4..samples.len() * 3 / 4];
        let (mut re, mut im) = (0.0, 0.0);
        for (i, &s) in middle.iter().enumerate() {
            let phase = 2.0 * std::f64::consts::PI * hz * i as f64 / 48_000.0;
            re += f64::from(s) * phase.cos();
            im += f64::from(s) * phase.sin();
        }
        2.0 * re.hypot(im) / middle.len() as f64
    }

    #[test]
    fn forty_eight_passes_through() {
        let samples = sine(440.0, 0.5, 48_000, 0.1);
        assert_eq!(to_48k(&samples, 48_000), samples);
        assert!(to_48k(&samples, 0).is_empty());
    }

    #[test]
    fn a_sine_keeps_its_pitch_and_level() {
        for (rate, hz) in [
            (44_100, 1000.0),
            (44_100, 12_000.0),
            (22_050, 3000.0),
            (32_000, 440.0),
        ] {
            let out = to_48k(&sine(hz, 0.5, rate, 1.0), rate);
            assert_eq!(out.len(), 48_000, "{rate}");
            let level = amplitude_at(&out, hz);
            assert!((level - 0.5).abs() < 0.005, "{rate} {hz}: {level}");
            // Nothing much anywhere else.
            let stray = amplitude_at(&out, hz * 1.37);
            assert!(stray < 0.005, "{rate} {hz}: {stray}");
        }
    }

    #[test]
    fn an_odd_rate_without_a_table_works_the_same() {
        // 44 101 and 48 000 share no factor, so the filter is worked out per sample.
        let out = to_48k(&sine(1000.0, 0.5, 44_101, 0.5), 44_101);
        assert!((amplitude_at(&out, 1000.0) - 0.5).abs() < 0.005);
    }

    #[test]
    fn going_down_from_96k_does_not_fold_high_sounds_back() {
        // 30 kHz cannot exist at 48 kHz; without a filter it would come back as 18 kHz.
        let out = to_48k(&sine(30_000.0, 0.5, 96_000, 1.0), 96_000);
        assert_eq!(out.len(), 48_000);
        let folded = amplitude_at(&out, 18_000.0);
        assert!(folded < 0.5e-3, "{folded}");
        let peak = out[12_000..36_000].iter().fold(0f32, |m, s| m.max(s.abs()));
        assert!(peak < 1e-3, "{peak}");
        // And what does fit comes through whole.
        let kept = to_48k(&sine(10_000.0, 0.5, 96_000, 1.0), 96_000);
        assert!((amplitude_at(&kept, 10_000.0) - 0.5).abs() < 0.005);
    }
}
