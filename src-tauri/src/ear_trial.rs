//! The trial: do prints tell what this listener hears out from what they
//! skip better than the three numbers (energy, brightness, tempo) the
//! selection uses today?
//!
//! An ignored test, run by hand on COPIES of a diary and a stash (never the
//! live files): it fetches the same ~30-second sample the app fetches for
//! every track it plays (once per track, gently, keeping what it fetched),
//! hears each with one or more models, and scores every track leave-one-out
//! against the others the listener kept or left. Then the same for a
//! session's short memory: every play is held against what the plays just
//! before it said. Everything it writes goes into its out folder: `report.md` (numbers only, fit to quote) and
//! `pairs.md` (the most alike pairs with titles: private).
//!
//! ```text
//! EAR_TRIAL_DIARY=…/diary.sqlite3 EAR_TRIAL_STASH=…/stash.sqlite3 EAR_TRIAL_OUT=…/out \
//! EAR_TRIAL_MODELS=…/clap-htsat-unfused.q8.onnx[:…/other.onnx] [EAR_TRIAL_LIMIT=8] \
//! [EAR_TRIAL_PAUSE_MS=1500] [EAR_TRIAL_RETRY=1] \
//! cargo test -p cloudify --features hearing -- --ignored --nocapture ear_trial::trial
//! ```
//!
//! The arithmetic (labels, the three-number lean, AUC, the bootstrap,
//! z-scores) is in small pure functions with ordinary tests below.

use std::collections::{HashMap, HashSet};
use std::fmt::Write as _;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use ear::{Aggregate, Print};
use serde_json::json;

// ── Labels: a twin of the selection's rules ─────────────────────────────────

/// Leaving a track with less than this heard is "early" (`EARLY_S` in
/// `src/features/selection/taste.ts`).
const EARLY_S: u32 = 30;

/// What the diary says about one track, counted as `add` in
/// `src/features/selection/taste.ts` counts it.
#[derive(Debug, Default, Clone, Copy, PartialEq)]
struct Counts {
    finished: u32,
    again: u32,
    rejected: u32,
    early: u32,
    liked: u32,
    more: u32,
}

impl Counts {
    /// One closed play. A play the app stopped says nothing by how it ended,
    /// but its flags (liked, «больше такого») still count, as in `add`.
    fn add(&mut self, outcome: u8, heard_s: u32, flags: u8) {
        use diary::{flag, outcome as o};
        match outcome {
            o::FINISHED => self.finished += 1,
            o::AGAIN => self.again += 1,
            o::REJECTED => self.rejected += 1,
            o::SKIPPED if heard_s < EARLY_S => self.early += 1,
            _ => {}
        }
        if flags & flag::LIKED != 0 {
            self.liked += 1;
        }
        if flags & flag::MORE != 0 {
            self.more += 1;
        }
    }

    /// For (above 0) or against (below 0): `keptWeight` in
    /// `src/features/selection/sound.ts` (what `soundTaste` weighs by).
    fn weight(&self) -> f64 {
        let good = f64::from(self.finished)
            + 1.5 * f64::from(self.again)
            + f64::from(self.liked)
            + f64::from(self.more);
        let bad = f64::from(self.early) + 2.0 * f64::from(self.rejected);
        good - bad
    }
}

// ── M0: the three numbers, a port of `soundTasteOf` + `soundLean` ───────────

/// Plays with a known sound it takes before the sound has a say (`SOUND_PLAYS`).
const SOUND_PLAYS: usize = 8;

type Point = [f64; 3];

/// Energy, brightness and tempo, each 0…1 (`pointOf`).
fn point_of(energy: f64, brightness: f64, bpm: Option<f64>) -> Point {
    let tempo = bpm.map_or(0.5, |bpm| ((bpm - 60.0) / 140.0).clamp(0.0, 1.0));
    [energy, brightness, tempo]
}

#[derive(Debug, Clone, PartialEq)]
struct SoundTaste {
    kept: Point,
    left: Option<Point>,
}

/// `soundTasteOf`: the weighed mean sound of the kept and of the left.
fn sound_taste_of(heard: &[(Point, f64)], least: usize) -> Option<SoundTaste> {
    let (mut kept, mut left) = ([0.0; 3], [0.0; 3]);
    let (mut kept_weight, mut left_weight, mut count) = (0.0, 0.0, 0);
    for &(point, weight) in heard {
        if weight == 0.0 {
            continue;
        }
        let into = if weight > 0.0 { &mut kept } else { &mut left };
        for (slot, value) in into.iter_mut().zip(point) {
            *slot += value * weight.abs();
        }
        if weight > 0.0 {
            kept_weight += weight;
            count += 1;
        } else {
            left_weight -= weight;
        }
    }
    if count < least || kept_weight == 0.0 {
        return None;
    }
    let mean = |sum: Point, weight: f64| sum.map(|value| value / weight);
    Some(SoundTaste {
        kept: mean(kept, kept_weight),
        left: (left_weight > 0.0).then(|| mean(left, left_weight)),
    })
}

fn closeness(a: Point, b: Point) -> f64 {
    let distance = ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2) + (a[2] - b[2]).powi(2)).sqrt();
    1.0 - distance / 3f64.sqrt()
}

/// `soundLean`: −0.5…0.5, towards the kept sound and away from the left.
fn sound_lean(point: Point, taste: Option<&SoundTaste>) -> f64 {
    let Some(taste) = taste else {
        return 0.0;
    };
    let to_kept = closeness(point, taste.kept) - 0.75;
    let to_left = taste.left.map_or(0.0, |left| closeness(point, left) - 0.75);
    (2.0 * to_kept - 1.2 * to_left).clamp(-0.5, 0.5)
}

// ── Prints: `ear::likeness` on cosines worked out once ──────────────────────

/// What `ear::likeness` gives as its score, from (cosine, weight) pairs:
/// the cosines are worked out once for every method instead of per method.
fn aggregate(mut scored: Vec<(f32, f32)>, how: Aggregate) -> Option<f64> {
    scored.retain(|&(_, weight)| weight > 0.0);
    if scored.is_empty() {
        return None;
    }
    if let Aggregate::Top(k) = how {
        scored.sort_by(|a, b| b.0.total_cmp(&a.0));
        scored.truncate(k.max(1));
    }
    let weight: f64 = scored.iter().map(|&(_, w)| f64::from(w)).sum();
    let total: f64 = scored
        .iter()
        .map(|&(cosine, w)| f64::from(cosine) * f64::from(w))
        .sum();
    Some(total / weight)
}

// ── Statistics ──────────────────────────────────────────────────────────────

/// The chance that a kept track outscores a left one; ties count half.
fn auc(kept: &[f64], left: &[f64]) -> Option<f64> {
    if kept.is_empty() || left.is_empty() {
        return None;
    }
    let mut all: Vec<(f64, bool)> = kept
        .iter()
        .map(|&s| (s, true))
        .chain(left.iter().map(|&s| (s, false)))
        .collect();
    all.sort_by(|a, b| a.0.total_cmp(&b.0));
    // Mann–Whitney: the kept tracks' ranks, ties sharing their middle rank.
    let mut kept_ranks = 0.0;
    let mut i = 0;
    while i < all.len() {
        let mut j = i;
        while j + 1 < all.len() && all[j + 1].0 == all[i].0 {
            j += 1;
        }
        let middle = (i + j) as f64 / 2.0 + 1.0;
        kept_ranks += middle * all[i..=j].iter().filter(|(_, kept)| *kept).count() as f64;
        i = j + 1;
    }
    let (p, n) = (kept.len() as f64, left.len() as f64);
    Some((kept_ranks - p * (p + 1.0) / 2.0) / (p * n))
}

/// A small fixed-seed generator (splitmix64), so a re-run gives the same intervals.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    fn below(&mut self, n: usize) -> usize {
        (self.next() % n as u64) as usize
    }
}

const ROUNDS: usize = 1000;
const SEED: u64 = 20_261_211;

/// A 95 % interval for the AUC: kept and left tracks resampled with
/// replacement (each set on its own, so both are always there).
fn bootstrap(kept: &[f64], left: &[f64], rounds: usize, seed: u64) -> Option<(f64, f64)> {
    if kept.is_empty() || left.is_empty() || rounds == 0 {
        return None;
    }
    let mut rng = Rng(seed);
    let mut aucs = Vec::with_capacity(rounds);
    for _ in 0..rounds {
        let k: Vec<f64> = (0..kept.len())
            .map(|_| kept[rng.below(kept.len())])
            .collect();
        let l: Vec<f64> = (0..left.len())
            .map(|_| left[rng.below(left.len())])
            .collect();
        aucs.push(auc(&k, &l)?);
    }
    aucs.sort_by(f64::total_cmp);
    Some((quantile(&aucs, 0.025), quantile(&aucs, 0.975)))
}

/// The value at share `q` of sorted values (the nearest rank).
fn quantile(sorted: &[f64], q: f64) -> f64 {
    sorted[((sorted.len() - 1) as f64 * q).round() as usize]
}

/// How one method's AUC compares with another's on the same tracks.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Gain {
    /// Its AUC less the other's.
    by: f64,
    /// A 95 % interval for that difference.
    interval: (f64, f64),
    /// The share of rounds in which it came out ahead.
    ahead: f64,
}

