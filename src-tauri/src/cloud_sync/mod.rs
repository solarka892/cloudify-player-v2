//! «Синхронизация»: the settings, the Later list, the own files and the
//! diary kept alike on several computers through a folder a cloud's own app
//! already syncs (see the `cloudsync` crate for the folder and the merging).
//!
//! The window drives it: it calls `sync_run` at start, a moment after a
//! change and every minute (that is how changes from the other computers are
//! noticed), handing in what only it knows — the settings it keeps in its
//! storage and the Later list — and gets back what to change. The own files
//! and the diary are Rust's own and are synced here directly.
//!
//! What this computer remembers about the syncing lives in `<data>/sync/`:
//! the folder, this computer's id and name (`config.json`), what was agreed
//! at the last sync (`known.json`), the own files' content names
//! (`files.json`) and how far the diaries were read (`diary.json`). Nothing
//! secret is ever written to the shared folder: the sign-in and the AI key
//! live only in the keychain and are never handed to this module.

mod diary_part;
mod files;

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};

use cloudsync::folder::write_atomic;
use cloudsync::merge::fingerprint;
use cloudsync::{Change, Collection, Device, Folder, Known, Place, reconcile};
use diary::Diary;
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::downloads::now_ms;
use crate::error::{CommandError, CommandResult};
use crate::local_files::LocalFilesState;

/// The folder inside the app's data folder where this computer's side of syncing is kept.
pub const FOLDER: &str = "sync";

/// This computer's side of syncing: where, and who it is.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Config {
    device_id: String,
    device_name: String,
    /// The cloud's synced folder (Cloudify's own is `Cloudify/` inside it); `None`: not connected.
    folder: Option<PathBuf>,
    /// Which cloud it is, when it was picked from the list (`icloud`, `google-drive`…).
    cloud: Option<String>,
    last_sync_at: Option<i64>,
}

/// What the window shows in «Синхронизация». Mirrored by `SyncStatus`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    /// The cloud's folder this computer syncs through; `None`: not connected.
    pub folder: Option<String>,
    pub cloud: Option<String>,
    /// The folder is there (a cloud signed out or a disk taken away leaves it missing).
    pub reachable: bool,
    pub device_id: String,
    pub device_name: String,
    pub last_sync_at: Option<i64>,
    /// The other computers that sync through the same folder.
    pub others: Vec<Device>,
}

/// The window's side of a sync. Mirrored by `SyncInput`.
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Input {
    /// The settings the window keeps, as stored (`cloudify.theme` → `"dark"`).
    #[serde(default)]
    pub settings: Option<BTreeMap<String, String>>,
    /// The Later list of the account signed in.
    #[serde(default)]
    pub later: Option<LaterInput>,
    /// Sync only the settings (before the window draws, at start).
    #[serde(default)]
    pub settings_only: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LaterInput {
    pub account: u64,
    /// `{ track, addedAt }` each.
    pub items: Vec<Value>,
}

/// A setting to change in the window's storage: `None` takes it away.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingChange {
    pub key: String,
    pub value: Option<String>,
}

/// Something that did not sync, by part. Mirrored by `SyncProblem`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Problem {
    /// `folder`, `settings`, `later`, `files` or `diary`.
    pub part: &'static str,
    pub message: String,
}

/// What came of a sync. Mirrored by `SyncResult`.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Outcome {
    /// Another sync was going on: nothing was done.
    pub busy: bool,
    pub settings: Vec<SettingChange>,
    /// The whole Later list, when another computer changed it; `None`: keep it.
    pub later: Option<Vec<Value>>,
    /// Own files added, changed or taken away here.
    pub files_changed: u32,
    /// Own files known but not here yet (their cloud is still bringing them).
    pub files_waiting: u32,
    /// Plays that came in from the other computers, or went because they went there.
    pub diary_changed: u32,
    pub problems: Vec<Problem>,
    pub status: Status,
}

/// How far a sync is, for the window («Мои файлы: 3 из 10»). Sent as `sync-progress`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    pub part: &'static str,
    pub done: usize,
    pub total: usize,
}

