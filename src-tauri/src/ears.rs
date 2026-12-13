//! «Слух»: a print of how each track sounds, made by a small neural network
//! (`crates/ear`) from the same audio the sound measurement already has, and
//! kept in `prints.sqlite3` in the app's data folder.
//!
//! A print is only made for a track the app measures anyway (one being
//! played): from the sample the measurement just fetched, or from the saved
//! file. Nothing here walks the library or fetches in bulk. A track measured
//! before the model arrived gets its audio fetched once more, the next time
//! it plays, and only for the print.
//!
//! The network runs only in builds for the targets with `cfg(hearing)` (ONNX
//! Runtime linked in; see `build.rs`) and only when a model file is in
//! `<app data>/ear/` (or named by `CLOUDIFY_EAR_MODEL`). The file is brought
//! by a button in Settings (`ear_fetch.rs`) and dropped by another; either
//! way hearing starts or stops at once, without a restart. Without a model,
//! every question here answers "nothing known", and the rest of the app does
//! not notice.
//!
//! All "how alike" questions are answered from a copy of the prints in
//! memory, never by reading SQLite per question.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError, RwLock};
use std::time::{Duration, Instant};

use ear::{Aggregate, Centre, Member, Print};
use serde::{Deserialize, Serialize};
use stash::Prints;

use crate::ear_fetch::{self, Cancel, Fetched, Source, Throttle, check_file};

/// How a candidate is held against the kept and the left sets: the mean of
/// its ten strongest likenesses (near one corner of a varied taste is
/// enough; the mean over a whole taste told nothing). From the trial
/// (`ear_trial.rs`, `docs/ear-trial.md`): the steadiest across three models,
/// and in a session's small sets it is simply every member.
pub const ALIKE_AGGREGATE: Aggregate = Aggregate::Top(10);
/// Whether prints are compared "about the centre" (the mean of every print
/// in memory taken out first). The trial found no gain in it for the diary's
/// long memory and a small loss for a session, and the centre moves as
/// prints arrive: so no. The selection ranks candidates against each other,
/// which already takes out what all music shares.
pub const ALIKE_CENTRED: bool = false;
/// A member of a set counts at most this much, however strong its evidence.
const MAX_WEIGHT: f32 = 3.0;

/// The prints' own file in the app's data folder.
pub const FILE: &str = "prints.sqlite3";
/// Where model files are looked for, inside the app's data folder.
const MODELS: &str = "ear";
/// A model file named outright (for trying another model without moving files).
const MODEL_ENV: &str = "CLOUDIFY_EAR_MODEL";
/// What the window hears while the model downloads: an [`EarDownload`].
pub const DOWNLOAD_EVENT: &str = "ear-download";
/// Progress goes to the window at most this often (ten times a second).
const PROGRESS_EVERY: Duration = Duration::from_millis(100);
const NOT_BUILT: &str = "this build cannot hear";

/// Where the model's download stands. Twin: `EarDownload` in `src/api/sound.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "state", rename_all = "camelCase")]
pub enum EarDownload {
    /// Not downloading (never asked, done, or stopped).
    Idle,
    Downloading {
        received: u64,
        total: u64,
    },
    /// The last download did not work; why, in plain words.
    Failed {
        reason: String,
    },
}

/// What the hearing is doing, for the frontend. Twin: `EarStatus` in `src/api/sound.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EarStatus {
    /// This build can hear (`cfg(hearing)`: a desktop target ONNX Runtime has a library for).
    pub built: bool,
    /// A model file is there and has not failed to open.
    pub ready: bool,
    /// The model's id, when there is a model file.
    pub model: Option<String>,
    /// Prints made by this model.
    pub prints: u64,
    /// Tracks queued or being heard.
    pub waiting: u64,
    /// Why it is not ready, in plain words.
    pub problem: Option<String>,
    /// The model file is there (it may still turn out damaged: see `problem`).
    pub present: bool,
    pub download: EarDownload,
    /// The model the button downloads: its size, its licence, the host it comes from.
    pub bytes: u64,
    pub licence: &'static str,
    pub source: String,
}

/// A track of a set, and how much it counts. Twin: `Weighed` in `src/api/sound.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Weighed {
    pub track_id: u64,
    pub weight: f32,
}

/// One candidate with a print, held against both sets. Twin: `AlikeTrack`.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AlikeTrack {
    pub track_id: u64,
    /// Likeness to the kept set (−1…1); `None` when no kept member is usable.
    pub kept: Option<f32>,
    /// Likeness to the left set; `None` likewise.
    pub left: Option<f32>,
    /// The kept member it is nearest to…
    pub like: Option<u64>,
    /// …and that cosine (about the centre when [`ALIKE_CENTRED`]).
    pub likeness: Option<f32>,
}

/// The answer of `sound_alike`. Twin: `SoundAlike`.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Alike {
    /// Members of the kept set that have a print.
    pub kept: u64,
    /// Members of the left set that have a print.
    pub left: u64,
    /// One entry per candidate that has a print.
    pub tracks: Vec<AlikeTrack>,
}

/// A track in a twin group (uploads of one recording). Twin: `SoundTwin`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Twin {
    pub track_id: u64,
    /// The group: the smallest track id in it.
    pub twin: u64,
}

/// The audio a print is made from.
pub enum Audio {
    /// The ~30-second sample the measurement fetched, and its extension.
    Sample { bytes: Vec<u8>, extension: String },
    /// A saved (or own) file; only 30 seconds of it are decoded.
    File(PathBuf),
}

/// One track's print as kept in memory.
#[derive(Debug, Clone)]
struct Heard {
    print: Print,
    /// The whole track's length, seconds, when known.
    seconds: Option<f64>,
    twin: Option<u64>,
}

/// The prints written by the current model, by track id, and their centre.
#[derive(Debug, Default)]
struct Memory {
    prints: HashMap<u64, Heard>,
    centre: Option<Centre>,
}