/// How much better `ours` tells kept from left than `theirs`. Both are
/// scored on the same resampled tracks each round (kept and left resampled
/// on their own), so whatever makes a set of tracks easy or hard for both
/// cancels out: the interval is about the difference, not about each AUC.
fn gain(
    ours: &[f64],
    theirs: &[f64],
    kept_mask: &[bool],
    rounds: usize,
    seed: u64,
) -> Option<Gain> {
    let kept: Vec<usize> = (0..kept_mask.len()).filter(|&i| kept_mask[i]).collect();
    let left: Vec<usize> = (0..kept_mask.len()).filter(|&i| !kept_mask[i]).collect();
    if kept.is_empty() || left.is_empty() || rounds == 0 {
        return None;
    }
    let pick =
        |scores: &[f64], at: &[usize]| -> Vec<f64> { at.iter().map(|&i| scores[i]).collect() };
    let difference = |k: &[usize], l: &[usize]| -> Option<f64> {
        Some(auc(&pick(ours, k), &pick(ours, l))? - auc(&pick(theirs, k), &pick(theirs, l))?)
    };
    let by = difference(&kept, &left)?;
    let mut rng = Rng(seed);
    let mut gains = Vec::with_capacity(rounds);
    for _ in 0..rounds {
        let k: Vec<usize> = (0..kept.len())
            .map(|_| kept[rng.below(kept.len())])
            .collect();
        let l: Vec<usize> = (0..left.len())
            .map(|_| left[rng.below(left.len())])
            .collect();
        gains.push(difference(&k, &l)?);
    }
    let ahead = gains.iter().filter(|gain| **gain > 0.0).count() as f64 / rounds as f64;
    gains.sort_by(f64::total_cmp);
    Some(Gain {
        by,
        interval: (quantile(&gains, 0.025), quantile(&gains, 0.975)),
        ahead,
    })
}

/// The share of kept tracks in the quarter a method scores highest, in the
/// quarter it scores lowest, and among all of them: what an AUC means in
/// plays. `None` for fewer than four tracks.
fn quarters(scores: &[f64], kept_mask: &[bool]) -> Option<(f64, f64, f64)> {
    let quarter = scores.len() / 4;
    if quarter == 0 {
        return None;
    }
    let mut order: Vec<usize> = (0..scores.len()).collect();
    order.sort_by(|&a, &b| scores[b].total_cmp(&scores[a]));
    let kept_share =
        |of: &[usize]| of.iter().filter(|&&i| kept_mask[i]).count() as f64 / of.len() as f64;
    Some((
        kept_share(&order[..quarter]),
        kept_share(&order[order.len() - quarter..]),
        kept_share(&order),
    ))
}

/// The mean, 0 for none.
fn mean_of(values: impl Iterator<Item = f64>) -> f64 {
    let (sum, count) = values.fold((0.0, 0usize), |(sum, count), v| (sum + v, count + 1));
    if count == 0 { 0.0 } else { sum / count as f64 }
}

