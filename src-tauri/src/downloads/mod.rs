//! Saving tracks to listen to without a network.
//!
//! Saved files live in the app's data folder (`downloads/<track id>.m4a` or
//! `.mp3`, the cover beside them as `<track id>.jpg`), listed in the stash
//! with the track as the app showed it, so the saved library reads offline.
//! The window plays them through the app's own `cloudify:` protocol
//! ([`protocol`]), never by their path.
//!
//! Downloads run two at a time, in the order asked. Each one keeps a work
//! folder (see [`work`]) so a pause, a lost network or a quit goes on from
//! its last whole piece. The window hears about every change through the
//! `downloads` event; [`Downloads::list`] is the whole picture at once.
//!
//! Never saved: Go+ tracks (for a subscriber the file would outlive the
//! plan, for anyone else it is the 30-second preview) and tracks offered
//! only encrypted.

mod job;
pub mod protocol;
mod work;

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU8, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use serde::Serialize;
use soundcloud::Track;
use stash::{Job, Stash};
use tauri::{AppHandle, Emitter};

use crate::error::{CommandError, CommandResult};

/// The folder inside the app's data folder.
pub const FOLDER: &str = "downloads";
/// The stash's file inside the app's data folder.
pub const STASH_FILE: &str = "stash.sqlite3";
/// What the window listens to.
pub const EVENT: &str = "downloads";
/// Downloads that run at once; the rest wait their turn.
const MAX_RUNNING: usize = 2;

const GO: u8 = 0;
const PAUSE: u8 = 1;
const CANCEL: u8 = 2;

/// A saved track. Mirrored by `SavedTrack` in `src/api/downloads.ts`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Saved {
    pub track: Track,
    /// `m4a` or `mp3`.
    pub format: String,
    pub bytes: u64,
    pub seconds: f64,
    /// Milliseconds since 1970, UTC.
    pub added_at: i64,
}

/// A download not finished yet. Mirrored by `DownloadJob`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JobView {
    pub track: Track,
    pub status: Status,
    /// 0…1.
    pub progress: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum Status {
    Queued,
    Running,
    Paused,
    Failed { reason: Reason },
}

/// Why a download stopped, in the shape of the app's other errors
/// (`kind`, `message`), plus the kinds only saving has: `go-plus`,
/// `encrypted`, `storage`.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Reason {
    pub kind: String,
    pub message: String,
}

impl Reason {
    fn new(kind: &str, message: impl Into<String>) -> Self {
        Self {
            kind: kind.to_owned(),
            message: message.into(),
        }
    }

    fn go_plus() -> Self {
        Self::new(
            "go-plus",
            "a Go+ track is never saved: for anyone without the plan it is a 30-second preview",
        )
    }

    /// Worth trying again by itself once the network is back.
    fn is_network(&self) -> bool {
        self.kind == "network"
    }
}

/// What changed. Mirrored by `DownloadEvent`.
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum Event {
    Job {
        job: JobView,
    },
    Saved {
        saved: Saved,
    },
    Gone {
        #[serde(rename = "trackId")]
        track_id: u64,
    },
}

/// Everything at once, for the window's first look.
#[derive(Debug, Clone, Serialize)]
pub struct Listing {
    pub saved: Vec<Saved>,
    pub jobs: Vec<JobView>,
}