impl Memory {
    fn from_stored(stored: Vec<stash::StoredPrint>) -> Self {
        let mut memory = Self::default();
        for row in stored {
            match Print::from_bytes(&row.vector) {
                Ok(print) => {
                    memory.prints.insert(
                        row.track_id,
                        Heard {
                            print,
                            seconds: row.seconds,
                            twin: row.twin,
                        },
                    );
                }
                Err(error) => eprintln!("cloudify: a print of {} is broken: {error}", row.track_id),
            }
        }
        memory.recentre();
        memory
    }

    fn recentre(&mut self) {
        self.centre = ear::centre(self.prints.values().map(|heard| &heard.print));
    }

    /// The twin group a new print joins, and every track to write it on
    /// (the new one first). Its matches are every print it [`ear::twins`];
    /// the group is the smallest id among the new track, its matches and
    /// their groups, and the whole of those groups moves into it, so two
    /// groups one upload links become one. `None` when it matches nothing.
    fn twin_group(
        &self,
        track_id: u64,
        print: &Print,
        seconds: Option<f64>,
    ) -> Option<(u64, Vec<u64>)> {
        let matches: Vec<(u64, Option<u64>)> = self
            .prints
            .iter()
            .filter(|&(&other, heard)| {
                other != track_id && ear::twins(print, &heard.print, seconds, heard.seconds)
            })
            .map(|(&other, heard)| (other, heard.twin))
            .collect();
        if matches.is_empty() {
            return None;
        }
        let groups: HashSet<u64> = matches.iter().filter_map(|&(_, twin)| twin).collect();
        let group = matches
            .iter()
            .map(|&(other, _)| other)
            .chain(groups.iter().copied())
            .chain([track_id])
            .min()
            .unwrap_or(track_id);
        let mut members: Vec<u64> = vec![track_id];
        let mut rest: Vec<u64> = self
            .prints
            .iter()
            .filter(|&(&other, heard)| {
                other != track_id
                    && (matches.iter().any(|&(m, _)| m == other)
                        || heard.twin.is_some_and(|twin| groups.contains(&twin)))
            })
            .map(|(&other, _)| other)
            .collect();
        rest.sort_unstable();
        members.extend(rest);
        Some((group, members))
    }

    /// Keeps a new print and its twin group in memory.
    fn keep(&mut self, track_id: u64, heard: Heard, group: Option<&(u64, Vec<u64>)>) {
        self.join(track_id, heard, group);
        self.recentre();
    }

    /// [`Self::keep`] without working out the centre again (that walks
    /// every print), for adding many at once.
    fn join(&mut self, track_id: u64, heard: Heard, group: Option<&(u64, Vec<u64>)>) {
        if let Some((twin, members)) = group {
            for member in members {
                if let Some(other) = self.prints.get_mut(member) {
                    other.twin = Some(*twin);
                }
            }
        }
        self.prints.insert(track_id, heard);
    }

    fn alike(&self, candidates: &[u64], kept: &[Weighed], left: &[Weighed]) -> Alike {
        let centre = if ALIKE_CENTRED {
            self.centre.as_ref()
        } else {
            None
        };
        // Centred copies are made once per question, for just the tracks asked about.
        let view = |track_id: u64| -> Option<Print> {
            let print = &self.prints.get(&track_id)?.print;
            match centre {
                Some(centre) => print.about(centre),
                None => Some(print.clone()),
            }
        };
        let members = |set: &[Weighed]| -> Vec<(u64, Print, f32)> {
            let mut seen = HashSet::new();
            set.iter()
                .filter(|weighed| weighed.weight > 0.0 && weighed.weight.is_finite())
                .filter(|weighed| seen.insert(weighed.track_id))
                .filter_map(|weighed| {
                    Some((
                        weighed.track_id,
                        view(weighed.track_id)?,
                        weighed.weight.min(MAX_WEIGHT),
                    ))
                })
                .collect()
        };
        let (kept, left) = (members(kept), members(left));
        let (kept_set, left_set) = (as_set(&kept), as_set(&left));
        let mut asked = HashSet::new();
        let tracks = candidates
            .iter()
            .filter(|&&track_id| asked.insert(track_id))
            .filter_map(|&track_id| {
                let print = view(track_id)?;
                let to_kept = ear::likeness(track_id, &print, &kept_set, ALIKE_AGGREGATE);
                let to_left = ear::likeness(track_id, &print, &left_set, ALIKE_AGGREGATE);
                Some(AlikeTrack {
                    track_id,
                    kept: to_kept.map(|found| found.score),
                    left: to_left.map(|found| found.score),
                    like: to_kept.map(|found| found.nearest),
                    likeness: to_kept.map(|found| found.nearest_cosine),
                })
            })
            .collect();
        Alike {
            kept: kept.len() as u64,
            left: left.len() as u64,
            tracks,
        }
    }

    fn twins(&self, track_ids: &[u64]) -> Vec<Twin> {
        let mut asked = HashSet::new();
        track_ids
            .iter()
            .filter(|&&track_id| asked.insert(track_id))
            .filter_map(|&track_id| {
                Some(Twin {
                    track_id,
                    twin: self.prints.get(&track_id)?.twin?,
                })
            })
            .collect()
    }
}