pub struct SyncState {
    /// `<data>/sync`; `None` when the app has no data folder.
    dir: Option<PathBuf>,
    config: Mutex<Config>,
    /// Held while a sync runs: one at a time.
    running: Mutex<()>,
}

/// What a sync of one collection hands back: what to change here.
struct Synced {
    changes: Vec<Change>,
    merged: Collection,
}

impl SyncState {
    /// Reads this computer's side, making its id and name the first time.
    pub fn open(data: Option<&Path>) -> Self {
        let dir = data.map(|data| data.join(FOLDER));
        let mut config: Config = dir
            .as_deref()
            .and_then(|dir| read_json(&dir.join("config.json")))
            .unwrap_or_default();
        let mut fresh = false;
        if config.device_id.is_empty() {
            config.device_id = new_device_id();
            fresh = true;
        }
        if config.device_name.is_empty() {
            config.device_name = computer_name();
            fresh = true;
        }
        if fresh && let Some(dir) = &dir {
            let _ = save_json(&dir.join("config.json"), &config);
        }
        Self {
            dir,
            config: Mutex::new(config),
            running: Mutex::new(()),
        }
    }

    fn config(&self) -> Config {
        self.config
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    fn save_config(&self, config: Config) -> CommandResult<()> {
        let dir = self.dir()?;
        save_json(&dir.join("config.json"), &config).map_err(storage)?;
        *self.config.lock().unwrap_or_else(PoisonError::into_inner) = config;
        Ok(())
    }

    fn dir(&self) -> CommandResult<&Path> {
        self.dir
            .as_deref()
            .ok_or_else(|| CommandError::Storage("no folder for the app's data".into()))
    }

    /// The shared folder, when connected.
    fn folder(&self) -> Option<Folder> {
        self.config().folder.map(|cloud| Folder::inside(&cloud))
    }

    pub fn status(&self) -> Status {
        let config = self.config();
        let folder = config.folder.as_deref().map(Folder::inside);
        let reachable = folder.as_ref().is_some_and(Folder::reachable);
        let others = folder
            .filter(|_| reachable)
            .map(|folder| {
                let mut devices: Vec<Device> = folder
                    .devices()
                    .into_iter()
                    .filter(|device| device.id != config.device_id)
                    .collect();
                devices.sort_by_key(|device| std::cmp::Reverse(device.synced_at));
                devices
            })
            .unwrap_or_default();
        Status {
            folder: config
                .folder
                .map(|folder| folder.to_string_lossy().into_owned()),
            cloud: config.cloud,
            reachable,
            device_id: config.device_id,
            device_name: config.device_name,
            last_sync_at: config.last_sync_at,
            others,
        }
    }

    /// The Cloudify folder inside the connected cloud, for «Показать».
    pub fn shared_root(&self) -> Option<PathBuf> {
        self.folder().map(|folder| folder.root().to_path_buf())
    }

    /// Starts syncing through a cloud's folder: makes `Cloudify/` in it and
    /// says hello there. What this computer remembered of an earlier folder is let go.
    pub fn connect(&self, cloud: &Path, kind: Option<String>) -> CommandResult<Status> {
        if !cloud.is_dir() {
            return Err(CommandError::App("the folder is not there".into()));
        }
        let folder = Folder::inside(cloud);
        folder.prepare().map_err(storage)?;
        let _running = self.running.lock().unwrap_or_else(PoisonError::into_inner);
        self.forget_memory();
        let mut config = self.config();
        folder
            .write_device(&Device {
                id: config.device_id.clone(),
                name: config.device_name.clone(),
                synced_at: now_ms(),
            })
            .map_err(storage)?;
        config.folder = Some(cloud.to_path_buf());
        config.cloud = kind;
        config.last_sync_at = None;
        self.save_config(config)?;
        Ok(self.status())
    }

    #[cfg_attr(not(target_os = "android"), allow(dead_code))]
    /// A problem for the window, without syncing (Google Drive refused, on a phone).
    pub fn failed(&self, part: &'static str, message: String) -> Outcome {
        let mut out = self.outcome(false, Vec::new());
        out.problems.push(Problem { part, message });
        out
    }

    /// Stops syncing. Everything on this computer stays as it is, and so does the shared folder.
    pub fn disconnect(&self) -> CommandResult<Status> {
        let _running = self.running.lock().unwrap_or_else(PoisonError::into_inner);
        self.forget_memory();
        let mut config = self.config();
        config.folder = None;
        config.cloud = None;
        config.last_sync_at = None;
        self.save_config(config)?;
        Ok(self.status())
    }

    #[cfg_attr(not(target_os = "android"), allow(dead_code))]
    /// Names this device in the shared folder (on a phone, its model, which
    /// only the Android side knows).
    pub fn rename_device(&self, name: &str) -> CommandResult<()> {
        let mut config = self.config();
        if config.device_name == name || name.trim().is_empty() {
            return Ok(());
        }
        config.device_name = name.trim().to_owned();
        self.save_config(config)
    }

    /// Lets go of what was agreed with a folder: connecting again starts as the first time.
    fn forget_memory(&self) {
        if let Some(dir) = &self.dir {
            for name in ["known.json", "files.json", "diary.json"] {
                let _ = std::fs::remove_file(dir.join(name));
            }
        }
    }

    /// One sync: the settings and the Later list the window handed in, the own files, the diary.
    pub fn run(
        &self,
        input: Input,
        local: &LocalFilesState,
        diary: Option<Arc<Mutex<Diary>>>,
        progress: &dyn Fn(Progress),
    ) -> CommandResult<Outcome> {
        let Ok(_running) = self.running.try_lock() else {
            return Ok(self.outcome(true, Vec::new()));
        };
        let mut config = self.config();
        let Some(folder) = config.folder.as_deref().map(Folder::inside) else {
            return Ok(self.outcome(false, Vec::new()));
        };
        let mut out = self.outcome(false, Vec::new());
        if !folder.reachable() {
            out.problems.push(Problem {
                part: "folder",
                message: format!(
                    "the folder {} is not there: is the cloud's app signed in?",
                    folder.root().display()
                ),
            });
            return Ok(out);
        }
        let dir = self.dir()?.to_path_buf();
        let device = config.device_id.clone();
        let now = now_ms();
        let mut known: BTreeMap<String, Known> =
            read_json(&dir.join("known.json")).unwrap_or_default();

        // The settings.
        if let Some(settings) = &input.settings {
            let local: BTreeMap<String, Value> = settings
                .iter()
                .filter(|(key, _)| shareable_setting(key))
                .map(|(key, value)| (key.clone(), Value::String(value.clone())))
                .collect();
            progress(Progress {
                part: "settings",
                done: 0,
                total: 1,
            });
            match sync_collection(&folder, "settings", &local, &mut known, &device, now) {
                Ok(synced) => {
                    out.settings = synced
                        .changes
                        .into_iter()
                        .filter(|change| shareable_setting(change.key()))
                        .filter_map(|change| match change {
                            Change::Set(key, Value::String(value)) => Some(SettingChange {
                                key,
                                value: Some(value),
                            }),
                            Change::Set(..) => None,
                            Change::Remove(key) => Some(SettingChange { key, value: None }),
                        })
                        .collect();
                }
                Err(message) => out.problems.push(Problem {
                    part: "settings",
                    message,
                }),
            }
        }

        if !input.settings_only {
            // The Later list, per account.
            if let Some(later) = &input.later {
                let local: BTreeMap<String, Value> = later
                    .items
                    .iter()
                    .filter_map(|item| {
                        let id = item.get("track")?.get("id")?.as_u64()?;
                        Some((id.to_string(), item.clone()))
                    })
                    .collect();
                let name = format!("later-{}", later.account);
                match sync_collection(&folder, &name, &local, &mut known, &device, now) {
                    Ok(synced) if !synced.changes.is_empty() => {
                        let mut items: Vec<Value> = synced
                            .merged
                            .into_values()
                            .filter_map(|entry| entry.value)
                            .collect();
                        items.sort_by_key(|item| {
                            std::cmp::Reverse(
                                item.get("addedAt").and_then(Value::as_i64).unwrap_or(0),
                            )
                        });
                        out.later = Some(items);
                    }
                    Ok(_) => {}
                    Err(message) => out.problems.push(Problem {
                        part: "later",
                        message,
                    }),
                }
            }

            // The own files.
            let mut files_memo: files::Memo =
                read_json(&dir.join("files.json")).unwrap_or_default();
            let files_known = known.get("files").cloned();
            match files::sync(
                &folder,
                &device,
                now,
                local,
                &mut files_memo,
                files_known.as_ref(),
                progress,
            ) {
                Ok(done) => {
                    out.files_changed = done.changed;
                    out.files_waiting = done.waiting;
                    known.insert("files".into(), done.known);
                    for message in done.problems {
                        out.problems.push(Problem {
                            part: "files",
                            message,
                        });
                    }
                }
                Err(message) => out.problems.push(Problem {
                    part: "files",
                    message,
                }),
            }
            let _ = save_json(&dir.join("files.json"), &files_memo);

            // The diary.
            if let Some(diary) = diary {
                progress(Progress {
                    part: "diary",
                    done: 0,
                    total: 1,
                });
                let mut diary_memo: diary_part::Memo =
                    read_json(&dir.join("diary.json")).unwrap_or_default();
                match diary_part::sync(
                    &folder,
                    &device,
                    &diary,
                    &mut diary_memo,
                    &files_memo,
                    local,
                ) {
                    Ok(changed) => out.diary_changed = changed,
                    Err(message) => out.problems.push(Problem {
                        part: "diary",
                        message,
                    }),
                }
                let _ = save_json(&dir.join("diary.json"), &diary_memo);
            }
        }

        save_json(&dir.join("known.json"), &known).map_err(storage)?;
        let _ = folder.write_device(&Device {
            id: device,
            name: config.device_name.clone(),
            synced_at: now,
        });
        if out.problems.is_empty() {
            config.last_sync_at = Some(now);
            self.save_config(config)?;
        }
        out.status = self.status();
        Ok(out)
    }

    fn outcome(&self, busy: bool, problems: Vec<Problem>) -> Outcome {
        Outcome {
            busy,
            settings: Vec::new(),
            later: None,
            files_changed: 0,
            files_waiting: 0,
            diary_changed: 0,
            problems,
            status: self.status(),
        }
    }
}

/// Syncs one collection of plain values: this computer's, the folder's,
/// merged; this computer's copy written back; what to change here returned.
fn sync_collection(
    folder: &Folder,
    name: &str,
    local: &BTreeMap<String, Value>,
    known: &mut BTreeMap<String, Known>,
    device: &str,
    now: i64,
) -> Result<Synced, String> {
    let (remote, _broken) = folder.collections(name);
    let outcome = reconcile(local, known.get(name), &remote, device, now);
    folder
        .write_collection(name, device, &outcome.merged)
        .map_err(|error| error.to_string())?;
    known.insert(name.to_owned(), outcome.known);
    Ok(Synced {
        changes: outcome.changes,
        merged: outcome.merged,
    })
}

/// A key of the window's storage that may go to the shared folder: the
/// app's own settings, never the development stand-ins.
fn shareable_setting(key: &str) -> bool {
    key.starts_with("cloudify.") && !key.starts_with("cloudify.dev.")
}

/// A new id for this computer: random enough that two never meet.
fn new_device_id() -> String {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |since| since.as_nanos());
    static MADE: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let made = MADE.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    fingerprint(&serde_json::json!([
        nanos.to_string(),
        std::process::id(),
        made,
        computer_name()
    ]))
}