/// What became of a request to save some tracks. Mirrored by `DownloadAsked`.
#[derive(Debug, Clone, Default, Serialize)]
pub struct Asked {
    /// Newly waiting (or waiting again after a pause or a failure).
    pub queued: u32,
    /// Saved or on the way already.
    pub already: u32,
    /// Never saved, with why.
    pub refused: Vec<Refused>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Refused {
    pub track_id: u64,
    pub reason: Reason,
}

/// How one run of a download ended.
enum Outcome {
    Saved(Box<Saved>),
    Paused(f64),
    Cancelled,
    Failed(Reason, f64),
}

/// The file behind a saved track, for the protocol.
#[derive(Debug, Clone)]
struct SavedFile {
    file: String,
    format: String,
    cover: Option<String>,
}

struct Entry {
    view: JobView,
    added_at: i64,
    /// Set while it runs: the switch that pauses or cancels it.
    stop: Option<Arc<AtomicU8>>,
}

#[derive(Default)]
struct Board {
    jobs: Vec<Entry>,
    saved: HashMap<u64, SavedFile>,
}

pub(crate) struct Inner {
    folder: PathBuf,
    stash: Mutex<Stash>,
    board: Mutex<Board>,
    app: AppHandle,
}

/// The downloads, or why there are none this run.
pub struct DownloadsState(Result<Arc<Inner>, String>);

impl DownloadsState {
    /// Opens the stash and the folder, puts back the queue a quit left and
    /// starts it.
    pub fn open(app: &AppHandle, data: &Path) -> Self {
        let folder = data.join(FOLDER);
        let opened = std::fs::create_dir_all(&folder)
            .map_err(|error| error.to_string())
            .and_then(|()| Stash::open(&data.join(STASH_FILE)).map_err(|e| e.to_string()));
        let stash = match opened {
            Ok(stash) => stash,
            Err(reason) => {
                eprintln!("cloudify: the downloads did not open: {reason}");
                return Self(Err(reason));
            }
        };
        let mut board = Board::default();
        match stash.downloads() {
            Ok(saved) => {
                for download in saved {
                    board.saved.insert(
                        download.track_id,
                        SavedFile {
                            cover: cover_file(&folder, download.track_id),
                            file: download.file,
                            format: download.format,
                        },
                    );
                }
            }
            Err(error) => eprintln!("cloudify: the saved tracks did not read: {error}"),
        }
        match stash.jobs() {
            Ok(jobs) => {
                for job in jobs {
                    let Ok(track) = serde_json::from_value::<Track>(job.track) else {
                        continue;
                    };
                    let progress = job
                        .progress
                        .as_deref()
                        .and_then(|text| serde_json::from_str::<f64>(text).ok())
                        .unwrap_or(0.0);
                    board.jobs.push(Entry {
                        view: JobView {
                            track,
                            status: if job.paused {
                                Status::Paused
                            } else {
                                Status::Queued
                            },
                            progress,
                        },
                        added_at: job.added_at,
                        stop: None,
                    });
                }
            }
            Err(error) => eprintln!("cloudify: the download queue did not read: {error}"),
        }
        let inner = Arc::new(Inner {
            folder,
            stash: Mutex::new(stash),
            board: Mutex::new(board),
            app: app.clone(),
        });
        inner.pump();
        Self(Ok(inner))
    }

    pub fn unavailable(reason: impl Into<String>) -> Self {
        Self(Err(reason.into()))
    }

    fn inner(&self) -> CommandResult<&Arc<Inner>> {
        self.0
            .as_ref()
            .map_err(|reason| CommandError::Storage(reason.clone()))
    }

    pub fn list(&self) -> CommandResult<Listing> {
        let inner = self.inner()?;
        let saved = inner
            .stash()
            .downloads()
            .map_err(storage)?
            .into_iter()
            .filter_map(|download| {
                Some(Saved {
                    track: serde_json::from_value(download.track).ok()?,
                    format: download.format,
                    bytes: download.bytes,
                    seconds: download.seconds,
                    added_at: download.added_at,
                })
            })
            .collect();
        let jobs = inner.board().jobs.iter().map(|e| e.view.clone()).collect();
        Ok(Listing { saved, jobs })
    }

    /// Puts tracks in the queue (a paused or failed one goes again).
    pub fn ask(&self, tracks: Vec<Track>) -> CommandResult<Asked> {
        let inner = self.inner()?;
        let mut asked = Asked::default();
        let mut changed = Vec::new();
        {
            let mut board = inner.board();
            for track in tracks {
                if board.saved.contains_key(&track.id) {
                    asked.already += 1;
                    continue;
                }
                if let Some(entry) = board.jobs.iter_mut().find(|e| e.view.track.id == track.id) {
                    if matches!(entry.view.status, Status::Paused | Status::Failed { .. }) {
                        entry.view.status = Status::Queued;
                        changed.push(entry.view.clone());
                        asked.queued += 1;
                    } else {
                        asked.already += 1;
                    }
                    continue;
                }
                if track.access.go_plus || track.access.preview {
                    asked.refused.push(Refused {
                        track_id: track.id,
                        reason: Reason::go_plus(),
                    });
                    continue;
                }
                if !track.access.playable {
                    asked.refused.push(Refused {
                        track_id: track.id,
                        reason: Reason::new(
                            "encrypted",
                            "SoundCloud offers this track only encrypted",
                        ),
                    });
                    continue;
                }
                let view = JobView {
                    track,
                    status: Status::Queued,
                    progress: 0.0,
                };
                board.jobs.push(Entry {
                    view: view.clone(),
                    added_at: now_ms(),
                    stop: None,
                });
                changed.push(view);
                asked.queued += 1;
            }
        }
        for view in changed {
            inner.remember_job(&view);
            inner.emit(Event::Job { job: view });
        }
        inner.pump();
        Ok(asked)
    }