/// Works out the twin groups of every print by `by` in the file from
/// scratch and writes them: the prints are replayed in track-id order
/// through the same rule a new print meets ([`Memory::twin_group`]), and a
/// group that no longer holds is cleared. Prints by other models are left
/// alone. Returns how many tracks are in a group.
///
/// For a file whose groups were never worked out, or were by another
/// threshold: the trial calls it; the app does not need it yet.
#[cfg_attr(not(test), allow(dead_code))]
pub(crate) fn regroup(prints: &mut Prints, by: &str) -> Result<u64, String> {
    let stored = prints.all_by(by).map_err(|error| error.to_string())?;
    let mut memory = Memory::default();
    for row in &stored {
        let print = match Print::from_bytes(&row.vector) {
            Ok(print) => print,
            Err(error) => {
                eprintln!("cloudify: a print of {} is broken: {error}", row.track_id);
                continue;
            }
        };
        let group = memory.twin_group(row.track_id, &print, row.seconds);
        let heard = Heard {
            print,
            seconds: row.seconds,
            twin: group.as_ref().map(|(twin, _)| *twin),
        };
        memory.join(row.track_id, heard, group.as_ref());
    }
    // Only rows whose group changed are written, gathered by their new group.
    let mut changes: HashMap<Option<u64>, Vec<u64>> = HashMap::new();
    for row in &stored {
        let twin = memory
            .prints
            .get(&row.track_id)
            .and_then(|heard| heard.twin);
        if twin != row.twin {
            changes.entry(twin).or_default().push(row.track_id);
        }
    }
    for (twin, track_ids) in changes {
        prints
            .set_twin(&track_ids, twin)
            .map_err(|error| error.to_string())?;
    }
    Ok(memory
        .prints
        .values()
        .filter(|heard| heard.twin.is_some())
        .count() as u64)
}

/// Owned members as the set `ear::likeness` reads.
fn as_set(owned: &[(u64, Print, f32)]) -> Vec<Member<'_>> {
    owned
        .iter()
        .map(|(track_id, print, weight)| Member {
            track_id: *track_id,
            print,
            weight: *weight,
        })
        .collect()
}

/// The hearing: where the model is, the prints, and the queue.
#[derive(Clone)]
pub struct EarsState(Arc<Inner>);

/// What was found in the data folder: looked at once at the start, and again
/// when a model arrives or is removed.
#[derive(Debug, Default)]
struct Setup {
    /// The model file and its id; `None` when there is none.
    model: Option<(PathBuf, String)>,
    /// What every print by this model is marked with (`ear::heard_by`).
    by: String,
    /// Why hearing cannot start at all (no model, the prints file would not open).
    problem: Option<String>,
}

/// The model's download, and its stop button while it runs.
struct Fetching {
    state: EarDownload,
    cancel: Option<Arc<Cancel>>,
}

struct Inner {
    built: bool,
    /// The app's data folder.
    data: Option<PathBuf>,
    setup: Mutex<Setup>,
    /// Why the model would not open, once it was tried: not tried again
    /// until a model arrives or is removed.
    failed: Mutex<Option<String>>,
    prints: Mutex<Option<Prints>>,
    memory: RwLock<Memory>,
    /// Tracks queued or being heard, so none is queued twice.
    waiting: Mutex<HashSet<u64>>,
    /// Tracks that could not be heard this run (no sound, a broken file):
    /// not fetched again until the next run.
    given_up: Mutex<HashSet<u64>>,
    /// Raised by `forget`, so a print being made from before does not come back.
    generation: AtomicU64,
    /// One track heard at a time, apart from the measurement's own turn.
    turn: tokio::sync::Mutex<()>,
    fetching: Mutex<Fetching>,
    // Lock order, where more than one is held: `ear`, `setup`, `prints`,
    // `memory`, then the rest.
    #[cfg(hearing)]
    ear: Mutex<Option<ear::Ear>>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Finds the model in `data` and reads its prints, opening the prints file
/// unless one is at hand already. With no model, the file at hand is kept (so
/// "forget" still reaches it) and nothing is read.
fn find(data: &Path, at_hand: Option<Prints>) -> (Setup, Option<Prints>, Memory) {
    let Some(path) = model_file(data) else {
        let problem = match std::env::var_os(MODEL_ENV) {
            Some(named) => format!("no model file at {}", Path::new(&named).display()),
            None => format!("no model file in {}", data.join(MODELS).display()),
        };
        let setup = Setup {
            problem: Some(problem),
            ..Setup::default()
        };
        return (setup, at_hand, Memory::default());
    };
    let (id, _) = ear::identify(&path);
    let by = ear::heard_by(&id);
    let opened = match at_hand {
        Some(prints) => Ok(prints),
        None => Prints::open(&data.join(FILE)),
    }
    .and_then(|prints| {
        let stored = prints.all_by(&by)?;
        Ok((prints, Memory::from_stored(stored)))
    })
    .map_err(|error| {
        eprintln!("cloudify: the prints did not open: {error}");
        format!("the prints file did not open: {error}")
    });
    let (prints, memory, problem) = match opened {
        Ok((prints, memory)) => (Some(prints), memory, None),
        Err(problem) => (None, Memory::default(), Some(problem)),
    };
    let setup = Setup {
        model: Some((path, id)),
        by,
        problem,
    };
    (setup, prints, memory)
}

impl EarsState {
    /// Finds the model and opens the prints, in the app's data folder.
    pub fn open(data: Option<&Path>) -> Self {
        if !cfg!(hearing) {
            let setup = Setup {
                problem: Some(NOT_BUILT.into()),
                ..Setup::default()
            };
            return Self::new(false, None, setup, None, Memory::default());
        }
        let Some(data) = data else {
            let setup = Setup {
                problem: Some("no folder for the app's data".into()),
                ..Setup::default()
            };
            return Self::new(true, None, setup, None, Memory::default());
        };
        let (setup, prints, memory) = find(data, None);
        Self::new(true, Some(data.to_owned()), setup, prints, memory)
    }

    fn new(
        built: bool,
        data: Option<PathBuf>,
        setup: Setup,
        prints: Option<Prints>,
        memory: Memory,
    ) -> Self {
        Self(Arc::new(Inner {
            built,
            data,
            setup: Mutex::new(setup),
            failed: Mutex::new(None),
            prints: Mutex::new(prints),
            memory: RwLock::new(memory),
            waiting: Mutex::new(HashSet::new()),
            given_up: Mutex::new(HashSet::new()),
            generation: AtomicU64::new(0),
            turn: tokio::sync::Mutex::new(()),
            fetching: Mutex::new(Fetching {
                state: EarDownload::Idle,
                cancel: None,
            }),
            #[cfg(hearing)]
            ear: Mutex::new(None),
        }))
    }

