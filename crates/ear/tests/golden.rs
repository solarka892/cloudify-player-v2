//! The front-end and the network held against the originals: Hugging Face's
//! `ClapFeatureExtractor` and the same ONNX file run by Python's ONNX
//! Runtime, on one test signal both sides build from a formula. The
//! fixtures were made by `reference/make_fixtures.py` (see its README).

use ear::LogMel;
use ear::mel::{FRAMES, MELS};
use serde::Deserialize;

const RATE: f64 = 48_000.0;

/// Mel values may differ from the original's by this much, dB: room for
/// float rounding in another FFT on another machine only. (On the machine
/// the fixtures were made on, the checked values came out bit for bit equal.)
const MEL_TOLERANCE: f32 = 1e-3;

#[derive(Deserialize)]
struct MelFixture {
    full: Extract,
    short: ShortExtract,
}

#[derive(Deserialize)]
struct ShortExtract {
    samples: usize,
    #[serde(flatten)]
    extract: Extract,
}

#[derive(Deserialize)]
struct Extract {
    frames: Vec<usize>,
    rows: Vec<Vec<f32>>,
    mel_means: Vec<f64>,
    mean: f64,
    min: f32,
    max: f32,
}

/// Two sines, a linear chirp from 100 Hz to 8 kHz over ten seconds, and
/// noise from a 32-bit LCG; in float64, then float32. The same formula as
/// `signal` in `reference/make_fixtures.py`.
fn signal(count: usize) -> Vec<f32> {
    let tau = 2.0 * std::f64::consts::PI;
    let mut state: u32 = 12_345;
    (0..count)
        .map(|i| {
            let t = i as f64 / RATE;
            let mut x = 0.3 * (tau * 440.0 * t).sin();
            x += 0.2 * (tau * 3000.0 * t).sin();
            x += 0.1 * (tau * (100.0 * t + (8000.0 - 100.0) / 20.0 * t * t)).sin();
            state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            let noise = (f64::from(state >> 8) / f64::from(1u32 << 24) * 2.0 - 1.0) * 0.1;
            (x + noise) as f32
        })
        .collect()
}

/// The largest difference from the extract, dB.
fn compare(picture: &[f32], want: &Extract) -> f32 {
    assert_eq!(picture.len(), FRAMES * MELS);
    let mut worst = 0f32;
    for (&frame, row) in want.frames.iter().zip(&want.rows) {
        for (mel, &value) in row.iter().enumerate() {
            worst = worst.max((picture[frame * MELS + mel] - value).abs());
        }
    }
    for (mel, &value) in want.mel_means.iter().enumerate() {
        let mean = (0..FRAMES)
            .map(|frame| f64::from(picture[frame * MELS + mel]))
            .sum::<f64>()
            / FRAMES as f64;
        worst = worst.max((mean - value).abs() as f32);
    }
    let mean = picture.iter().map(|&v| f64::from(v)).sum::<f64>() / picture.len() as f64;
    worst = worst.max((mean - want.mean).abs() as f32);
    let min = picture.iter().copied().fold(f32::INFINITY, f32::min);
    let max = picture.iter().copied().fold(f32::NEG_INFINITY, f32::max);
    worst
        .max((min - want.min).abs())
        .max((max - want.max).abs())
}

#[test]
fn the_log_mel_matches_the_original() {
    let fixture: MelFixture =
        serde_json::from_str(include_str!("fixtures/mel.json")).expect("mel.json");
    let front = LogMel::new();
    let audio = signal(480_000);
    let full = compare(&front.picture(&audio), &fixture.full);
    let short_samples = fixture.short.samples;
    let short = compare(
        &front.picture(&audio[..short_samples]),
        &fixture.short.extract,
    );
    println!("largest mel difference: {full:e} dB (10 s), {short:e} dB (repeat-padded)");
    assert!(full < MEL_TOLERANCE, "{full}");
    assert!(short < MEL_TOLERANCE, "{short}");
}

#[cfg(feature = "model")]
mod model {
    use std::path::PathBuf;
    use std::time::Instant;

    use ear::{Ear, Print};

    use super::*;

    #[derive(Deserialize)]
    struct EmbeddingFixture {
        audio_embeds: Vec<f32>,
    }

    fn model_path() -> PathBuf {
        std::env::var_os("CLOUDIFY_EAR_MODEL").map_or_else(
            || {
                let home = std::env::var_os("HOME").expect("HOME");
                PathBuf::from(home).join(
                    "Library/Application Support/io.github.solarka892.cloudify/ear/clap-htsat-unfused.q8.onnx",
                )
            },
            PathBuf::from,
        )
    }