    /// Pauses one download (a running one stops after its current piece).
    pub fn pause(&self, track_id: u64) -> CommandResult<()> {
        let inner = self.inner()?;
        let paused = {
            let mut board = inner.board();
            let Some(entry) = board.jobs.iter_mut().find(|e| e.view.track.id == track_id) else {
                return Ok(());
            };
            match (&entry.view.status, &entry.stop) {
                (Status::Running, Some(stop)) => {
                    stop.store(PAUSE, Ordering::SeqCst);
                    None
                }
                (Status::Queued, _) => {
                    entry.view.status = Status::Paused;
                    Some(entry.view.clone())
                }
                _ => None,
            }
        };
        if let Some(view) = paused {
            inner.remember_job(&view);
            inner.emit(Event::Job { job: view });
        }
        Ok(())
    }

    /// Lets paused or failed downloads go on; `only_network` takes only
    /// those the network stopped (it is back).
    pub fn resume(&self, track_ids: Option<Vec<u64>>, only_network: bool) -> CommandResult<u32> {
        let inner = self.inner()?;
        let mut changed = Vec::new();
        {
            let mut board = inner.board();
            for entry in &mut board.jobs {
                if track_ids
                    .as_ref()
                    .is_some_and(|ids| !ids.contains(&entry.view.track.id))
                {
                    continue;
                }
                let wanted = match &entry.view.status {
                    Status::Paused => !only_network,
                    Status::Failed { reason } => !only_network || reason.is_network(),
                    _ => false,
                };
                if wanted {
                    entry.view.status = Status::Queued;
                    changed.push(entry.view.clone());
                }
            }
        }
        let count = changed.len() as u32;
        for view in changed {
            inner.remember_job(&view);
            inner.emit(Event::Job { job: view });
        }
        inner.pump();
        Ok(count)
    }

    /// Pauses everything that has not finished.
    pub fn pause_all(&self) -> CommandResult<()> {
        let inner = self.inner()?;
        let ids: Vec<u64> = inner.board().jobs.iter().map(|e| e.view.track.id).collect();
        for id in ids {
            self.pause(id)?;
        }
        Ok(())
    }

    /// Stops a download and forgets what it had fetched.
    pub fn cancel(&self, track_id: u64) -> CommandResult<()> {
        let inner = self.inner()?;
        let gone = {
            let mut board = inner.board();
            let Some(at) = board.jobs.iter().position(|e| e.view.track.id == track_id) else {
                return Ok(());
            };
            if let (Status::Running, Some(stop)) =
                (&board.jobs[at].view.status, &board.jobs[at].stop)
            {
                // The run itself cleans up and says it is gone.
                stop.store(CANCEL, Ordering::SeqCst);
                false
            } else {
                board.jobs.remove(at);
                true
            }
        };
        if gone {
            inner.forget_job(track_id);
            inner.emit(Event::Gone { track_id });
        }
        Ok(())
    }

    /// Deletes saved copies (the tracks stay in the library, of course).
    pub fn delete(&self, track_ids: Vec<u64>) -> CommandResult<u32> {
        let inner = self.inner()?;
        let mut count = 0;
        for track_id in track_ids {
            let forgotten = inner.stash().forget_download(track_id).map_err(storage)?;
            let file = inner.board().saved.remove(&track_id);
            if let Some(download) = forgotten {
                let _ = std::fs::remove_file(inner.folder.join(&download.file));
                count += 1;
            }
            if let Some(cover) = file.and_then(|f| f.cover) {
                let _ = std::fs::remove_file(inner.folder.join(cover));
            }
            inner.emit(Event::Gone { track_id });
        }
        Ok(count)
    }

    /// How many tracks are saved and how much room they take.
    pub fn size(&self) -> CommandResult<(u64, u64)> {
        self.inner()?.stash().downloads_size().map_err(storage)
    }

    /// The saved file for the protocol: its path and its media type.
    fn file(&self, track_id: u64) -> Option<(PathBuf, &'static str)> {
        let inner = self.0.as_ref().ok()?;
        let file = inner.board().saved.get(&track_id).cloned()?;
        let mime = if file.format == "mp3" {
            "audio/mpeg"
        } else {
            "audio/mp4"
        };
        Some((inner.folder.join(file.file), mime))
    }

    /// The saved cover for the protocol.
    fn cover(&self, track_id: u64) -> Option<(PathBuf, &'static str)> {
        let inner = self.0.as_ref().ok()?;
        let cover = inner.board().saved.get(&track_id)?.cover.clone()?;
        let mime = if cover.ends_with(".png") {
            "image/png"
        } else {
            "image/jpeg"
        };
        Some((inner.folder.join(cover), mime))
    }
}

impl Inner {
    fn board(&self) -> MutexGuard<'_, Board> {
        self.board.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn stash(&self) -> MutexGuard<'_, Stash> {
        self.stash.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn emit(&self, event: Event) {
        if let Err(error) = self.app.emit(EVENT, &event) {
            eprintln!("cloudify: could not tell the window about a download: {error}");
        }
    }