    /// Looks for the model again (it arrived, or was removed): the opened
    /// network is dropped, a failure is forgotten, and the prints of the
    /// model found now are read. A print being made from before is not kept.
    /// Blocks while a track is being heard.
    fn refresh(&self) {
        if !self.0.built {
            return;
        }
        let Some(data) = &self.0.data else { return };
        #[cfg(hearing)]
        let mut ear = lock(&self.0.ear);
        let mut setup = lock(&self.0.setup);
        let mut prints = lock(&self.0.prints);
        let mut memory = self
            .0
            .memory
            .write()
            .unwrap_or_else(PoisonError::into_inner);
        self.0.generation.fetch_add(1, Ordering::SeqCst);
        let (found, file, heard) = find(data, prints.take());
        *setup = found;
        *prints = file;
        *memory = heard;
        *lock(&self.0.failed) = None;
        lock(&self.0.given_up).clear();
        #[cfg(hearing)]
        {
            *ear = None;
        }
    }

    fn memory(&self) -> std::sync::RwLockReadGuard<'_, Memory> {
        self.0.memory.read().unwrap_or_else(PoisonError::into_inner)
    }

    /// Hearing can make prints now: built, a model and its prints file, and
    /// the model has not failed to open.
    pub fn ready(&self) -> bool {
        self.0.built && lock(&self.0.setup).problem.is_none() && lock(&self.0.failed).is_none()
    }

    pub fn status(&self) -> EarStatus {
        let failed = lock(&self.0.failed).clone();
        let (model, problem) = {
            let setup = lock(&self.0.setup);
            (
                setup.model.as_ref().map(|(_, id)| id.clone()),
                setup.problem.clone(),
            )
        };
        let known = &ear::KNOWN_MODELS[0];
        EarStatus {
            built: self.0.built,
            ready: self.ready(),
            present: model.is_some(),
            model,
            prints: self.memory().prints.len() as u64,
            waiting: lock(&self.0.waiting).len() as u64,
            problem: problem.or(failed),
            download: lock(&self.0.fetching).state.clone(),
            bytes: known.bytes,
            licence: known.licence,
            source: ear_fetch::host(known),
        }
    }

    /// Starts downloading the known model in the background and returns at
    /// once; `emit` hears where it stands (at most ten times a second, and
    /// at the end). Nothing new starts while one runs. A model already in
    /// place and whole is not fetched again, only taken up.
    pub fn download<E>(&self, source: Source, emit: E) -> Result<(), String>
    where
        E: Fn(&EarDownload) + Send + Sync + 'static,
    {
        if !self.0.built {
            return Err(NOT_BUILT.into());
        }
        let Some(data) = self.0.data.clone() else {
            return Err("no folder for the app's data".into());
        };
        let cancel = {
            let mut fetching = lock(&self.0.fetching);
            if matches!(fetching.state, EarDownload::Downloading { .. }) {
                return Ok(());
            }
            let cancel = Arc::new(Cancel::default());
            fetching.state = EarDownload::Downloading {
                received: 0,
                total: source.bytes,
            };
            fetching.cancel = Some(cancel.clone());
            emit(&fetching.state);
            cancel
        };
        let state = self.clone();
        tauri::async_runtime::spawn(async move {
            let folder = data.join(MODELS);
            let end = match state.fetch(&source, &folder, &cancel, &emit).await {
                Ok(()) | Err(Fetched::Cancelled) => EarDownload::Idle,
                Err(Fetched::Failed(reason)) => {
                    eprintln!("cloudify: the model did not download: {reason}");
                    EarDownload::Failed { reason }
                }
            };
            let mut fetching = lock(&state.0.fetching);
            fetching.state = end;
            fetching.cancel = None;
            emit(&fetching.state);
        });
        Ok(())
    }

    /// The download itself, then hearing taken up with the new file.
    async fn fetch<E>(
        &self,
        source: &Source,
        folder: &Path,
        cancel: &Cancel,
        emit: &E,
    ) -> Result<(), Fetched>
    where
        E: Fn(&EarDownload) + Send + Sync + 'static,
    {
        let blocking = |error: tauri::Error| Fetched::Failed(error.to_string());
        let target = folder.join(&source.file);
        let (bytes, sha256) = (source.bytes, source.sha256.clone());
        let whole =
            tauri::async_runtime::spawn_blocking(move || check_file(&target, bytes, &sha256))
                .await
                .map_err(blocking)?
                .is_ok();
        if !whole {
            let http = ear_fetch::client().map_err(Fetched::Failed)?;
            let mut throttle = Throttle::new(PROGRESS_EVERY);
            ear_fetch::fetch(&http, source, folder, cancel, |received| {
                let mut fetching = lock(&self.0.fetching);
                fetching.state = EarDownload::Downloading {
                    received,
                    total: source.bytes,
                };
                if throttle.due(Instant::now()) {
                    emit(&fetching.state);
                }
            })
            .await?;
        }
        if cancel.is_cancelled() {
            return Err(Fetched::Cancelled);
        }
        // Before the window hears "done", so its next question finds the model.
        let state = self.clone();
        tauri::async_runtime::spawn_blocking(move || state.refresh())
            .await
            .map_err(blocking)
    }

    /// Stops the download, if one runs; it ends as `Idle`.
    pub fn cancel_download(&self) {
        if let Some(cancel) = &lock(&self.0.fetching).cancel {
            cancel.cancel();
        }
    }