    /// ONNX Runtime keeps one environment per process: a second ear, and one
    /// opened after the first is gone, must share it instead of failing.
    #[test]
    #[ignore = "needs the model file"]
    fn more_than_one_ear_opens_in_a_process() {
        let audio = signal(480_000);
        let mut first = Ear::open(&model_path()).expect("the first ear opens");
        let mut second = Ear::open(&model_path()).expect("a second ear opens beside it");
        let one = first.hear(&audio, 48_000).unwrap().expect("a print");
        let two = second.hear(&audio, 48_000).unwrap().expect("a print");
        assert!(one.cosine(&two) > 0.9999);
        drop(first);
        drop(second);
        let mut third = Ear::open(&model_path()).expect("an ear opens after the others are gone");
        let three = third.hear(&audio, 48_000).unwrap().expect("a print");
        assert!(one.cosine(&three) > 0.9999);
    }

    /// Needs the model file (`CLOUDIFY_EAR_MODEL`, or the app's `ear` folder on a Mac).
    #[test]
    #[ignore = "needs the model file"]
    fn the_network_hears_what_the_original_hears() {
        let fixture: EmbeddingFixture =
            serde_json::from_str(include_str!("fixtures/embedding.json")).expect("embedding.json");
        let reference = Print::from_raw(&fixture.audio_embeds).unwrap();

        let started = Instant::now();
        let mut ear = Ear::open(&model_path()).expect("the model opens");
        println!(
            "opened {} ({}) in {:.0} ms",
            ear.id(),
            ear.by(),
            started.elapsed().as_secs_f64() * 1000.0
        );
        assert_eq!(ear.id(), "clap-htsat-unfused.q8");

        let audio = signal(480_000);
        let picture = LogMel::new().picture(&audio);
        let raw = ear.embed(&picture, 1).unwrap();
        let ours = Print::from_raw(&raw[0]).unwrap();
        let cosine = ours.cosine(&reference);
        let norm = raw[0].iter().map(|v| v * v).sum::<f32>().sqrt();
        println!("cosine with the original: {cosine:.6} (raw length {norm:.4})");
        assert!(cosine >= 0.999, "{cosine}");

        // Speed: one window at a time, as `hear` runs them.
        let runs = 5;
        let started = Instant::now();
        for _ in 0..runs {
            ear.embed(&picture, 1).unwrap();
        }
        let per_window = started.elapsed().as_secs_f64() * 1000.0 / f64::from(runs);
        let started = Instant::now();
        let front = LogMel::new();
        for _ in 0..runs {
            std::hint::black_box(front.picture(&audio));
        }
        let per_picture = started.elapsed().as_secs_f64() * 1000.0 / f64::from(runs);
        println!(
            "{per_window:.0} ms per 10-second window in the network, {per_picture:.0} ms for its log-mel"
        );

        // The batch size is not fixed: three windows in one go.
        let mut three = picture.clone();
        three.extend(LogMel::new().picture(&signal(480_000 * 2)[480_000..]));
        three.extend_from_slice(&picture);
        let started = Instant::now();
        let batch = ear.embed(&three, 3).unwrap();
        println!(
            "a batch of 3 took {:.0} ms",
            started.elapsed().as_secs_f64() * 1000.0
        );
        assert_eq!(batch.len(), 3);
        let batched = Print::from_raw(&batch[0]).unwrap();
        println!(
            "window 1 alone vs in a batch: cosine {:.6}",
            batched.cosine(&ours)
        );

        // The whole path: 30 s at 44.1 kHz, resampled, three windows.
        let long: Vec<f32> = signal(1_323_000);
        let started = Instant::now();
        let print = ear.hear(&long, 44_100).unwrap().expect("a print");
        println!(
            "hear(30 s at 44.1 kHz) took {:.0} ms; cosine with the 10 s reference {:.4}",
            started.elapsed().as_secs_f64() * 1000.0,
            print.cosine(&reference)
        );
        assert!(ear.hear(&vec![0.0; 44_100 * 5], 44_100).unwrap().is_none());
    }

    #[test]
    fn an_ear_can_live_behind_a_mutex() {
        fn shareable<T: Send + Sync>() {}
        shareable::<std::sync::Mutex<Ear>>();
    }

    #[test]
    fn a_missing_model_is_a_clear_error() {
        let error = Ear::open(std::path::Path::new("/nowhere/model.onnx")).unwrap_err();
        assert!(error.to_string().contains("no model"), "{error}");
    }
}