/// The standard deviation of the values about their mean, 0 for none.
fn spread_of(values: &[f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    let n = values.len() as f64;
    let mean = values.iter().sum::<f64>() / n;
    (values.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / n).sqrt()
}

/// Each score as standard deviations from their mean (0 for all when they do not vary).
fn zscores(values: &[f64]) -> Vec<f64> {
    let n = values.len() as f64;
    let mean = values.iter().sum::<f64>() / n;
    let spread = spread_of(values);
    values
        .iter()
        .map(|v| {
            if spread > 1e-12 {
                (v - mean) / spread
            } else {
                0.0
            }
        })
        .collect()
}

// ── The trial ───────────────────────────────────────────────────────────────

/// What the diary's copy says about a track, for the private listing.
#[derive(Debug, Clone, Default)]
struct Listed {
    title: String,
    artist: String,
    artist_id: Option<u64>,
    seconds: Option<f64>,
}

/// One scoring method's scores (one per evaluated track, in order).
struct Scored {
    name: String,
    scores: Vec<f64>,
}

fn env(name: &str) -> Option<String> {
    std::env::var(name).ok().filter(|value| !value.is_empty())
}

/// A path from the environment that must not be the owner's live data.
fn copy_path(name: &str) -> PathBuf {
    let path = PathBuf::from(env(name).unwrap_or_else(|| panic!("set {name}")));
    let real = path.canonicalize().unwrap_or_else(|_| path.clone());
    for seen in [&path, &real] {
        assert!(
            !seen.to_string_lossy().contains("Application Support"),
            "{name} points into Application Support: use a copy"
        );
    }
    path
}

/// Why a fetch failed, without its message (which may hold an address).
fn failure_kind(error: &crate::error::CommandError) -> String {
    let value = serde_json::to_value(error).unwrap_or_default();
    let kind = value["kind"].as_str().unwrap_or("unknown").to_owned();
    match value["status"].as_u64() {
        Some(status) => format!("{kind} {status}"),
        None => kind,
    }
}

fn sample_file(samples: &Path, track_id: u64) -> Option<(PathBuf, &'static str)> {
    ["m4a", "mp3"].into_iter().find_map(|extension| {
        let path = samples.join(format!("{track_id}.{extension}"));
        path.is_file().then_some((path, extension))
    })
}

fn bump(counts: &mut Vec<(String, usize)>, key: &str) {
    match counts.iter_mut().find(|(k, _)| k == key) {
        Some((_, n)) => *n += 1,
        None => counts.push((key.to_owned(), 1)),
    }
}

#[test]
#[ignore = "reads a copy of a diary and talks to the real SoundCloud"]
fn trial() {
    let diary_path = copy_path("EAR_TRIAL_DIARY");
    let stash_path = copy_path("EAR_TRIAL_STASH");
    let out = copy_path("EAR_TRIAL_OUT");
    let models: Vec<PathBuf> = env("EAR_TRIAL_MODELS")
        .expect("set EAR_TRIAL_MODELS")
        .split(':')
        .filter(|path| !path.is_empty())
        .map(PathBuf::from)
        .collect();
    let limit: Option<usize> = env("EAR_TRIAL_LIMIT").map(|n| n.parse().expect("a number"));
    let pause = Duration::from_millis(
        env("EAR_TRIAL_PAUSE_MS").map_or(1500, |ms| ms.parse().expect("a number")),
    );
    let retry = env("EAR_TRIAL_RETRY").is_some();
    let samples = out.join("samples");
    std::fs::create_dir_all(&samples).unwrap();

    // 1. The diary: closed plays, counted per track; a private listing.
    let taste = diary::Diary::open(&diary_path)
        .unwrap()
        .taste(&diary::Now::system())
        .unwrap();
    let listing = listing(&diary_path);
    let mut order: Vec<u64> = Vec::new();
    let mut counts: HashMap<u64, Counts> = HashMap::new();
    let mut artist_of: HashMap<u64, u64> = HashMap::new();
    for &(track, artist, _, outcome, heard, _, _, flags, _) in &taste.plays {
        // SoundCloud tracks only: own files are not in the listing.
        if !listing.contains_key(&track) {
            continue;
        }
        if !counts.contains_key(&track) {
            order.push(track);
        }
        counts.entry(track).or_default().add(outcome, heard, flags);
        if let Some(artist) = artist.or(listing[&track].artist_id) {
            artist_of.insert(track, artist);
        }
    }
    // The same plays in time order, for the session's short memory.
    let mut plays: Vec<Play> = taste
        .plays
        .iter()
        .rev()
        .filter(|row| listing.contains_key(&row.0))
        .map(
            |&(track, _, at, outcome, heard, position, length, flags, _)| Play {
                track,
                at,
                outcome,
                heard,
                position,
                length,
                flags,
            },
        )
        .collect();
    plays.sort_by_key(|play| play.at);
    let all_tracks = order.len();
    if let Some(limit) = limit {
        order.truncate(limit);
    }
    println!(
        "{} plays, {all_tracks} SoundCloud tracks; trying {}",
        taste.plays.len(),
        order.len()
    );

    // 2. Audio: the app's own sample of each, fetched once, gently.
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()
        .unwrap();
    let client = soundcloud::Client::new().unwrap();
    let mut failures: Vec<(String, usize)> = Vec::new();
    let mut fetched = 0;
    for &track_id in &order {
        if sample_file(&samples, track_id).is_some() {
            continue;
        }
        let failed = samples.join(format!("{track_id}.failed"));
        if failed.is_file() && !retry {
            let kind = std::fs::read_to_string(&failed).unwrap_or_default();
            bump(&mut failures, &format!("{} (earlier run)", kind.trim()));
            continue;
        }
        let result = runtime.block_on(crate::sounds::sample(&client, track_id));
        fetched += 1;
        match result {
            Ok(sample) if sample.preview => {
                println!("{track_id}: only a preview");
                std::fs::write(&failed, "preview").unwrap();
                bump(&mut failures, "preview");
            }
            Ok(sample) => {
                let path = samples.join(format!("{track_id}.{}", sample.extension));
                std::fs::write(&path, &sample.bytes).unwrap();
                let about = json!({ "seconds": sample.seconds, "extension": sample.extension });
                std::fs::write(samples.join(format!("{track_id}.json")), about.to_string())
                    .unwrap();
                let _ = std::fs::remove_file(&failed);
                println!("{track_id}: {} KB", sample.bytes.len() / 1024);
            }
            Err(error) => {
                let kind = failure_kind(&error);
                println!("{track_id}: not fetched ({kind})");
                std::fs::write(&failed, &kind).unwrap();
                bump(&mut failures, &kind);
            }
        }
        std::thread::sleep(pause);
    }
    let sampled: Vec<u64> = order
        .iter()
        .copied()
        .filter(|&id| sample_file(&samples, id).is_some())
        .collect();
    let length_of = |track_id: u64| -> Option<f64> {
        std::fs::read_to_string(samples.join(format!("{track_id}.json")))
            .ok()
            .and_then(|text| serde_json::from_str::<serde_json::Value>(&text).ok())
            .and_then(|about| about["seconds"].as_f64())
            .or_else(|| listing.get(&track_id).and_then(|listed| listed.seconds))
    };

    // 3. Prints, per model.
    let mut timings = Vec::new();
    // Per model: tracks in a group, and (size, how many groups of it).
    type Groups = (String, usize, Vec<(usize, usize)>);
    let mut twin_groups: Vec<Groups> = Vec::new();
    let mut by_model: Vec<(String, HashMap<u64, Print>)> = Vec::new();
    for model in &models {
        let started = Instant::now();
        let mut ear = ear::Ear::open(model).unwrap();
        let opened = started.elapsed();
        let by = ear.by();
        let mut prints =
            stash::Prints::open(&out.join(format!("prints-{}.sqlite3", ear.id()))).unwrap();
        let have: HashSet<u64> = prints
            .all_by(&by)
            .unwrap()
            .iter()
            .map(|p| p.track_id)
            .collect();
        let (mut heard, mut spent, mut broken) = (0u32, Duration::ZERO, 0u32);
        for &track_id in sampled.iter().filter(|id| !have.contains(id)) {
            let (path, extension) = sample_file(&samples, track_id).unwrap();
            let started = Instant::now();
            let print = sound::mono_file(std::fs::read(&path).unwrap(), extension)
                .map_err(|error| error.to_string())
                .and_then(|mono| {
                    ear.hear(&mono.samples, mono.rate)
                        .map_err(|error| error.to_string())
                });
            match print {
                Ok(Some(print)) => {
                    spent += started.elapsed();
                    heard += 1;
                    prints
                        .save(&stash::StoredPrint {
                            track_id,
                            by: by.clone(),
                            vector: print.to_bytes(),
                            seconds: length_of(track_id),
                            whole: false,
                            twin: None,
                            heard_at: crate::downloads::now_ms(),
                        })
                        .unwrap();
                }
                Ok(None) => {
                    broken += 1;
                    println!("{track_id}: nothing to hear");
                }
                Err(error) => {
                    broken += 1;
                    println!("{track_id}: not heard ({error})");
                }
            }
        }
        // The twin groups of the whole file, by the app's own rule.
        crate::ears::regroup(&mut prints, &by).unwrap();
        let mut sizes: HashMap<u64, usize> = HashMap::new();
        for stored in prints.all_by(&by).unwrap() {
            if let Some(twin) = stored.twin {
                *sizes.entry(twin).or_default() += 1;
            }
        }
        let mut groups: Vec<(usize, usize)> = Vec::new();
        for &size in sizes.values() {
            match groups.iter_mut().find(|(s, _)| *s == size) {
                Some((_, n)) => *n += 1,
                None => groups.push((size, 1)),
            }
        }
        groups.sort_unstable();
        twin_groups.push((ear.id().to_owned(), sizes.values().sum::<usize>(), groups));
        let wanted: HashSet<u64> = order.iter().copied().collect();
        let known: HashMap<u64, Print> = prints
            .all_by(&by)
            .unwrap()
            .into_iter()
            .filter(|p| wanted.contains(&p.track_id))
            .filter_map(|p| Some((p.track_id, Print::from_bytes(&p.vector).ok()?)))
            .collect();
        let mean_ms = (heard > 0).then(|| spent.as_secs_f64() * 1000.0 / f64::from(heard));
        timings.push((
            ear.id().to_owned(),
            opened.as_secs_f64(),
            heard,
            mean_ms,
            have.len(),
            broken,
        ));
        by_model.push((ear.id().to_owned(), known));
    }

    // 4. Labels; and the three numbers from the stash's copy.
    let weight_of: HashMap<u64, f64> = order
        .iter()
        .map(|&id| (id, counts.get(&id).map_or(0.0, Counts::weight)))
        .collect();
    let stash = stash::Stash::open(&stash_path).unwrap();
    let points: HashMap<u64, Point> = stash
        .sounds(&order)
        .unwrap()
        .into_iter()
        .filter_map(crate::sounds::read)
        .map(|known| {
            let p = known.profile;
            (known.track_id, point_of(p.energy, p.brightness, p.bpm))
        })
        .collect();

    // 5–6. Scores per model, on the same tracks for every method.
    let mut report = String::new();
    let _ = writeln!(report, "# Ear trial\n");
    let _ = writeln!(
        report,
        "{} SoundCloud tracks in the diary, {} tried{}; {} fetched this run.\n",
        all_tracks,
        order.len(),
        limit.map_or(String::new(), |n| format!(" (limit {n})")),
        fetched
    );
    let _ = writeln!(report, "## Samples\n");
    let _ = writeln!(report, "- with a sample: {}", sampled.len());
    for (kind, n) in &failures {
        let _ = writeln!(report, "- not fetched, {kind}: {n}");
    }
    let _ = writeln!(report, "\n## Models\n");
    let _ = writeln!(
        report,
        "| model | opened in, s | heard this run | ms per track | there already | not heard |"
    );
    let _ = writeln!(report, "|---|---|---|---|---|---|");
    for (id, opened, heard, mean_ms, had, broken) in &timings {
        let _ = writeln!(
            report,
            "| {id} | {opened:.2} | {heard} | {} | {had} | {broken} |",
            mean_ms.map_or("–".into(), |ms| format!("{ms:.0}"))
        );
    }
    let _ = writeln!(
        report,
        "\n## Twin groups (cosine at least {}, lengths within {} s)\n",
        ear::TWIN_COSINE,
        ear::TWIN_SECONDS
    );
    let _ = writeln!(report, "| model | tracks in a group | groups by size |");
    let _ = writeln!(report, "|---|---|---|");
    for (id, grouped, groups) in &twin_groups {
        let sizes: Vec<String> = groups
            .iter()
            .map(|(size, n)| format!("{n} of {size}"))
            .collect();
        let _ = writeln!(
            report,
            "| {id} | {grouped} | {} |",
            if sizes.is_empty() {
                "–".into()
            } else {
                sizes.join(", ")
            }
        );
    }
    for (model, prints) in &by_model {
        score_model(
            &mut report,
            model,
            &order,
            &sampled,
            prints,
            &points,
            &weight_of,
            &artist_of,
        );
        score_session(&mut report, model, &plays, prints, &points);
    }

    // 7. Twins and the shape of the space, by the main model.
    let mut pairs_md = String::new();
    if let Some((model, prints)) = by_model.first() {
        space(
            &mut report,
            &mut pairs_md,
            model,
            &order,
            prints,
            &listing,
            &length_of,
        );
    }

    // 8. Out.
    std::fs::write(out.join("report.md"), &report).unwrap();
    std::fs::write(out.join("pairs.md"), &pairs_md).unwrap();
    println!("\n{report}\n{pairs_md}");
}

/// Titles, artists and lengths of the SoundCloud tracks in the diary's copy.
fn listing(diary_path: &Path) -> HashMap<u64, Listed> {
    let db = rusqlite::Connection::open_with_flags(
        diary_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
    )
    .unwrap();
    let mut statement = db
        .prepare(
            "SELECT CAST(substr(urn, 19) AS INTEGER), json_extract(json, '$.title'),
                    json_extract(json, '$.user.username'), json_extract(json, '$.user.id'),
                    json_extract(json, '$.duration')
             FROM tracks WHERE urn LIKE 'soundcloud:tracks:%'",
        )
        .unwrap();
    statement
        .query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                Listed {
                    title: row.get::<_, Option<String>>(1)?.unwrap_or_default(),
                    artist: row.get::<_, Option<String>>(2)?.unwrap_or_default(),
                    artist_id: row
                        .get::<_, Option<i64>>(3)?
                        .and_then(|id| u64::try_from(id).ok()),
                    seconds: row
                        .get::<_, Option<f64>>(4)?
                        .map(|ms| ms / 1000.0)
                        .filter(|s| *s > 0.0),
                },
            ))
        })
        .unwrap()
        .filter_map(Result::ok)
        .filter_map(|(id, listed)| Some((u64::try_from(id).ok().filter(|&id| id > 0)?, listed)))
        .collect()
}

const AGGREGATES: [(&str, Aggregate); 5] = [
    ("mean", Aggregate::Mean),
    ("top1", Aggregate::Top(1)),
    ("top3", Aggregate::Top(3)),
    ("top5", Aggregate::Top(5)),
    ("top10", Aggregate::Top(10)),
];
const LAMBDAS: [f64; 3] = [0.0, 0.6, 1.0];
const MAX_WEIGHT: f64 = 3.0;
/// The rule the app itself uses: `ALIKE_AGGREGATE` and `ALIKE_CENTRED` in
/// `ears.rs`, `LEFT_SHARE` in `src/features/selection/sound.ts`. Keep in step.
const APP_RULE: &str = "prints plain top10 λ=0.6";