    /// Deletes the downloaded model (and any part of one) and stops hearing
    /// at once. The prints stay: the same model brought back finds them.
    /// Blocks while a track is being heard.
    pub fn remove(&self) -> Result<(), String> {
        self.cancel_download();
        let Some(data) = &self.0.data else {
            return Ok(());
        };
        // Closed before its file goes: Windows does not delete an open file.
        #[cfg(hearing)]
        {
            *lock(&self.0.ear) = None;
        }
        let folder = data.join(MODELS);
        for model in ear::KNOWN_MODELS {
            for name in [model.file.to_owned(), format!("{}.part", model.file)] {
                match std::fs::remove_file(folder.join(name)) {
                    Ok(()) => {}
                    Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
                    Err(error) => {
                        return Err(format!("the model file could not be deleted: {error}"));
                    }
                }
            }
        }
        self.refresh();
        Ok(())
    }

    /// Hearing is ready and this track has no print by the current model
    /// (and did not fail to be heard this run).
    pub fn wants(&self, track_id: u64) -> bool {
        self.ready()
            && !self.memory().prints.contains_key(&track_id)
            && !lock(&self.0.given_up).contains(&track_id)
    }

    /// Makes the track's print in the background from audio already at hand;
    /// returns at once. `seconds`: the whole track's length, when known.
    pub fn hear_later(&self, track_id: u64, audio: Audio, seconds: Option<f64>) {
        self.fetch_and_hear(track_id, async move { Some((audio, seconds)) });
    }

    /// The same, with the audio still to be fetched (only for the print).
    /// Nothing is fetched unless the track is wanted and not already queued.
    pub fn fetch_and_hear<F>(&self, track_id: u64, fetch: F)
    where
        F: Future<Output = Option<(Audio, Option<f64>)>> + Send + 'static,
    {
        if !self.wants(track_id) || !lock(&self.0.waiting).insert(track_id) {
            return;
        }
        let state = self.clone();
        tauri::async_runtime::spawn(async move {
            let generation = state.0.generation.load(Ordering::SeqCst);
            if let Some((audio, seconds)) = fetch.await {
                let _turn = state.0.turn.lock().await;
                let job = state.clone();
                let heard = tauri::async_runtime::spawn_blocking(move || {
                    job.hear_now(track_id, audio, seconds, generation)
                })
                .await;
                match heard {
                    Ok(Ok(())) => {}
                    Ok(Err(reason)) => {
                        eprintln!("cloudify: track {track_id} was not heard: {reason}");
                        lock(&state.0.given_up).insert(track_id);
                    }
                    Err(error) => {
                        eprintln!("cloudify: hearing track {track_id} stopped: {error}");
                        lock(&state.0.given_up).insert(track_id);
                    }
                }
            } else {
                lock(&state.0.given_up).insert(track_id);
            }
            lock(&state.0.waiting).remove(&track_id);
        });
    }

    /// Decodes, hears and keeps one track's print. Blocks for a while.
    fn hear_now(
        &self,
        track_id: u64,
        audio: Audio,
        seconds: Option<f64>,
        generation: u64,
    ) -> Result<(), String> {
        if lock(&self.0.failed).is_some() {
            return Ok(());
        }
        let (mono, whole) = match audio {
            Audio::Sample { bytes, extension } => (sound::mono_file(bytes, &extension), false),
            Audio::File(path) => (sound::mono_excerpt_path(&path), true),
        };
        let mono = mono.map_err(|error| error.to_string())?;
        // A sample's own length is not the track's; a whole file's is.
        let seconds = seconds.or(if whole { mono.seconds } else { None });
        let Some(print) = self.print_of(&mono.samples, mono.rate)? else {
            return Err("there is nothing to hear".into());
        };
        self.keep(track_id, print, seconds, whole, generation)
    }

    /// The network's print of these samples, opening the model the first
    /// time (once: a failure is kept and reported, not tried again).
    #[cfg(hearing)]
    fn print_of(&self, samples: &[f32], rate: u32) -> Result<Option<Print>, String> {
        let mut ear = lock(&self.0.ear);
        if ear.is_none() {
            let model = lock(&self.0.setup).model.clone();
            let Some((path, _)) = &model else {
                return Ok(None);
            };
            // A model the table knows is checked before it is opened (once:
            // a mismatch is kept in `failed`); one named outright that the
            // table does not know is opened as it is.
            if let (_, Some(known)) = ear::identify(path)
                && let Err(reason) = check_file(path, known.bytes, known.sha256)
            {
                eprintln!("cloudify: {reason}");
                *lock(&self.0.failed) = Some(reason.clone());
                return Err(reason);
            }
            match ear::Ear::open(path) {
                Ok(opened) => *ear = Some(opened),
                Err(error) => {
                    let reason = format!("the model did not open: {error}");
                    *lock(&self.0.failed) = Some(reason.clone());
                    return Err(reason);
                }
            }
        }
        match ear.as_mut() {
            Some(ear) => ear.hear(samples, rate).map_err(|error| error.to_string()),
            None => Ok(None),
        }
    }

    #[cfg(not(hearing))]
    fn print_of(&self, _: &[f32], _: u32) -> Result<Option<Print>, String> {
        Ok(None)
    }

    /// Saves a new print with its twins, in the file and in memory.
    fn keep(
        &self,
        track_id: u64,
        print: Print,
        seconds: Option<f64>,
        whole: bool,
        generation: u64,
    ) -> Result<(), String> {
        // Read before the prints are locked (the lock order: `setup` first).
        let by = lock(&self.0.setup).by.clone();
        let mut prints = lock(&self.0.prints);
        let Some(file) = prints.as_mut() else {
            return Ok(());
        };
        let mut memory = self
            .0
            .memory
            .write()
            .unwrap_or_else(PoisonError::into_inner);
        // Everything was forgotten while this was being heard.
        if self.0.generation.load(Ordering::SeqCst) != generation {
            return Ok(());
        }
        let group = memory.twin_group(track_id, &print, seconds);
        if let Some((twin, members)) = &group {
            file.set_twin(&members[1..], Some(*twin))
                .map_err(|error| error.to_string())?;
        }
        file.save(&stash::StoredPrint {
            track_id,
            by,
            vector: print.to_bytes(),
            seconds,
            whole,
            twin: group.as_ref().map(|(twin, _)| *twin),
            heard_at: crate::downloads::now_ms(),
        })
        .map_err(|error| error.to_string())?;
        memory.keep(
            track_id,
            Heard {
                print,
                seconds,
                twin: group.as_ref().map(|(twin, _)| *twin),
            },
            group.as_ref(),
        );
        Ok(())
    }

