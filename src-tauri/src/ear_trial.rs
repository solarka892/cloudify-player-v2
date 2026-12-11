//! The trial: do prints tell what this listener hears out from what they
//! skip better than the three numbers (energy, brightness, tempo) the
//! selection uses today?
//!
//! An ignored test, run by hand on COPIES of a diary and a stash (never the
//! live files): it fetches the same ~30-second sample the app fetches for
//! every track it plays (once per track, gently, keeping what it fetched),
//! hears each with one or more models, and scores every track leave-one-out
//! against the others the listener kept or left. Everything it writes goes
//! into its out folder: `report.md` (numbers only, fit to quote) and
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

/// Each score as standard deviations from their mean (0 for all when they do not vary).
fn zscores(values: &[f64]) -> Vec<f64> {
    let n = values.len() as f64;
    let mean = values.iter().sum::<f64>() / n;
    let spread = (values.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / n).sqrt();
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
const APP_RULE: &str = "prints centred top5 λ=0.6";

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
        let best = methods[1..]
            .iter()
            .max_by(|a, b| auc_of(&a.scores).0.total_cmp(&auc_of(&b.scores).0))
            .map(|best| (best.name.clone(), best.scores.clone()));
        if let Some((name, scores)) = best {
            let both: Vec<f64> = zscores(&m0)
                .iter()
                .zip(zscores(&scores))
                .map(|(a, b)| a + b)
                .collect();
            methods.push(Scored {
                name: format!("both: z(M0) + z({name})"),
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
        "\nThe best print method is picked on the same tracks it is scored on, so its AUC (and `both`) leans optimistic."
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
        assert_eq!(mean_of([1.0, 2.0].into_iter()), 1.5);
        assert_eq!(mean_of(std::iter::empty()), 0.0);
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