#[allow(clippy::too_many_arguments)]
fn score_model(
    report: &mut String,
    model: &str,
    order: &[u64],
    sampled: &[u64],
    prints: &HashMap<u64, Print>,
    points: &HashMap<u64, Point>,
    weight_of: &HashMap<u64, f64>,
    artist_of: &HashMap<u64, u64>,
) {
    let sampled: HashSet<u64> = sampled.iter().copied().collect();
    let mut skipped: Vec<(String, usize)> = Vec::new();
    let mut tracks: Vec<u64> = Vec::new();
    for &id in order {
        let reason = if !sampled.contains(&id) {
            "no sample"
        } else if !prints.contains_key(&id) {
            "no print"
        } else if !points.contains_key(&id) {
            "no profile"
        } else if weight_of[&id] == 0.0 {
            "no label"
        } else {
            tracks.push(id);
            continue;
        };
        bump(&mut skipped, reason);
    }
    let n = tracks.len();
    let kept_mask: Vec<bool> = tracks.iter().map(|id| weight_of[id] > 0.0).collect();
    let weights: Vec<f64> = tracks.iter().map(|id| weight_of[id]).collect();
    let artists: Vec<Option<u64>> = tracks.iter().map(|id| artist_of.get(id).copied()).collect();
    let _ = writeln!(report, "\n## Scores: {model}\n");
    let kept_n = kept_mask.iter().filter(|k| **k).count();
    let _ = writeln!(
        report,
        "{n} tracks scored: {kept_n} kept, {} left.",
        n - kept_n
    );
    for (reason, count) in &skipped {
        let _ = writeln!(report, "- skipped, {reason}: {count}");
    }
    if kept_n == 0 || kept_n == n {
        let _ = writeln!(report, "\nNo AUC without both kept and left tracks.");
        return;
    }

    // Cosines once: plain, and about the centre of every print of this model.
    let centre = ear::centre(prints.values());
    let plain: Vec<&Print> = tracks.iter().map(|id| &prints[id]).collect();
    let centred: Vec<Print> = plain
        .iter()
        .map(|p| match &centre {
            Some(centre) => p.about(centre).unwrap_or_else(|| (*p).clone()),
            None => (*p).clone(),
        })
        .collect();
    let matrix = |prints: &[&Print]| -> Vec<Vec<f32>> {
        prints
            .iter()
            .map(|a| prints.iter().map(|b| a.cosine(b)).collect())
            .collect()
    };
    let plain_cos = matrix(&plain);
    let centred_cos = matrix(&centred.iter().collect::<Vec<_>>());
    let same_artist = |i: usize, j: usize| artists[i].is_some() && artists[i] == artists[j];

    for artist_out in [false, true] {
        let others =
            |i: usize| (0..n).filter(move |&j| j != i && !(artist_out && same_artist(i, j)));
        let mut methods: Vec<Scored> = Vec::new();
        let m0: Vec<f64> = (0..n)
            .map(|i| {
                let heard: Vec<(Point, f64)> = others(i)
                    .map(|j| (points[&tracks[j]], weights[j]))
                    .collect();
                let taste = sound_taste_of(&heard, SOUND_PLAYS);
                sound_lean(points[&tracks[i]], taste.as_ref())
            })
            .collect();
        methods.push(Scored {
            name: "M0 (three numbers)".into(),
            scores: m0.clone(),
        });
        for (space_name, cos) in [("plain", &plain_cos), ("centred", &centred_cos)] {
            for (aggregate_name, how) in AGGREGATES {
                // Each set's score once; the λ variants only mix them.
                let sets: Vec<(Option<f64>, Option<f64>)> = (0..n)
                    .map(|i| {
                        let set = |kept: bool| {
                            let members = others(i)
                                .filter(|&j| kept_mask[j] == kept)
                                .map(|j| (cos[i][j], weights[j].abs().min(MAX_WEIGHT) as f32))
                                .collect();
                            aggregate(members, how)
                        };
                        (set(true), set(false))
                    })
                    .collect();
                let (kept_mean, left_mean) = (
                    mean_of(sets.iter().filter_map(|s| s.0)),
                    mean_of(sets.iter().filter_map(|s| s.1)),
                );
                for lambda in LAMBDAS {
                    methods.push(Scored {
                        name: format!("prints {space_name} {aggregate_name} λ={lambda}"),
                        // A set with no member for this track counts as the usual
                        // score, not 0: plain cosines sit near 0.7, so 0 would
                        // read as "very unlike" and decide the AUC by itself.
                        scores: sets
                            .iter()
                            .map(|&(kept, left)| {
                                kept.unwrap_or(kept_mean) - lambda * left.unwrap_or(left_mean)
                            })
                            .collect(),
                    });
                }
            }
        }
        let auc_of = |scores: &[f64]| {
            let (kept, left): (Vec<_>, Vec<_>) =
                scores.iter().zip(&kept_mask).partition(|(_, kept)| **kept);
            let kept: Vec<f64> = kept.into_iter().map(|(s, _)| *s).collect();
            let left: Vec<f64> = left.into_iter().map(|(s, _)| *s).collect();
            (
                auc(&kept, &left).unwrap_or(f64::NAN),
                bootstrap(&kept, &left, ROUNDS, SEED),
            )
        };
        // `both` is what the app does where a track has a print: the three
        // numbers and the app's own print rule, each in its own spread. The
        // rule is fixed beforehand, not picked for coming out best here.
        let app = methods
            .iter()
            .find(|method| method.name == APP_RULE)
            .map(|app| app.scores.clone());
        if let Some(scores) = app {
            let both: Vec<f64> = zscores(&m0)
                .iter()
                .zip(zscores(&scores))
                .map(|(a, b)| a + b)
                .collect();
            methods.push(Scored {
                name: format!("both: z(M0) + z({APP_RULE})"),
                scores: both,
            });
        }
        let _ = writeln!(
            report,
            "\n### {}\n",
            if artist_out {
                "Leave the artist out (same-artist members removed from both sets)"
            } else {
                "Leave one out"
            }
        );
        let _ = writeln!(report, "| method | AUC | 95% interval |");
        let _ = writeln!(report, "|---|---|---|");
        for method in &methods {
            let (value, interval) = auc_of(&method.scores);
            let _ = writeln!(
                report,
                "| {} | {value:.3} | {} |",
                method.name,
                interval.map_or("–".into(), |(lo, hi)| format!("{lo:.3}–{hi:.3}"))
            );
        }
        // What a print's step is set by (`ALIKE_STEP` in the selection).
        let _ = writeln!(
            report,
            "\nThe three numbers' lean has a standard deviation of {:.3} across these tracks.",
            spread_of(&m0)
        );

        // The few that matter, held against the three numbers on the same
        // resampled tracks, and what each means in plays.
        let best_name = methods[1..methods.len().saturating_sub(1)]
            .iter()
            .max_by(|a, b| auc_of(&a.scores).0.total_cmp(&auc_of(&b.scores).0))
            .map(|best| best.name.clone());
        let both_name = methods.last().map(|both| both.name.clone());
        let mut shown: Vec<&Scored> = vec![&methods[0]];
        for name in [Some(APP_RULE.to_owned()), best_name, both_name]
            .into_iter()
            .flatten()
        {
            if let Some(method) = methods.iter().find(|method| method.name == name)
                && !shown.iter().any(|seen| seen.name == method.name)
            {
                shown.push(method);
            }
        }
        let _ = writeln!(
            report,
            "\n| method | AUC less M0's | 95% interval | rounds ahead | kept in its top quarter | in its bottom quarter | among all |"
        );
        let _ = writeln!(report, "|---|---|---|---|---|---|---|");
        for method in shown {
            let against = if method.name == methods[0].name {
                None
            } else {
                gain(&method.scores, &m0, &kept_mask, ROUNDS, SEED)
            };
            let (top, bottom, all) = quarters(&method.scores, &kept_mask).unwrap_or_default();
            let _ = writeln!(
                report,
                "| {} | {} | {} | {} | {:.0}% | {:.0}% | {:.0}% |",
                method.name,
                against.map_or("–".into(), |gain| format!("{:+.3}", gain.by)),
                against.map_or("–".into(), |gain| format!(
                    "{:+.3}…{:+.3}",
                    gain.interval.0, gain.interval.1
                )),
                against.map_or("–".into(), |gain| format!("{:.0}%", gain.ahead * 100.0)),
                top * 100.0,
                bottom * 100.0,
                all * 100.0
            );
        }
    }
    let _ = writeln!(
        report,
        "\nThe best print method is picked on the same tracks it is scored on, so its AUC leans optimistic. The app's rule ({APP_RULE}) was itself settled after a first look at these tables, so it leans optimistic too, though less."
    );
}

const THRESHOLDS: [f32; 5] = [0.90, 0.95, 0.97, 0.98, 0.99];
const TOP_PAIRS: usize = 40;