    /// How alike each candidate with a print is to the kept and the left sets.
    pub fn alike(&self, candidates: &[u64], kept: &[Weighed], left: &[Weighed]) -> Alike {
        if !self.0.built {
            return Alike::default();
        }
        self.memory().alike(candidates, kept, left)
    }

    /// Which of these tracks are in a twin group.
    pub fn twins(&self, track_ids: &[u64]) -> Vec<Twin> {
        if !self.0.built {
            return Vec::new();
        }
        self.memory().twins(track_ids)
    }

    /// Forgets every print, in the file and in memory; returns how many were in the file.
    pub fn forget(&self) -> Result<u64, String> {
        self.0.generation.fetch_add(1, Ordering::SeqCst);
        let mut prints = lock(&self.0.prints);
        let forgotten = match prints.as_mut() {
            Some(file) => file.forget_all().map_err(|error| error.to_string())?,
            None => 0,
        };
        *self
            .0
            .memory
            .write()
            .unwrap_or_else(PoisonError::into_inner) = Memory::default();
        lock(&self.0.given_up).clear();
        Ok(forgotten)
    }
}

/// The model to hear with: the file `CLOUDIFY_EAR_MODEL` names, else the
/// first known model found in `<data>/ear/`.
fn model_file(data: &Path) -> Option<PathBuf> {
    if let Some(named) = std::env::var_os(MODEL_ENV) {
        let path = PathBuf::from(named);
        return path.is_file().then_some(path);
    }
    ear::KNOWN_MODELS
        .iter()
        .map(|model| data.join(MODELS).join(model.file))
        .find(|path| path.is_file())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A print pointing along `axis`, leaning a little along `lean`.
    fn print(axis: usize, lean: usize, by: f32) -> Print {
        let mut values = vec![0.0; ear::DIMENSIONS];
        values[axis] = 1.0;
        values[lean] += by;
        Print::from_raw(&values).unwrap()
    }

    fn heard(print: Print, seconds: Option<f64>, twin: Option<u64>) -> Heard {
        Heard {
            print,
            seconds,
            twin,
        }
    }

    fn memory(prints: Vec<(u64, Heard)>) -> Memory {
        let mut memory = Memory {
            prints: prints.into_iter().collect(),
            centre: None,
        };
        memory.recentre();
        memory
    }

    /// A state that is built and ready, with these prints in memory (no file).
    fn ready(prints: Vec<(u64, Heard)>) -> EarsState {
        let setup = Setup {
            model: Some((PathBuf::from("/x/ear/model.onnx"), "model".into())),
            by: "model/1".into(),
            problem: None,
        };
        let state = EarsState::new(
            true,
            None,
            setup,
            Some(Prints::in_memory().unwrap()),
            memory(prints),
        );
        assert!(state.ready());
        state
    }

    fn weighed(track_id: u64, weight: f32) -> Weighed {
        Weighed { track_id, weight }
    }

    #[test]
    fn a_new_upload_joins_its_twin() {
        let memory = memory(vec![
            (20, heard(print(0, 1, 0.0), Some(200.0), None)),
            (30, heard(print(5, 6, 0.0), Some(200.0), None)),
        ]);
        let twin = print(0, 1, 0.05);
        assert_eq!(
            memory.twin_group(10, &twin, Some(201.0)),
            Some((10, vec![10, 20]))
        );
        assert_eq!(
            memory.twin_group(40, &twin, Some(201.0)),
            Some((20, vec![40, 20]))
        );
        // Alike, but far from the same length: another recording.
        assert_eq!(memory.twin_group(40, &twin, Some(260.0)), None);
        assert_eq!(memory.twin_group(40, &print(9, 1, 0.0), None), None);
    }

    #[test]
    fn an_upload_that_links_two_groups_merges_them() {
        // Two groups of the same recording that did not quite reach each other.
        let memory = memory(vec![
            (7, heard(print(0, 1, 0.15), None, Some(7))),
            (50, heard(print(0, 1, 0.16), None, Some(7))),
            (3, heard(print(0, 2, 0.15), None, Some(3))),
            (60, heard(print(0, 2, 0.16), None, Some(3))),
            (99, heard(print(8, 9, 0.0), None, None)),
        ]);
        assert!(memory.prints[&7].print.cosine(&memory.prints[&3].print) < ear::TWIN_COSINE);
        let both = print(0, 0, 0.0);
        let (group, members) = memory.twin_group(100, &both, None).unwrap();
        assert_eq!(group, 3);
        assert_eq!(members, [100, 3, 7, 50, 60]);
        let mut kept = memory;
        let state_group = (group, members);
        kept.keep(100, heard(both, None, Some(3)), Some(&state_group));
        let twins = kept.twins(&[60, 99, 100, 7, 7, 50, 404]);
        assert_eq!(
            twins,
            [
                Twin {
                    track_id: 60,
                    twin: 3
                },
                Twin {
                    track_id: 100,
                    twin: 3
                },
                Twin {
                    track_id: 7,
                    twin: 3
                },
                Twin {
                    track_id: 50,
                    twin: 3
                },
            ]
        );
    }

    fn stored(track_id: u64, by: &str, print: &Print, twin: Option<u64>) -> stash::StoredPrint {
        stash::StoredPrint {
            track_id,
            by: by.into(),
            vector: print.to_bytes(),
            seconds: Some(200.0),
            whole: false,
            twin,
            heard_at: 0,
        }
    }

    #[test]
    fn regrouping_replays_the_whole_file() {
        let mut file = Prints::in_memory().unwrap();
        let rows = [
            // Two pairs, saved before any grouping (or with a wrong one)…
            stored(40, "model/1", &print(0, 1, 0.0), None),
            stored(12, "model/1", &print(0, 1, 0.05), None),
            stored(30, "model/1", &print(5, 6, 0.0), Some(30)),
            stored(31, "model/1", &print(5, 6, 0.04), None),
            // …a loner with a group that no longer holds…
            stored(20, "model/1", &print(9, 1, 0.0), Some(12)),
            // …and another model's prints, grouped or not, left as they are.
            stored(5, "other/1", &print(0, 1, 0.0), Some(5)),
            stored(6, "other/1", &print(0, 1, 0.0), None),
        ];
        for row in &rows {
            file.save(row).unwrap();
        }
        assert_eq!(regroup(&mut file, "model/1").unwrap(), 4);
        let twins = |file: &Prints, by: &str| -> Vec<(u64, Option<u64>)> {
            file.all_by(by)
                .unwrap()
                .iter()
                .map(|p| (p.track_id, p.twin))
                .collect()
        };
        assert_eq!(
            twins(&file, "model/1"),
            [
                (12, Some(12)),
                (20, None),
                (30, Some(30)),
                (31, Some(30)),
                (40, Some(12)),
            ]
        );
        assert_eq!(twins(&file, "other/1"), [(5, Some(5)), (6, None)]);
        // Once more changes nothing.
        assert_eq!(regroup(&mut file, "model/1").unwrap(), 4);
        assert_eq!(twins(&file, "model/1")[0], (12, Some(12)));
        assert_eq!(regroup(&mut file, "nobody/1").unwrap(), 0);
    }

    #[test]
    fn a_known_model_is_checked_before_it_opens() {
        let folder = ear_fetch::tests::folder("check");
        std::fs::create_dir_all(&folder).unwrap();
        let path = folder.join("model.onnx");
        std::fs::write(&path, b"abc").unwrap();
        let abc = ear_fetch::tests::ABC;
        assert_eq!(check_file(&path, 3, abc), Ok(()));
        assert_eq!(check_file(&path, 3, &abc.to_uppercase()), Ok(()));
        let short = check_file(&path, 4, abc).unwrap_err();
        assert!(short.starts_with("the model file is damaged or is not the one expected"));
        let other = check_file(&path, 3, &"0".repeat(64)).unwrap_err();
        assert!(other.starts_with("the model file is damaged or is not the one expected"));
        assert!(check_file(&folder.join("none.onnx"), 3, abc).is_err());
        std::fs::remove_dir_all(&folder).unwrap();
    }

    /// A built state over a data folder of its own, as `open` makes it on a
    /// target that hears (whatever this one is).
    fn built_over(folder: &Path) -> EarsState {
        let (setup, prints, memory) = find(folder, None);
        EarsState::new(true, Some(folder.to_owned()), setup, prints, memory)
    }

    /// Runs a download to its end; every state the window heard.
    fn download_all(state: &EarsState, source: Source) -> Vec<EarDownload> {
        let (tx, rx) = std::sync::mpsc::channel();
        state
            .download(source, move |now| {
                let _ = tx.send(now.clone());
            })
            .unwrap();
        let mut heard = Vec::new();
        while let Ok(now) = rx.recv_timeout(Duration::from_secs(20)) {
            let end = !matches!(now, EarDownload::Downloading { .. });
            heard.push(now);
            if end {
                break;
            }
        }
        heard
    }

    #[test]
    fn a_downloaded_model_is_taken_up_and_a_removed_one_dropped() {
        if std::env::var_os(MODEL_ENV).is_some() {
            return;
        }
        let folder = ear_fetch::tests::folder("state");
        let state = built_over(&folder);
        let before = state.status();
        assert!(!before.present && !before.ready);
        assert_eq!(before.download, EarDownload::Idle);
        assert_eq!(before.source, "huggingface.co");
        assert_eq!(before.bytes, ear::KNOWN_MODELS[0].bytes);
        let file = ear::KNOWN_MODELS[0].file;

        // A file that is not the one expected: a plain error, nothing left.
        let base = ear_fetch::tests::serve(200, b"abd");
        let mut source = ear_fetch::tests::source(base, 3, ear_fetch::tests::ABC);
        source.file = file.into();
        let heard = download_all(&state, source.clone());
        assert_eq!(
            heard[0],
            EarDownload::Downloading {
                received: 0,
                total: 3
            }
        );
        let Some(EarDownload::Failed { reason }) = heard.last() else {
            panic!("{heard:?}");
        };
        assert!(reason.contains("SHA-256"));
        assert_eq!(state.status().download, heard.last().unwrap().clone());
        assert!(!state.status().present);
        assert_eq!(std::fs::read_dir(folder.join(MODELS)).unwrap().count(), 0);

        // The right one: hearing is ready at once, its failure forgotten.
        *lock(&state.0.failed) = Some("the model did not open".into());
        source.url = ear_fetch::tests::serve(200, b"abc");
        let heard = download_all(&state, source.clone());
        assert_eq!(heard.last(), Some(&EarDownload::Idle));
        let after = state.status();
        assert!(after.present && after.ready, "{after:?}");
        assert_eq!(after.model.as_deref(), Some(ear::KNOWN_MODELS[0].id));
        assert!(folder.join(FILE).exists());
        state
            .keep(
                5,
                print(0, 1, 0.0),
                None,
                false,
                state.0.generation.load(Ordering::SeqCst),
            )
            .unwrap();
        assert_eq!(state.status().prints, 1);

        // Asked again with the file whole: nothing is fetched (no server).
        source.url = "http://127.0.0.1:9/nowhere".into();
        let heard = download_all(&state, source);
        assert_eq!(heard.last(), Some(&EarDownload::Idle));
        assert!(state.status().ready);

        // Removed: not ready, not present, the prints kept in the file.
        state.remove().unwrap();
        let removed = state.status();
        assert!(!removed.present && !removed.ready && removed.prints == 0);
        assert!(!folder.join(MODELS).join(file).exists());
        assert_eq!(state.forget().unwrap(), 1);
        // Windows will not delete a folder while the prints file in it is open.
        drop(state);
        std::fs::remove_dir_all(&folder).unwrap();
    }

    #[test]
    fn a_build_that_cannot_hear_downloads_nothing() {
        let state = EarsState::open(None);
        if !cfg!(hearing) {
            let source = Source::known(&ear::KNOWN_MODELS[0]);
            assert_eq!(state.download(source, |_| {}), Err(NOT_BUILT.into()));
        }
        assert!(state.remove().is_ok());
        assert!(!state.status().present);
    }

    #[test]
    fn keeping_writes_twins_to_the_file() {
        let state = ready(vec![]);
        state
            .keep(20, print(0, 1, 0.0), Some(200.0), false, 0)
            .unwrap();
        state
            .keep(9, print(0, 1, 0.05), Some(201.0), true, 0)
            .unwrap();
        state.keep(30, print(4, 1, 0.0), None, false, 0).unwrap();
        let stored = lock(&state.0.prints)
            .as_ref()
            .unwrap()
            .all_by("model/1")
            .unwrap();
        let twins: Vec<_> = stored
            .iter()
            .map(|p| (p.track_id, p.twin, p.whole))
            .collect();
        assert_eq!(
            twins,
            [(9, Some(9), true), (20, Some(9), false), (30, None, false)]
        );
        assert_eq!(state.status().prints, 3);
        // A print heard before everything was forgotten does not come back.
        assert_eq!(state.forget().unwrap(), 3);
        state.keep(40, print(4, 1, 0.0), None, false, 0).unwrap();
        assert_eq!(state.status().prints, 0);
    }

    #[test]
    fn wants_a_track_without_a_print() {
        let state = ready(vec![(1, heard(print(0, 1, 0.0), None, None))]);
        assert!(!state.wants(1));
        assert!(state.wants(2));
        lock(&state.0.given_up).insert(2);
        assert!(!state.wants(2));
        *lock(&state.0.failed) = Some("the model did not open".into());
        assert!(!state.wants(3));
        let status = state.status();
        assert!(!status.ready);
        assert_eq!(status.problem.as_deref(), Some("the model did not open"));
        assert_eq!(status.model.as_deref(), Some("model"));
    }

    #[test]
    fn answers_how_alike_from_memory() {
        // Plain prints keep the arithmetic readable; the centred path is the same rule.
        let state = ready(vec![
            (1, heard(print(0, 1, 0.0), None, None)),
            (2, heard(print(0, 1, 3f32.sqrt()), None, None)),
            (3, heard(print(2, 1, 0.0), None, None)),
            (4, heard(print(0, 1, 0.0), None, None)),
        ]);
        let answer = state.memory().alike(
            &[4, 4, 1, 77],
            &[
                weighed(1, 10.0),
                weighed(2, 1.0),
                weighed(55, 1.0),
                weighed(9, -1.0),
            ],
            &[weighed(3, 0.0)],
        );
        // 55 has no print and 9 weighs nothing: one… two members count.
        assert_eq!((answer.kept, answer.left), (2, 0));
        assert_eq!(answer.tracks.len(), 2, "{answer:?}");
        let four = &answer.tracks[0];
        assert_eq!(four.track_id, 4);
        assert_eq!(four.left, None);
        assert_eq!(four.like, Some(1));
        assert!(four.likeness.unwrap() > 0.99);
        // Track 1 is not like itself: only 2 is left in the kept set.
        let one = &answer.tracks[1];
        assert_eq!(one.like, Some(2));
        assert_eq!(one.kept, one.likeness);

        // The weight cap: 1 counts 3, not 10. Uncentred, 4 → 1 is 1.0 and 4 → 2 is 0.5.
        let plain = memory(vec![
            (1, heard(print(0, 1, 0.0), None, None)),
            (2, heard(print(0, 1, 3f32.sqrt()), None, None)),
            (4, heard(print(0, 1, 0.0), None, None)),
        ]);
        let set = [
            Member {
                track_id: 1,
                print: &plain.prints[&1].print,
                weight: MAX_WEIGHT,
            },
            Member {
                track_id: 2,
                print: &plain.prints[&2].print,
                weight: 1.0,
            },
        ];
        let expected = ear::likeness(4, &plain.prints[&4].print, &set, Aggregate::Top(5))
            .unwrap()
            .score;
        assert!((expected - 3.5 / 4.0).abs() < 1e-6);
    }

    #[test]
    fn without_hearing_nothing_is_known() {
        let setup = Setup {
            problem: Some(NOT_BUILT.into()),
            ..Setup::default()
        };
        let state = EarsState::new(false, None, setup, None, Memory::default());
        let status = state.status();
        assert!(!status.built && !status.ready);
        assert_eq!(status.prints, 0);
        assert_eq!(status.problem.as_deref(), Some("this build cannot hear"));
        assert!(!state.wants(1));
        assert_eq!(state.alike(&[1], &[weighed(2, 1.0)], &[]), Alike::default());
        assert!(state.twins(&[1]).is_empty());
        assert_eq!(state.forget().unwrap(), 0);
        let json = serde_json::to_value(state.alike(&[], &[], &[])).unwrap();
        assert_eq!(
            json,
            serde_json::json!({ "kept": 0, "left": 0, "tracks": [] })
        );
    }

    #[test]
    fn a_build_without_hearing_creates_no_file() {
        let folder = std::env::temp_dir().join(format!("ears-test-{}", std::process::id()));
        let state = EarsState::open(Some(&folder));
        if !cfg!(hearing) {
            assert!(!state.status().built);
        }
        // No model in an empty folder either way, so no prints file.
        assert!(!state.ready());
        assert!(!folder.join(FILE).exists());
    }
}