    /// Keeps the job in the stash, so a quit leaves the queue as it was.
    fn remember_job(&self, view: &JobView) {
        let added_at = self
            .board()
            .jobs
            .iter()
            .find(|e| e.view.track.id == view.track.id)
            .map_or_else(now_ms, |e| e.added_at);
        let job = Job {
            track_id: view.track.id,
            track: serde_json::to_value(&view.track).unwrap_or_default(),
            added_at,
            // A failure the network caused goes again at the next start; others wait.
            paused: match &view.status {
                Status::Paused => true,
                Status::Failed { reason } => !reason.is_network(),
                _ => false,
            },
            progress: Some(view.progress.to_string()),
        };
        if let Err(error) = self.stash().save_job(&job) {
            eprintln!("cloudify: could not keep the download queue: {error}");
        }
    }

    fn forget_job(&self, track_id: u64) {
        if let Err(error) = self.stash().forget_job(track_id) {
            eprintln!("cloudify: could not update the download queue: {error}");
        }
        work::Work::at(self.work_folder(track_id)).remove();
    }

    fn work_folder(&self, track_id: u64) -> PathBuf {
        self.folder.join(".work").join(track_id.to_string())
    }

    /// Starts as many waiting downloads as there are free places.
    fn pump(self: &Arc<Self>) {
        let mut starts = Vec::new();
        {
            let mut board = self.board();
            let running = board
                .jobs
                .iter()
                .filter(|e| e.view.status == Status::Running)
                .count();
            let mut free = MAX_RUNNING.saturating_sub(running);
            for entry in &mut board.jobs {
                if free == 0 {
                    break;
                }
                if entry.view.status == Status::Queued {
                    let stop = Arc::new(AtomicU8::new(GO));
                    entry.stop = Some(stop.clone());
                    entry.view.status = Status::Running;
                    starts.push((entry.view.clone(), stop));
                    free -= 1;
                }
            }
        }
        for (view, stop) in starts {
            self.emit(Event::Job { job: view.clone() });
            let inner = self.clone();
            tauri::async_runtime::spawn(async move {
                let outcome = job::run(&inner, &view.track, &stop).await;
                inner.finish(view.track, outcome);
            });
        }
    }

    /// While a download runs: how far it got.
    fn report(&self, track_id: u64, progress: f64) {
        let view = {
            let mut board = self.board();
            let Some(entry) = board.jobs.iter_mut().find(|e| e.view.track.id == track_id) else {
                return;
            };
            entry.view.progress = progress;
            entry.view.clone()
        };
        self.emit(Event::Job { job: view });
    }

    fn finish(self: &Arc<Self>, track: Track, outcome: Outcome) {
        let track_id = track.id;
        match outcome {
            Outcome::Saved(saved) => {
                let saved = *saved;
                {
                    let mut board = self.board();
                    board.jobs.retain(|e| e.view.track.id != track_id);
                    board.saved.insert(
                        track_id,
                        SavedFile {
                            file: format!("{track_id}.{}", saved.format),
                            format: saved.format.clone(),
                            cover: cover_file(&self.folder, track_id),
                        },
                    );
                }
                self.emit(Event::Saved { saved });
            }
            Outcome::Cancelled => {
                self.board().jobs.retain(|e| e.view.track.id != track_id);
                self.forget_job(track_id);
                self.emit(Event::Gone { track_id });
            }
            Outcome::Paused(progress) | Outcome::Failed(_, progress) => {
                let status = match outcome {
                    Outcome::Failed(reason, _) => Status::Failed { reason },
                    _ => Status::Paused,
                };
                let view = {
                    let mut board = self.board();
                    let Some(entry) = board.jobs.iter_mut().find(|e| e.view.track.id == track_id)
                    else {
                        return;
                    };
                    entry.stop = None;
                    entry.view.status = status;
                    entry.view.progress = progress;
                    entry.view.clone()
                };
                self.remember_job(&view);
                self.emit(Event::Job { job: view });
            }
        }
        self.pump();
    }
}

/// The saved cover's file name, if there is one.
fn cover_file(folder: &Path, track_id: u64) -> Option<String> {
    ["jpg", "png"]
        .iter()
        .map(|extension| format!("{track_id}.{extension}"))
        .find(|name| folder.join(name).is_file())
}

fn storage(error: stash::Error) -> CommandError {
    CommandError::Storage(error.to_string())
}

pub(crate) fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as i64)
}