fn space(
    report: &mut String,
    pairs_md: &mut String,
    model: &str,
    order: &[u64],
    prints: &HashMap<u64, Print>,
    listing: &HashMap<u64, Listed>,
    length_of: &dyn Fn(u64) -> Option<f64>,
) {
    let ids: Vec<u64> = order
        .iter()
        .copied()
        .filter(|id| prints.contains_key(id))
        .collect();
    let centre = ear::centre(ids.iter().map(|id| &prints[id]));
    let centred: Vec<Option<Print>> = ids
        .iter()
        .map(|id| centre.as_ref().and_then(|c| prints[id].about(c)))
        .collect();
    let lengths: Vec<Option<f64>> = ids.iter().map(|&id| length_of(id)).collect();
    let mut plain = Vec::new();
    let mut about = Vec::new();
    let mut pairs: Vec<(f32, usize, usize)> = Vec::new();
    for i in 0..ids.len() {
        for j in i + 1..ids.len() {
            let cosine = prints[&ids[i]].cosine(&prints[&ids[j]]);
            plain.push(f64::from(cosine));
            if let (Some(a), Some(b)) = (&centred[i], &centred[j]) {
                about.push(f64::from(a.cosine(b)));
            }
            pairs.push((cosine, i, j));
        }
    }
    let _ = writeln!(report, "\n## The space: {model}\n");
    let _ = writeln!(report, "{} prints, {} pairs.\n", ids.len(), pairs.len());
    if plain.is_empty() {
        return;
    }
    plain.sort_by(f64::total_cmp);
    about.sort_by(f64::total_cmp);
    let _ = writeln!(report, "| decile | plain | about the centre |");
    let _ = writeln!(report, "|---|---|---|");
    for d in 0..=10 {
        let q = f64::from(d) / 10.0;
        let _ = writeln!(
            report,
            "| {}% | {:.3} | {} |",
            d * 10,
            quantile(&plain, q),
            if about.is_empty() {
                "–".into()
            } else {
                format!("{:.3}", quantile(&about, q))
            }
        );
    }
    let close = |i: usize, j: usize| match (lengths[i], lengths[j]) {
        (Some(a), Some(b)) => (a - b).abs() <= ear::TWIN_SECONDS,
        _ => false,
    };
    let _ = writeln!(
        report,
        "\n| plain cosine at least | pairs | of them lengths within {} s (both known) |",
        ear::TWIN_SECONDS
    );
    let _ = writeln!(report, "|---|---|---|");
    for threshold in THRESHOLDS {
        let above: Vec<_> = pairs.iter().filter(|p| p.0 >= threshold).collect();
        let near = above.iter().filter(|p| close(p.1, p.2)).count();
        let _ = writeln!(report, "| {threshold:.2} | {} | {near} |", above.len());
    }

    pairs.sort_by(|a, b| b.0.total_cmp(&a.0));
    let name = |i: usize| {
        let listed = listing.get(&ids[i]).cloned().unwrap_or_default();
        let length = lengths[i].map_or("?".into(), |s| format!("{s:.0} s"));
        format!(
            "{} — {} ({length}, {})",
            listed.title.replace('|', "/"),
            listed.artist.replace('|', "/"),
            ids[i]
        )
    };
    let _ = writeln!(pairs_md, "# The most alike pairs: {model} (private)\n");
    let _ = writeln!(pairs_md, "| cosine | one | the other |");
    let _ = writeln!(pairs_md, "|---|---|---|");
    for &(cosine, i, j) in pairs.iter().take(TOP_PAIRS) {
        let _ = writeln!(pairs_md, "| {cosine:.4} | {} | {} |", name(i), name(j));
    }
}

// ── Session: this half hour's short memory ──────────────────────────────────

/// A session press or play's pull by sound: `PULL[kind].sound` in
/// `src/features/selection/engine.ts`. Twin of its kinds `finished`,
/// `liked`, `more`, `skip`, `mid` and `less`.
#[derive(Debug, Clone, Copy, PartialEq)]
enum Says {
    Finished,
    Liked,
    More,
    Skip,
    Mid,
    Less,
}

impl Says {
    fn sound(self) -> f64 {
        match self {
            Says::Finished => 0.3,
            Says::Liked => 0.5,
            Says::More => 0.6,
            Says::Skip => -0.25,
            Says::Mid => -0.15,
            Says::Less => -1.0,
        }
    }

    /// `SESSION_HALF_MS`, and `SKIP_HALF_MS` for a skip (it fades three times as fast).
    fn half_ms(self) -> f64 {
        match self {
            Says::Skip => 10.0 * 60_000.0,
            _ => 30.0 * 60_000.0,
        }
    }
}

/// Faded below this, a signal says nothing (`SESSION_QUIET`).
const SESSION_QUIET: f64 = 0.05;
/// Nothing older than this counts at all.
const SESSION_REACH_MS: i64 = 3 * 3_600_000;
/// Kept tracks with a print and a profile the session needs before its sound
/// has a say (`SESSION_SOUND_TRACKS`).
const SESSION_SOUND_TRACKS: usize = 2;
/// Leaving the last quarter is as good as hearing it out (`LATE_SHARE` in `session.ts`).
const LATE_SHARE: f64 = 0.75;
const DAY_MS: i64 = 86_400_000;

/// One closed play of the diary, as the session reads it.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Play {
    track: u64,
    /// When it started, ms since 1970, UTC.
    at: i64,
    outcome: u8,
    /// Seconds really heard.
    heard: u32,
    /// Seconds in when it ended, and the track's length.
    position: u32,
    length: u32,
    flags: u8,
}

impl Play {
    /// What this play tells the session, as `signalsOf` gets it: heard out
    /// (or again) is «finished», and so is a skip in the last quarter
    /// (`onLeave` in `session.ts`); the flags add «liked» and «more», an
    /// early skip is «skip», a later one before the last quarter «mid»,
    /// «не то» is «less».
    fn says(&self) -> Vec<Says> {
        use diary::{flag, outcome as o};
        let mut says = Vec::new();
        match self.outcome {
            o::FINISHED | o::AGAIN => says.push(Says::Finished),
            o::REJECTED => says.push(Says::Less),
            o::SKIPPED if self.heard < EARLY_S => says.push(Says::Skip),
            o::SKIPPED
                if self.length == 0
                    || f64::from(self.position) < LATE_SHARE * f64::from(self.length) =>
            {
                says.push(Says::Mid);
            }
            o::SKIPPED => says.push(Says::Finished),
            _ => {}
        }
        if self.flags & flag::LIKED != 0 {
            says.push(Says::Liked);
        }
        if self.flags & flag::MORE != 0 {
            says.push(Says::More);
        }
        says
    }

    /// Whether the play itself was kept (`Some(true)`) or left: heard out,
    /// again, liked or «больше такого» against an early skip or «не то».
    /// `None` when it says neither, or both.
    fn label(&self) -> Option<bool> {
        use diary::{flag, outcome as o};
        let kept = matches!(self.outcome, o::FINISHED | o::AGAIN)
            || self.flags & (flag::LIKED | flag::MORE) != 0;
        let left =
            self.outcome == o::REJECTED || (self.outcome == o::SKIPPED && self.heard < EARLY_S);
        match (kept, left) {
            (true, false) => Some(true),
            (false, true) => Some(false),
            _ => None,
        }
    }

    /// When it ended (what the app's session stamps it with), not after `now`.
    fn ended(&self, now: i64) -> i64 {
        (self.at + i64::from(self.heard) * 1000).min(now)
    }
}

/// The session's tracks at `now`, each with its signals faded and summed, as
/// `sessionAlikeRequest` sums them: above 0 kept, below 0 left. `plays` are
/// those that started before `now`; `except` (the track being asked about)
/// never counts. Sorted by track id.
fn session_weights(plays: &[Play], now: i64, except: u64) -> Vec<(u64, f64)> {
    let mut sums: HashMap<u64, f64> = HashMap::new();
    for play in plays.iter().filter(|p| p.at < now && p.track != except) {
        let age = now - play.ended(now);
        if age > SESSION_REACH_MS {
            continue;
        }
        for says in play.says() {
            let weight = 0.5f64.powf(age as f64 / says.half_ms());
            if weight < SESSION_QUIET {
                continue;
            }
            *sums.entry(play.track).or_default() += weight * says.sound();
        }
    }
    let mut weights: Vec<(u64, f64)> = sums.into_iter().filter(|&(_, w)| w != 0.0).collect();
    weights.sort_by_key(|&(track, _)| track);
    weights
}

/// The share of `crowd` that `score` outscores, ties half: where one track
/// sits among the others of the same answer. `None` for an empty crowd.
fn share_of(score: f64, crowd: &[f64]) -> Option<f64> {
    if crowd.is_empty() {
        return None;
    }
    let beaten: f64 = crowd
        .iter()
        .map(|&other| {
            if score > other {
                1.0
            } else if score == other {
                0.5
            } else {
                0.0
            }
        })
        .sum();
    Some(beaten / crowd.len() as f64)
}

/// The tracks of each bootstrap round, drawn by whole days: as many days as
/// there are, with replacement, and every track of each day drawn.
fn day_rounds(days: &[i64], rounds: usize, seed: u64) -> Vec<Vec<usize>> {
    let mut by_day: std::collections::BTreeMap<i64, Vec<usize>> = Default::default();
    for (i, &day) in days.iter().enumerate() {
        by_day.entry(day).or_default().push(i);
    }
    let groups: Vec<Vec<usize>> = by_day.into_values().collect();
    if groups.is_empty() {
        return Vec::new();
    }
    let mut rng = Rng(seed);
    (0..rounds)
        .map(|_| {
            (0..groups.len())
                .flat_map(|_| groups[rng.below(groups.len())].iter().copied())
                .collect()
        })
        .collect()
}

/// The AUC of the tracks at `at`.
fn auc_at(scores: &[f64], kept_mask: &[bool], at: &[usize]) -> Option<f64> {
    let (mut kept, mut left) = (Vec::new(), Vec::new());
    for &i in at {
        (if kept_mask[i] { &mut kept } else { &mut left }).push(scores[i]);
    }
    auc(&kept, &left)
}

/// A 95 % interval for the AUC, resampling whole days: plays of one evening
/// are not independent. A round that draws no kept or no left track is
/// passed over.
fn bootstrap_by_day(
    scores: &[f64],
    kept_mask: &[bool],
    days: &[i64],
    rounds: usize,
    seed: u64,
) -> Option<(f64, f64)> {
    let mut aucs: Vec<f64> = day_rounds(days, rounds, seed)
        .iter()
        .filter_map(|at| auc_at(scores, kept_mask, at))
        .collect();
    if aucs.is_empty() {
        return None;
    }
    aucs.sort_by(f64::total_cmp);
    Some((quantile(&aucs, 0.025), quantile(&aucs, 0.975)))
}