/// This computer's name as its system calls it (`Solar-MacBook-Air`), without `.local`.
fn computer_name() -> String {
    let name = gethostname::gethostname().to_string_lossy().into_owned();
    let name = name.trim_end_matches(".local").trim();
    if name.is_empty() {
        "Computer".to_owned()
    } else {
        name.to_owned()
    }
}

fn read_json<T: DeserializeOwned>(path: &Path) -> Option<T> {
    serde_json::from_slice(&std::fs::read(path).ok()?).ok()
}

fn save_json<T: Serialize>(path: &Path, value: &T) -> std::io::Result<()> {
    write_atomic(path, &serde_json::to_vec_pretty(value)?)
}

fn storage(error: impl std::fmt::Display) -> CommandError {
    CommandError::Storage(error.to_string())
}

/// Every cloud this computer can have, found ones first.
#[cfg_attr(target_os = "android", allow(dead_code))]
pub fn clouds(home: &Path) -> Vec<Place> {
    cloudsync::clouds::detect(
        cloudsync::Os::current(),
        home,
        &|name| std::env::var(name).ok(),
        &cloudsync::clouds::RealDisk,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_apps_own_settings_are_shared() {
        assert!(shareable_setting("cloudify.theme"));
        assert!(shareable_setting("cloudify.later.12"));
        assert!(!shareable_setting("cloudify.dev.downloads"));
        assert!(!shareable_setting("token"));
    }

    #[test]
    fn a_device_id_is_short_and_new_each_time() {
        let a = new_device_id();
        assert_eq!(a.len(), 24);
        assert_ne!(a, new_device_id());
    }

    /// One computer: its data folder, its own files, its diary, its sync.
    struct Computer {
        data: PathBuf,
        sync: SyncState,
        local: LocalFilesState,
        diary: Arc<Mutex<Diary>>,
    }

    impl Computer {
        fn new(root: &Path, name: &str, cloud: &Path) -> Self {
            let data = root.join(name);
            std::fs::create_dir_all(&data).unwrap();
            let stash = crate::stash_file::SharedStash::open(&data).unwrap();
            let sync = SyncState::open(Some(&data));
            sync.connect(cloud, Some("icloud".into())).unwrap();
            Self {
                local: LocalFilesState::new(Ok(stash), Some(&data)),
                diary: Arc::new(Mutex::new(Diary::open_in_memory().unwrap())),
                data,
                sync,
            }
        }

        fn run(&self, settings: &[(&str, &str)], later: &[Value]) -> Outcome {
            let input = Input {
                settings: Some(
                    settings
                        .iter()
                        .map(|(key, value)| ((*key).to_owned(), (*value).to_owned()))
                        .collect(),
                ),
                later: Some(LaterInput {
                    account: 7,
                    items: later.to_vec(),
                }),
                settings_only: false,
            };
            let out = self
                .sync
                .run(input, &self.local, Some(self.diary.clone()), &|_| {})
                .unwrap();
            assert!(out.problems.is_empty(), "{:?}", out.problems);
            out
        }

        /// An own file the app keeps a copy of, as «Добавить файлы» with copying leaves it.
        fn add_copy(&self, name: &str, bytes: &[u8]) -> i64 {
            let music = self.data.join(crate::local_files::MY_MUSIC);
            std::fs::create_dir_all(&music).unwrap();
            let copy = music.join(name);
            std::fs::write(&copy, bytes).unwrap();
            let stash = self.local.stash().unwrap();
            let row = stash
                .lock()
                .add_local_from(&copy.to_string_lossy(), Some(&format!("/Music/{name}")), 1)
                .unwrap()
                .unwrap();
            let id = crate::local_files::LOCAL_BASE + row as u64;
            let track = crate::local_files::local_track(
                id,
                row,
                "Своя песня",
                sound::FileTags::default(),
                None,
            );
            stash
                .lock()
                .set_local_track(row, &serde_json::to_value(track).unwrap())
                .unwrap();
            row
        }

        fn titles(&self) -> Vec<String> {
            self.local
                .list()
                .unwrap()
                .into_iter()
                .map(|track| track.title)
                .collect()
        }

        fn play(&self, track: u64, at: i64) {
            let mut diary = self.diary.lock().unwrap();
            let id = diary
                .start(
                    &diary::NewPlay {
                        urn: format!("soundcloud:tracks:{track}"),
                        track: serde_json::json!({ "id": track, "title": "Song" }),
                        duration_ms: 1000,
                        from_ms: 0,
                        source: diary::Source {
                            kind: diary::SourceKind::Likes,
                            title: None,
                            id: None,
                        },
                        added: false,
                        extra: diary::PlayExtra::default(),
                    },
                    &diary::Now {
                        utc_ms: at,
                        offset_min: 0,
                        zone: None,
                    },
                )
                .unwrap();
            diary
                .end(
                    id,
                    diary::Outcome::Finished,
                    diary::Heard {
                        position_ms: 1000,
                        listened_ms: 1000,
                    },
                    at + 1000,
                )
                .unwrap();
        }

        fn plays(&self) -> u64 {
            let now = diary::Now {
                utc_ms: now_ms(),
                offset_min: 0,
                zone: None,
            };
            self.diary.lock().unwrap().settings(&now).unwrap().plays
        }
    }

    fn scratch() -> PathBuf {
        let path = std::env::temp_dir().join(format!(
            "cloudify-sync-app-{}-{}",
            std::process::id(),
            now_ms()
        ));
        std::fs::create_dir_all(&path).unwrap();
        path
    }

    #[test]
    fn two_computers_share_settings_later_files_and_the_diary() {
        let root = scratch();
        let cloud = root.join("iCloud");
        std::fs::create_dir_all(&cloud).unwrap();
        let mac = Computer::new(&root, "mac", &cloud);
        let laptop = Computer::new(&root, "laptop", &cloud);

        // The first computer brings its settings, a Later track, an own file and a play.
        let later = serde_json::json!({ "track": { "id": 5, "title": "Later" }, "addedAt": 10 });
        let row = mac.add_copy("Song.mp3", b"ID3 sound");
        mac.play(1, now_ms() - 60_000);
        let first = mac.run(&[("cloudify.theme", "light")], std::slice::from_ref(&later));
        assert!(first.settings.is_empty());

        // The second takes what the folder has over its defaults.
        let second = laptop.run(&[("cloudify.theme", "dark")], &[]);
        assert_eq!(second.settings.len(), 1);
        assert_eq!(second.settings[0].value.as_deref(), Some("light"));
        assert_eq!(second.later, Some(vec![later.clone()]));
        assert_eq!(second.files_changed, 1);
        assert_eq!(laptop.titles(), vec!["Своя песня".to_owned()]);
        let copied = laptop.local.path(laptop_first_id(&laptop)).unwrap();
        assert_eq!(std::fs::read(&copied).unwrap(), b"ID3 sound");
        assert_eq!(laptop.plays(), 1);

        // Nothing echoes back and forth.
        let again = laptop.run(&[("cloudify.theme", "light")], std::slice::from_ref(&later));
        assert!(again.settings.is_empty() && again.later.is_none() && again.files_changed == 0);
        let back = mac.run(&[("cloudify.theme", "light")], std::slice::from_ref(&later));
        assert!(back.settings.is_empty() && back.later.is_none() && back.files_changed == 0);
        assert_eq!(mac.plays(), 1);

        // Taken away on the first, taken away on the second; the person's original is never touched.
        mac.local
            .remove(vec![crate::local_files::LOCAL_BASE + row as u64])
            .unwrap();
        mac.run(&[("cloudify.theme", "light")], &[]);
        let gone = laptop.run(&[("cloudify.theme", "light")], std::slice::from_ref(&later));
        assert_eq!(gone.files_changed, 1);
        assert_eq!(gone.later, Some(Vec::new()));
        assert!(laptop.titles().is_empty());
        assert!(!copied.exists());

        // Disconnecting keeps everything here.
        laptop.sync.disconnect().unwrap();
        assert!(laptop.sync.status().folder.is_none());
        assert_eq!(laptop.plays(), 1);
        // Windows keeps the open database's files locked until the state goes; the
        // leftovers are only a temp folder, so tidying up must not fail the test.
        let _ = std::fs::remove_dir_all(root);
    }

    fn laptop_first_id(computer: &Computer) -> u64 {
        computer.local.list().unwrap()[0].id
    }
}
