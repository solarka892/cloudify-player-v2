//! Which ten-second windows of a sample the network hears.

use crate::mel::{SAMPLE_RATE, WINDOW_SAMPLES, repeat_pad};
use crate::resample::to_48k;

/// At most this many windows are heard from one sample (30 seconds).
pub const MAX_WINDOWS: usize = 3;
/// Less sound than this is not worth hearing.
pub const MIN_SECONDS: f64 = 1.0;
/// A window whose loudest sample is under this (−60 dBFS) is silence.
pub const SILENCE: f32 = 1e-3;

/// Mono samples at any rate, cut into the windows the network hears, at 48
/// kHz: up to [`MAX_WINDOWS`] consecutive full windows from the start, a
/// silent one passed over (a trailing part window is dropped when there is
/// a full one); audio under ten seconds as one repeat-padded window; nothing
/// for silence or under [`MIN_SECONDS`].
pub fn windows(samples: &[f32], rate: u32) -> Vec<Vec<f32>> {
    let audio = to_48k(samples, rate);
    if (audio.len() as f64) < MIN_SECONDS * f64::from(SAMPLE_RATE) {
        return Vec::new();
    }
    if audio.len() < WINDOW_SAMPLES {
        return if silent(&audio) {
            Vec::new()
        } else {
            vec![repeat_pad(&audio)]
        };
    }
    audio
        .as_chunks::<WINDOW_SAMPLES>()
        .0
        .iter()
        .filter(|window| !silent(window.as_slice()))
        .take(MAX_WINDOWS)
        .map(|window| window.to_vec())
        .collect()
}

fn silent(samples: &[f32]) -> bool {
    samples.iter().all(|sample| sample.abs() < SILENCE)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tone(seconds: f64, rate: u32) -> Vec<f32> {
        (0..(seconds * f64::from(rate)) as usize)
            .map(|i| 0.3 * (i as f32 * 0.05).sin())
            .collect()
    }

    #[test]
    fn full_windows_from_the_start_up_to_three() {
        assert_eq!(windows(&tone(25.0, 48_000), 48_000).len(), 2);
        assert_eq!(windows(&tone(30.0, 48_000), 48_000).len(), 3);
        assert_eq!(windows(&tone(45.0, 48_000), 48_000).len(), 3);
        let resampled = windows(&tone(30.0, 44_100), 44_100);
        assert_eq!(resampled.len(), 3);
        assert!(
            resampled
                .iter()
                .all(|window| window.len() == WINDOW_SAMPLES)
        );
    }

    #[test]
    fn short_sound_is_one_padded_window_and_too_little_is_none() {
        let short = windows(&tone(4.0, 48_000), 48_000);
        assert_eq!(short.len(), 1);
        assert_eq!(short[0].len(), WINDOW_SAMPLES);
        assert!(windows(&tone(0.5, 48_000), 48_000).is_empty());
        assert!(windows(&[], 44_100).is_empty());
    }

    #[test]
    fn silence_is_not_heard() {
        assert!(windows(&vec![0.0; 48_000 * 30], 48_000).is_empty());
        assert!(windows(&vec![0.0; 48_000 * 5], 48_000).is_empty());
        // A silent first window is passed over.
        let mut late = vec![0.0; WINDOW_SAMPLES];
        late.extend(tone(10.0, 48_000));
        assert_eq!(windows(&late, 48_000).len(), 1);
    }
}