/// [`gain`], resampling whole days.
fn gain_by_day(
    ours: &[f64],
    theirs: &[f64],
    kept_mask: &[bool],
    days: &[i64],
    rounds: usize,
    seed: u64,
) -> Option<Gain> {
    let every: Vec<usize> = (0..kept_mask.len()).collect();
    let difference = |at: &[usize]| -> Option<f64> {
        Some(auc_at(ours, kept_mask, at)? - auc_at(theirs, kept_mask, at)?)
    };
    let by = difference(&every)?;
    let mut gains: Vec<f64> = day_rounds(days, rounds, seed)
        .iter()
        .filter_map(|at| difference(at))
        .collect();
    if gains.is_empty() {
        return None;
    }
    let ahead = gains.iter().filter(|gain| **gain > 0.0).count() as f64 / gains.len() as f64;
    gains.sort_by(f64::total_cmp);
    Some(Gain {
        by,
        interval: (quantile(&gains, 0.025), quantile(&gains, 0.975)),
        ahead,
    })
}

const SESSION_AGGREGATES: [(&str, Aggregate); 4] = [
    ("mean", Aggregate::Mean),
    ("top1", Aggregate::Top(1)),
    ("top3", Aggregate::Top(3)),
    // The app's own: in a session's small sets this is nearly the mean.
    ("top10", Aggregate::Top(10)),
];

/// One scored target: kept or left, its day, whether it was the track's
/// first play, and its share of the crowd by every method.
struct Target {
    kept: bool,
    day: i64,
    first: bool,
    shares: Vec<f64>,
    /// The standard deviation of the three numbers' lean across the crowd
    /// under this target's context.
    numbers_spread: f64,
}

/// Does this session's short memory pull the next tracks by sound? Every
/// play with a clear label is held against the session before it, among a
/// crowd of every track that could have been offered.
fn score_session(
    report: &mut String,
    model: &str,
    plays: &[Play],
    prints: &HashMap<u64, Print>,
    points: &HashMap<u64, Point>,
) {
    let _ = writeln!(report, "\n## Session: {model}\n");
    // The crowd: every track with both a print by this model and a profile.
    let mut crowd: Vec<u64> = prints
        .keys()
        .copied()
        .filter(|id| points.contains_key(id))
        .collect();
    crowd.sort_unstable();
    let place: HashMap<u64, usize> = crowd.iter().enumerate().map(|(i, &id)| (id, i)).collect();
    let centre = ear::centre(prints.values());
    let plain: Vec<&Print> = crowd.iter().map(|id| &prints[id]).collect();
    let centred: Vec<Print> = plain
        .iter()
        .map(|p| match &centre {
            Some(centre) => p.about(centre).unwrap_or_else(|| (*p).clone()),
            None => (*p).clone(),
        })
        .collect();
    let matrix = |prints: &[&Print]| -> Vec<Vec<f32>> {
        prints
            .iter()
            .map(|a| prints.iter().map(|b| a.cosine(b)).collect())
            .collect()
    };
    let spaces = [
        ("plain", matrix(&plain)),
        ("centred", matrix(&centred.iter().collect::<Vec<_>>())),
    ];
    let mut names = vec!["M0 (three numbers)".to_owned()];
    for (space_name, _) in &spaces {
        for (aggregate_name, _) in SESSION_AGGREGATES {
            for lambda in LAMBDAS {
                names.push(format!("prints {space_name} {aggregate_name} λ={lambda}"));
            }
        }
    }

    let (mut targets, mut kept_targets, mut no_label) = (0usize, 0usize, 0usize);
    let mut skipped: Vec<(String, usize)> = Vec::new();
    let mut scored: Vec<Target> = Vec::new();
    let mut seen: HashSet<u64> = HashSet::new();
    let mut start = 0;
    for (i, play) in plays.iter().enumerate() {
        let first = seen.insert(play.track);
        let Some(kept) = play.label() else {
            no_label += 1;
            continue;
        };
        targets += 1;
        kept_targets += usize::from(kept);
        // Only plays that started before this one, and not too long before.
        while plays[start].at < play.at - SESSION_REACH_MS - DAY_MS {
            start += 1;
        }
        let before: Vec<Play> = plays[start..i]
            .iter()
            .copied()
            .filter(|p| p.at < play.at)
            .collect();
        let Some(&me) = place.get(&play.track) else {
            bump(&mut skipped, "no print or profile");
            continue;
        };
        // The context: the session's tracks that have a print and a profile.
        let members: Vec<(usize, f64)> = session_weights(&before, play.at, play.track)
            .into_iter()
            .filter_map(|(track, weight)| Some((*place.get(&track)?, weight)))
            .collect();
        if members.iter().filter(|(_, w)| *w > 0.0).count() < SESSION_SOUND_TRACKS {
            bump(&mut skipped, "context too thin");
            continue;
        }
        // Every method's score of one track of the crowd, without itself in the sets.
        let score = |c: usize| -> Vec<f64> {
            let others = || members.iter().filter(move |(m, _)| *m != c);
            let heard: Vec<(Point, f64)> = others().map(|&(m, w)| (points[&crowd[m]], w)).collect();
            let taste = sound_taste_of(&heard, SESSION_SOUND_TRACKS);
            let mut out = vec![sound_lean(points[&crowd[c]], taste.as_ref())];
            for (_, cos) in &spaces {
                for (_, how) in SESSION_AGGREGATES {
                    let set = |kept: bool| {
                        let members = others()
                            .filter(|(_, w)| (*w > 0.0) == kept)
                            .map(|&(m, w)| (cos[c][m], w.abs() as f32))
                            .collect();
                        aggregate(members, how).unwrap_or(0.0)
                    };
                    let (to_kept, to_left) = (set(true), set(false));
                    for lambda in LAMBDAS {
                        out.push(to_kept - lambda * to_left);
                    }
                }
            }
            out
        };
        let mine = score(me);
        let others: Vec<Vec<f64>> = (0..crowd.len()).filter(|&c| c != me).map(score).collect();
        let numbers: Vec<f64> = others.iter().map(|s| s[0]).chain([mine[0]]).collect();
        let shares = (0..names.len())
            .map(|k| {
                let crowd_scores: Vec<f64> = others.iter().map(|s| s[k]).collect();
                share_of(mine[k], &crowd_scores).unwrap_or(0.5)
            })
            .collect();
        scored.push(Target {
            kept,
            day: play.at.div_euclid(DAY_MS),
            first,
            shares,
            numbers_spread: spread_of(&numbers),
        });
    }

    let kept_scored = scored.iter().filter(|t| t.kept).count();
    let mut days: Vec<i64> = scored.iter().map(|t| t.day).collect();
    days.sort_unstable();
    let mut per_day: Vec<usize> = days.chunk_by(|a, b| a == b).map(<[i64]>::len).collect();
    per_day.sort_unstable_by(|a, b| b.cmp(a));
    let _ = writeln!(
        report,
        "{} SoundCloud plays: {targets} targets ({kept_targets} kept, {} left); {no_label} plays with no clear label are not targets.",
        plays.len(),
        targets - kept_targets
    );
    let _ = writeln!(
        report,
        "{} scored ({kept_scored} kept, {} left), each placed among a crowd of {} tracks (a print and a profile), less itself.",
        scored.len(),
        scored.len() - kept_scored,
        crowd.len()
    );
    for (reason, count) in &skipped {
        let _ = writeln!(report, "- not scored, {reason}: {count}");
    }
    let _ = writeln!(
        report,
        "\nIntervals resample whole days (UTC day of the play's start, {} rounds): {} days; the busiest holds {} scored targets ({:.0}%), the next {}.",
        ROUNDS,
        per_day.len(),
        per_day.first().copied().unwrap_or(0),
        100.0 * per_day.first().copied().unwrap_or(0) as f64 / scored.len().max(1) as f64,
        per_day
            .iter()
            .skip(1)
            .take(4)
            .map(ToString::to_string)
            .collect::<Vec<_>>()
            .join(", ")
    );
    // What a print's step in a session is set by (`SESSION_ALIKE_STEP` in the selection).
    let mut spreads: Vec<f64> = scored.iter().map(|t| t.numbers_spread).collect();
    spreads.sort_by(f64::total_cmp);
    if !spreads.is_empty() {
        let _ = writeln!(
            report,
            "\nThe three numbers' lean across the crowd has a standard deviation of {:.3} under the middle target's context (a quarter of targets under {:.3}, a quarter over {:.3}).",
            quantile(&spreads, 0.5),
            quantile(&spreads, 0.25),
            quantile(&spreads, 0.75)
        );
    }
    if kept_scored == 0 || kept_scored == scored.len() {
        let _ = writeln!(report, "\nNo AUC without both kept and left targets.");
        return;
    }

    let column =
        |k: usize, of: &[&Target]| -> Vec<f64> { of.iter().map(|t| t.shares[k]).collect() };
    let all: Vec<&Target> = scored.iter().collect();
    let first: Vec<&Target> = scored.iter().filter(|t| t.first).collect();
    let mask = |of: &[&Target]| -> Vec<bool> { of.iter().map(|t| t.kept).collect() };
    let days_of = |of: &[&Target]| -> Vec<i64> { of.iter().map(|t| t.day).collect() };
    let auc_of = |scores: &[f64], of: &[&Target]| {
        auc_at(scores, &mask(of), &(0..of.len()).collect::<Vec<_>>())
    };
    // The best print method on all targets, for the record; `both` is the
    // mean of M0's share and the app's own rule's, fixed beforehand.
    let best = (1..names.len())
        .max_by(|&a, &b| {
            let at = |k| auc_of(&column(k, &all), &all).unwrap_or(f64::NAN);
            at(a).total_cmp(&at(b))
        })
        .unwrap_or(1);
    let app = names
        .iter()
        .position(|name| name == APP_RULE)
        .unwrap_or(best);
    let both_name = format!("both: mean of M0's share and {}'s", names[app]);
    let with_both = |of: &[&Target]| -> Vec<(String, Vec<f64>)> {
        let mut methods: Vec<(String, Vec<f64>)> = names
            .iter()
            .enumerate()
            .map(|(k, name)| (name.clone(), column(k, of)))
            .collect();
        let both = column(0, of)
            .iter()
            .zip(column(app, of))
            .map(|(a, b)| (a + b) / 2.0)
            .collect();
        methods.push((both_name.clone(), both));
        methods
    };
    let table = |report: &mut String, of: &[&Target], title: &str| {
        let kept_n = of.iter().filter(|t| t.kept).count();
        let mut day_set: Vec<i64> = days_of(of);
        day_set.sort_unstable();
        day_set.dedup();
        let _ = writeln!(
            report,
            "\n### {title}\n\n{} targets ({kept_n} kept, {} left) on {} days.\n",
            of.len(),
            of.len() - kept_n,
            day_set.len()
        );
        if kept_n == 0 || kept_n == of.len() {
            let _ = writeln!(report, "No AUC without both kept and left targets.");
            return;
        }
        let _ = writeln!(report, "| method | AUC | 95% interval (by day) |");
        let _ = writeln!(report, "|---|---|---|");
        for (name, scores) in with_both(of) {
            let value = auc_of(&scores, of).unwrap_or(f64::NAN);
            let interval = bootstrap_by_day(&scores, &mask(of), &days_of(of), ROUNDS, SEED);
            let _ = writeln!(
                report,
                "| {name} | {value:.3} | {} |",
                interval.map_or("–".into(), |(lo, hi)| format!("{lo:.3}–{hi:.3}"))
            );
        }
    };
    table(report, &all, "All targets");

    let methods = with_both(&all);
    let kept_mask = mask(&all);
    let day_of = days_of(&all);
    let _ = writeln!(
        report,
        "\n| method | AUC less M0's | 95% interval (by day) | rounds ahead | kept in its top quarter | in its bottom quarter | among all |"
    );
    let _ = writeln!(report, "|---|---|---|---|---|---|---|");
    let mut shown_rows = vec![0, app];
    if best != app {
        shown_rows.push(best);
    }
    shown_rows.push(methods.len() - 1);
    for &k in &shown_rows {
        let (name, scores) = &methods[k];
        let against = (k != 0)
            .then(|| gain_by_day(scores, &methods[0].1, &kept_mask, &day_of, ROUNDS, SEED))
            .flatten();
        let (top, bottom, among) = quarters(scores, &kept_mask).unwrap_or_default();
        let _ = writeln!(
            report,
            "| {name} | {} | {} | {} | {:.0}% | {:.0}% | {:.0}% |",
            against.map_or("–".into(), |gain| format!("{:+.3}", gain.by)),
            against.map_or("–".into(), |gain| format!(
                "{:+.3}…{:+.3}",
                gain.interval.0, gain.interval.1
            )),
            against.map_or("–".into(), |gain| format!("{:.0}%", gain.ahead * 100.0)),
            top * 100.0,
            bottom * 100.0,
            among * 100.0
        );
    }
    // How much one day decides: the same three without the busiest day.
    let mut per_day_count: HashMap<i64, usize> = HashMap::new();
    for target in &all {
        *per_day_count.entry(target.day).or_default() += 1;
    }
    let busiest = per_day_count
        .into_iter()
        .max_by_key(|&(day, n)| (n, std::cmp::Reverse(day)))
        .map(|(day, _)| day);
    if let Some(busiest) = busiest {
        let rest: Vec<&Target> = all.iter().copied().filter(|t| t.day != busiest).collect();
        let shown: Vec<String> = with_both(&rest)
            .iter()
            .enumerate()
            .filter(|(k, _)| shown_rows.contains(k))
            .map(|(_, (name, scores))| {
                format!(
                    "{} {}",
                    name.split(':').next().unwrap_or(name),
                    auc_of(scores, &rest).map_or("–".into(), |v| format!("{v:.3}"))
                )
            })
            .collect();
        let _ = writeln!(
            report,
            "\nWithout the busiest day ({} targets left): AUC of {}.",
            rest.len(),
            shown.join("; ")
        );
    }
    table(
        report,
        &first,
        "First plays only (the track's first play in the diary)",
    );
    let _ = writeln!(
        report,
        "\nThe best print method is picked on the same targets it is scored on, so its AUC leans optimistic; `both` uses the app's rule ({APP_RULE}), fixed beforehand."
    );
}

#[cfg(test)]
mod tests {
    use super::*;
    use diary::{flag, outcome};

    #[test]
    fn labels_follow_the_selection() {
        let mut counts = Counts::default();
        counts.add(outcome::FINISHED, 200, 0);
        counts.add(outcome::AGAIN, 200, flag::LIKED);
        counts.add(outcome::SKIPPED, 12, 0);
        counts.add(outcome::SKIPPED, 90, 0); // the middle: neither
        counts.add(outcome::REJECTED, 5, 0);
        counts.add(outcome::STOPPED, 3, flag::MORE); // a flag still counts
        assert_eq!(
            counts,
            Counts {
                finished: 1,
                again: 1,
                rejected: 1,
                early: 1,
                liked: 1,
                more: 1,
            }
        );
        // good = 1 + 1.5 + 1 + 1, bad = 1 + 2.
        assert!((counts.weight() - 1.5).abs() < 1e-12);
    }

    #[test]
    fn the_three_numbers_as_the_selection_reads_them() {
        assert_eq!(point_of(0.5, 0.2, None), [0.5, 0.2, 0.5]);
        assert_eq!(point_of(0.5, 0.2, Some(200.0)), [0.5, 0.2, 1.0]);
        assert_eq!(point_of(0.5, 0.2, Some(30.0))[2], 0.0);
        let a = [0.8, 0.6, 0.7];
        let b = [0.2, 0.3, 0.2];
        let mut heard = vec![(a, 1.0), (b, -1.0), (b, 0.0)];
        // Too few kept tracks: nothing learned.
        assert_eq!(sound_taste_of(&heard, 2), None);
        heard.push((a, 1.0));
        let taste = sound_taste_of(&heard, 2).unwrap();
        assert_eq!(taste.kept, a);
        assert_eq!(taste.left, Some(b));
        // Right on the kept sound: 2·0.25 − 1.2·(closeness to left − 0.75), clamped.
        let to_left = closeness(a, b) - 0.75;
        let expected = (2.0 * 0.25 - 1.2 * to_left).clamp(-0.5, 0.5);
        assert!((sound_lean(a, Some(&taste)) - expected).abs() < 1e-12);
        assert_eq!(sound_lean(b, Some(&taste)), -0.5);
        assert_eq!(sound_lean(a, None), 0.0);
        assert!((closeness([0.0; 3], [1.0; 3])).abs() < 1e-12);
    }

    #[test]
    fn auc_counts_ties_half() {
        assert_eq!(auc(&[3.0, 4.0], &[1.0, 2.0]), Some(1.0));
        assert_eq!(auc(&[1.0], &[2.0]), Some(0.0));
        assert_eq!(auc(&[1.0, 1.0], &[1.0]), Some(0.5));
        assert_eq!(auc(&[], &[1.0]), None);
        // Against counting every pair.
        let kept = [0.3, 0.9, 0.5, 0.5, 0.1];
        let left = [0.5, 0.2, 0.2, 0.7];
        let mut wins = 0.0;
        for k in kept {
            for l in left {
                wins += if k > l {
                    1.0
                } else if k == l {
                    0.5
                } else {
                    0.0
                };
            }
        }
        let expected = wins / (kept.len() * left.len()) as f64;
        assert!((auc(&kept, &left).unwrap() - expected).abs() < 1e-12);
    }

    #[test]
    fn the_bootstrap_brackets_the_auc_and_repeats() {
        let kept: Vec<f64> = (0..40).map(|i| f64::from(i) / 40.0 + 0.2).collect();
        let left: Vec<f64> = (0..40).map(|i| f64::from(i) / 40.0).collect();
        let value = auc(&kept, &left).unwrap();
        let (lo, hi) = bootstrap(&kept, &left, 500, 7).unwrap();
        assert!(lo < value && value < hi, "{lo} {value} {hi}");
        assert_eq!(bootstrap(&kept, &left, 500, 7), Some((lo, hi)));
        assert_eq!(bootstrap(&[], &left, 500, 7), None);
    }

    #[test]
    fn a_gain_is_about_the_difference() {
        // One method tells them apart perfectly, the other not at all.
        let kept_mask: Vec<bool> = (0..40).map(|i| i < 20).collect();
        let sharp: Vec<f64> = (0..40).map(|i| if i < 20 { 1.0 } else { 0.0 }).collect();
        let blind: Vec<f64> = (0..40).map(|i| f64::from(i % 2)).collect();
        let won = gain(&sharp, &blind, &kept_mask, 300, 3).unwrap();
        assert!((won.by - 0.5).abs() < 1e-12);
        assert!(won.interval.0 > 0.2 && won.interval.1 <= 0.8, "{won:?}");
        assert_eq!(won.ahead, 1.0);
        // Against itself there is nothing to gain, in any round.
        let same = gain(&sharp, &sharp, &kept_mask, 300, 3).unwrap();
        assert_eq!((same.by, same.interval, same.ahead), (0.0, (0.0, 0.0), 0.0));
        assert_eq!(gain(&sharp, &blind, &[true; 40], 300, 3), None);
    }

    #[test]
    fn quarters_count_the_kept_at_both_ends() {
        let scores = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2];
        let kept = [true, true, false, true, false, false, true, false];
        // The top two are both kept, the bottom two hold one, half are kept in all.
        assert_eq!(quarters(&scores, &kept), Some((1.0, 0.5, 0.5)));
        assert_eq!(quarters(&[1.0, 2.0, 3.0], &[true, false, true]), None);
    }

    #[test]
    fn zscores_center_and_scale() {
        let z = zscores(&[1.0, 2.0, 3.0]);
        assert!(z[1].abs() < 1e-12);
        assert!((z[2] - 1.224_744_871).abs() < 1e-6);
        assert_eq!(zscores(&[2.0, 2.0]), [0.0, 0.0]);
        assert!((spread_of(&[1.0, 3.0]) - 1.0).abs() < 1e-12);
        assert_eq!(spread_of(&[]), 0.0);
        assert_eq!(mean_of([1.0, 2.0].into_iter()), 1.5);
        assert_eq!(mean_of(std::iter::empty()), 0.0);
    }

    const MIN: i64 = 60_000;

    fn play(track: u64, at: i64, outcome: u8, heard: u32, flags: u8) -> Play {
        Play {
            track,
            at,
            outcome,
            heard,
            position: heard,
            length: 200,
            flags,
        }
    }

    #[test]
    fn a_play_says_what_the_session_hears() {
        let says = |p: Play| p.says();
        assert_eq!(
            says(play(1, 0, outcome::FINISHED, 200, 0)),
            [Says::Finished]
        );
        assert_eq!(
            says(play(1, 0, outcome::AGAIN, 200, flag::LIKED | flag::MORE)),
            [Says::Finished, Says::Liked, Says::More]
        );
        assert_eq!(says(play(1, 0, outcome::SKIPPED, 29, 0)), [Says::Skip]);
        assert_eq!(says(play(1, 0, outcome::SKIPPED, 90, 0)), [Says::Mid]);
        // Left in the last quarter: as good as heard out.
        assert_eq!(says(play(1, 0, outcome::SKIPPED, 160, 0)), [Says::Finished]);
        // Stopped by the app: nothing by how it ended.
        assert_eq!(
            says(play(1, 0, outcome::STOPPED, 10, flag::LIKED)),
            [Says::Liked]
        );
        assert_eq!(says(play(1, 0, outcome::REJECTED, 5, 0)), [Says::Less]);
        // Labels: clear ones only.
        assert_eq!(play(1, 0, outcome::FINISHED, 200, 0).label(), Some(true));
        assert_eq!(
            play(1, 0, outcome::STOPPED, 10, flag::MORE).label(),
            Some(true)
        );
        assert_eq!(play(1, 0, outcome::SKIPPED, 10, 0).label(), Some(false));
        assert_eq!(play(1, 0, outcome::REJECTED, 100, 0).label(), Some(false));
        assert_eq!(play(1, 0, outcome::SKIPPED, 90, 0).label(), None);
        assert_eq!(play(1, 0, outcome::STOPPED, 90, 0).label(), None);
        assert_eq!(play(1, 0, outcome::REJECTED, 5, flag::LIKED).label(), None);
    }

    #[test]
    fn session_signals_fade_and_add_up_per_track() {
        let now = 1_000 * MIN;
        // Each play ends `heard` seconds after it starts: 1 s here, so ages are exact-ish.
        let at = |minutes_ago: i64| now - minutes_ago * MIN - 1000;
        let plays = [
            // Heard out half an hour ago: 0.3 × 0.5; liked too: + 0.5 × 0.5.
            play(1, at(30), outcome::FINISHED, 1, flag::LIKED),
            // An early skip ten minutes ago: −0.25 × 0.5…
            play(2, at(10), outcome::SKIPPED, 1, 0),
            // …and one 50 minutes ago is under 0.05 by then (1/32): dropped.
            play(3, at(50), outcome::SKIPPED, 1, 0),
            // Track 4 heard out just now and left in the middle (it ends after
            // `now`, so it counts as now): 0.3 − 0.15.
            play(4, at(0), outcome::FINISHED, 1, 0),
            play(4, at(0), outcome::SKIPPED, 90, 0),
            // Older than three hours: nothing, even «не то».
            play(5, at(200), outcome::REJECTED, 1, 0),
            // The track asked about never counts…
            play(9, at(0), outcome::FINISHED, 1, 0),
            // …nor anything that starts at `now` or later.
            play(6, now, outcome::FINISHED, 1, 0),
        ];
        let weights = session_weights(&plays, now, 9);
        let ids: Vec<u64> = weights.iter().map(|&(id, _)| id).collect();
        assert_eq!(ids, [1, 2, 4]);
        let near = |got: f64, want: f64| (got - want).abs() < 1e-3;
        assert!(near(weights[0].1, 0.4), "{weights:?}");
        assert!(near(weights[1].1, -0.125), "{weights:?}");
        assert!(near(weights[2].1, 0.15), "{weights:?}");
        // Two heard out and three early skips of one track: one sum, left.
        let even = [
            play(7, at(0), outcome::FINISHED, 0, 0),
            play(7, at(0), outcome::FINISHED, 0, 0),
            play(7, at(0), outcome::SKIPPED, 0, 0),
            play(7, at(0), outcome::SKIPPED, 0, 0),
            play(7, at(0), outcome::SKIPPED, 0, 0),
        ];
        let summed = session_weights(&even, now, 0);
        assert!(
            summed.len() == 1 && near(summed[0].1, 0.6 - 0.75),
            "{summed:?}"
        );
    }

    #[test]
    fn a_share_of_the_crowd_counts_ties_half() {
        assert_eq!(share_of(0.5, &[0.1, 0.5, 0.9, 0.2]), Some(0.625));
        assert_eq!(share_of(1.0, &[0.1, 0.2]), Some(1.0));
        assert_eq!(share_of(0.0, &[0.0]), Some(0.5));
        assert_eq!(share_of(0.0, &[]), None);
    }

    #[test]
    fn the_day_bootstrap_brackets_the_auc_and_repeats() {
        // Ten days, eight targets each, kept ones scoring a little higher.
        let n = 80;
        let days: Vec<i64> = (0..n).map(|i| i64::from(i) / 8).collect();
        let kept_mask: Vec<bool> = (0..n).map(|i| i % 2 == 0).collect();
        let scores: Vec<f64> = (0..n)
            .map(|i| f64::from((i * 37) % 23) / 23.0 + if i % 2 == 0 { 0.3 } else { 0.0 })
            .collect();
        let value = auc_at(&scores, &kept_mask, &(0..80).collect::<Vec<_>>()).unwrap();
        let (lo, hi) = bootstrap_by_day(&scores, &kept_mask, &days, 500, 7).unwrap();
        assert!(lo < value && value < hi, "{lo} {value} {hi}");
        assert_eq!(
            bootstrap_by_day(&scores, &kept_mask, &days, 500, 7),
            Some((lo, hi))
        );
        // Each round draws whole days: as many tracks as the days drawn hold.
        for round in day_rounds(&days, 20, 3) {
            assert_eq!(round.len(), 80);
            assert!(
                round
                    .chunks(8)
                    .all(|day| day.windows(2).all(|w| w[1] == w[0] + 1))
            );
        }
        // One day holding everything: every round is that day.
        let one = vec![0; n as usize];
        let (lo, hi) = bootstrap_by_day(&scores, &kept_mask, &one, 50, 7).unwrap();
        assert!((lo - value).abs() < 1e-12 && (hi - value).abs() < 1e-12);
        assert_eq!(bootstrap_by_day(&scores, &[true; 80], &days, 50, 7), None);
        // The paired gain, by day: against itself nothing, against noise a clear win.
        let same = gain_by_day(&scores, &scores, &kept_mask, &days, 200, 5).unwrap();
        assert_eq!((same.by, same.interval, same.ahead), (0.0, (0.0, 0.0), 0.0));
        let sharp: Vec<f64> = kept_mask.iter().map(|&k| f64::from(u8::from(k))).collect();
        let won = gain_by_day(&sharp, &scores, &kept_mask, &days, 200, 5).unwrap();
        assert!(
            won.by > 0.0 && won.interval.0 > 0.0 && won.ahead == 1.0,
            "{won:?}"
        );
    }

    #[test]
    fn aggregate_is_the_ears_likeness() {
        let mut values = vec![0.0f32; ear::DIMENSIONS];
        let mut print = |a: usize, b: f32| {
            values.iter_mut().for_each(|v| *v = 0.0);
            values[0] = 1.0;
            values[a] = b;
            Print::from_raw(&values).unwrap()
        };
        let candidate = print(0, 1.0);
        let members = [print(1, 0.5), print(2, 1.0), print(3, 3.0), print(4, 0.1)];
        let weights = [1.0, 2.5, 0.0, 3.0];
        let set: Vec<ear::Member<'_>> = members
            .iter()
            .zip(weights)
            .enumerate()
            .map(|(i, (print, weight))| ear::Member {
                track_id: i as u64 + 10,
                print,
                weight,
            })
            .collect();
        for (_, how) in AGGREGATES {
            let want = ear::likeness(1, &candidate, &set, how).unwrap().score;
            let got = aggregate(
                members
                    .iter()
                    .zip(weights)
                    .map(|(m, w)| (candidate.cosine(m), w))
                    .collect(),
                how,
            )
            .unwrap();
            assert!((f64::from(want) - got).abs() < 1e-6, "{how:?}");
        }
        assert_eq!(aggregate(vec![(0.5, 0.0)], Aggregate::Mean), None);
    }
}
