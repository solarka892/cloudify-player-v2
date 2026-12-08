//! The person's own files: mp3, m4a, flac, wav, ogg from this computer,
//! never uploaded anywhere. Each is listed in the stash with the track it is
//! shown as (read from the file's own tags, its cover saved beside the app's
//! data), and played through the app's `cloudify:` protocol like a saved
//! track.
//!
//! A file is either the app's own copy (in `my-music/`, so it plays even when
//! the original moves or goes; the stash remembers where it came from), or
//! only remembered where it lies. Letting a file go deletes the app's copy and
//! never touches the person's original. Edits (title, artist, album, year,
//! genre, cover) go into the stash; for an `.mp3` copy they can be written
//! into the copy's own tags too — never into the original.
//!
//! How a file is played (where it starts and ends, its fades and its gain) is
//! kept beside it in the stash and done by the player as it plays: the file
//! itself is never cut.

use std::path::{Path, PathBuf};

use base64::Engine as _;
use serde::{Deserialize, Serialize};
use sound::{AUDIO_EXTENSIONS, Cover, Peaks, peaks_path, read_file};
use soundcloud::{Monetization, Policy, Track, TrackAccess, User};

use crate::downloads::now_ms;
use crate::error::{CommandError, CommandResult};
use crate::stash_file::SharedStash;

/// Own files' track ids start here, far above any SoundCloud id (and within
/// what JavaScript counts exactly).
pub const LOCAL_BASE: u64 = 1_000_000_000_000_000;
/// The folder for own files' covers, inside the app's data folder.
pub const COVERS: &str = "local-covers";
/// The folder for the app's own copies of the person's files.
pub const MY_MUSIC: &str = "my-music";
/// A folder is looked through this deep, and for at most this many files.
const MAX_DEPTH: usize = 8;
const MAX_FILES: usize = 10_000;
/// A picture chosen as a cover is taken up to this size.
const MAX_COVER_BYTES: u64 = 20 * 1024 * 1024;
/// A copy's file name is kept to this many characters (before its extension).
const MAX_NAME: usize = 120;
/// An edited text field is kept to this many characters.
const MAX_FIELD: usize = 300;
/// A trimmed file still plays at least this many seconds.
pub const MIN_LENGTH: f64 = 1.0;
/// The longest fade in or out, in seconds.
pub const MAX_FADE: f64 = 30.0;
/// How far the gain goes either way, in dB.
pub const MAX_GAIN: f64 = 12.0;
/// A file's outline is drawn with this many points.
const WAVEFORM_POINTS: usize = 600;

/// What became of a request to add files. Mirrored by `LocalAdded`.
#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Added {
    pub added: Vec<Track>,
    /// In the library already.
    pub already: u32,
    /// Could not be read as audio.
    pub unreadable: Vec<String>,
    /// Copied into the app's own folder, and the room the copies take.
    pub copied: u32,
    pub copy_bytes: u64,
    /// Asked to be copied but could not be (a full disk): remembered where they lie instead.
    pub uncopied: u32,
}

/// One own file as the edit panel shows it. Mirrored by `LocalInfo`.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Info {
    pub id: u64,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub year: String,
    pub genre: String,
    pub has_cover: bool,
    /// The app keeps its own copy.
    pub copied: bool,
    /// Where it was copied from, or where it lies.
    pub origin: String,
    /// The file's extension, lowercase (`mp3`).
    pub format: String,
    /// The file's size; `None` when it is not there any more.
    pub bytes: Option<u64>,
    /// Edits can be written into the file itself: an `.mp3` copy of the app's own.
    pub tags_writable: bool,
    /// How it is played: its trim, fades and gain.
    pub sound: SoundEdit,
    /// The whole file's length, in seconds, as its tags tell it (0 when unknown).
    pub seconds: f64,
}

/// How an own file is played, without touching the file: it starts at
/// `start` and stops at `end` (seconds into the file; `None`: its end),
/// fades in and out over so many seconds, and is made louder or quieter by
/// `gain_db`. Mirrored by `LocalSound`.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SoundEdit {
    pub start: f64,
    pub end: Option<f64>,
    pub fade_in: f64,
    pub fade_out: f64,
    pub gain_db: f64,
}

impl SoundEdit {
    /// Made safe to play for a file of `full` seconds (0: length unknown):
    /// inside the file, at least a second long, fades that fit, gain in range.
    pub fn sane(self, full: f64) -> Self {
        let finite = |value: f64| if value.is_finite() { value } else { 0.0 };
        let millis = |value: f64| (value * 1000.0).round() / 1000.0;
        let full = finite(full).max(0.0);
        let mut start = finite(self.start).max(0.0);
        if full > 0.0 {
            start = start.min((full - MIN_LENGTH).max(0.0));
        }
        let end = self.end.filter(|end| end.is_finite()).and_then(|end| {
            let end = end.max(start + MIN_LENGTH);
            if full > 0.0 && end >= full - 0.01 {
                None
            } else {
                Some(if full > 0.0 { end.min(full) } else { end })
            }
        });
        let start = millis(start);
        let end = end.map(millis);
        let length = end.map_or(
            if full > 0.0 {
                full - start
            } else {
                f64::INFINITY
            },
            |end| end - start,
        );
        let mut fade_in = finite(self.fade_in).clamp(0.0, MAX_FADE);
        let mut fade_out = finite(self.fade_out).clamp(0.0, MAX_FADE);
        if fade_in + fade_out > length {
            let share = length / (fade_in + fade_out);
            fade_in *= share;
            fade_out *= share;
        }
        Self {
            start,
            end,
            fade_in: (fade_in * 10.0).floor() / 10.0,
            fade_out: (fade_out * 10.0).floor() / 10.0,
            gain_db: (finite(self.gain_db).clamp(-MAX_GAIN, MAX_GAIN) * 10.0).round() / 10.0,
        }
    }

    /// Plays as the file is.
    pub fn is_plain(&self) -> bool {
        *self == Self::default()
    }

    /// How long it plays, for a file of `full` seconds; `None` when that is unknown.
    pub fn length(&self, full: f64) -> Option<f64> {
        match self.end {
            Some(end) => Some(end - self.start),
            None if full > 0.0 => Some((full - self.start).max(0.0)),
            None => None,
        }
    }
}

/// How one own file is played, for the player. Mirrored by `LocalSoundOf`.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SoundOf {
    pub track_id: u64,
    pub sound: SoundEdit,
}

/// What the person changed. Mirrored by `LocalEdit`.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Edit {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub year: String,
    pub genre: String,
    pub cover: CoverEdit,
    /// Also into the copy's own tags, where it can be.
    #[serde(default)]
    pub write_tags: bool,
    /// How it is to be played; `None` leaves that as it is.
    #[serde(default)]
    pub sound: Option<SoundEdit>,
}

#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum CoverEdit {
    #[default]
    Keep,
    Remove,
    /// The picture the file itself carries.
    FromFile,
    /// A picture from this computer (JPEG or PNG).
    Image {
        path: String,
    },
    /// A picture made in the window (cropped there): a JPEG or PNG, in base64.
    Data {
        data: String,
    },
}

/// What came of an edit. Mirrored by `LocalEdited`.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Edited {
    pub track: Track,
    /// The edits went into the copy's own tags too.
    pub written: bool,
    /// The cover was to come from the file, and the file has none.
    pub no_cover_in_file: bool,
}

/// How many own files, how many of them are the app's copies and what room those take.
/// Mirrored by `LocalSummary`.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    pub count: u64,
    pub copies: u64,
    pub copy_bytes: u64,
}

pub struct LocalFilesState {
    stash: Result<SharedStash, String>,
    covers: PathBuf,
    music: PathBuf,
}

/// Whether a track is one of the person's own files.
pub fn is_local(track_id: u64) -> bool {
    track_id >= LOCAL_BASE
}

/// The address the window reads a local picture at (the protocol's own spelling per platform).
fn protocol_url(path: &str) -> String {
    if cfg!(any(windows, target_os = "android")) {
        format!("http://cloudify.localhost/{path}")
    } else {
        format!("cloudify://localhost/{path}")
    }
}

/// An own track's cover address. `version` changes with the picture, so the
/// window does not keep showing the one it read before.
pub(crate) fn cover_url(id: u64, version: i64) -> String {
    protocol_url(&format!("local-cover/{id}?v={version}"))
}

fn storage(error: impl std::fmt::Display) -> CommandError {
    CommandError::Storage(error.to_string())
}

impl LocalFilesState {
    pub fn new(stash: Result<SharedStash, String>, data: Option<&Path>) -> Self {
        Self {
            stash,
            covers: data.map(|data| data.join(COVERS)).unwrap_or_default(),
            music: data.map(|data| data.join(MY_MUSIC)).unwrap_or_default(),
        }
    }

    pub(crate) fn stash(&self) -> CommandResult<&SharedStash> {
        self.stash
            .as_ref()
            .map_err(|reason| CommandError::Storage(reason.clone()))
    }

    /// Every own file, as tracks, newest first.
    pub fn list(&self) -> CommandResult<Vec<Track>> {
        let rows = self.stash()?.lock().locals().map_err(storage)?;
        Ok(rows
            .into_iter()
            .filter_map(|(_, _, track)| serde_json::from_value(track).ok())
            .collect())
    }

    /// Takes files (and every audio file in folders) into the library: as
    /// copies in the app's own folder with `copy`, else remembered where they lie.
    pub fn add(&self, paths: Vec<PathBuf>, copy: bool) -> CommandResult<Added> {
        let stash = self.stash()?;
        let mut files = Vec::new();
        for path in paths {
            collect(&path, 0, &mut files);
            if files.len() >= MAX_FILES {
                break;
            }
        }
        let mut added = Added::default();
        for path in files.into_iter().take(MAX_FILES) {
            let text = path.to_string_lossy().into_owned();
            if stash.lock().local_known(&text).map_err(storage)? {
                added.already += 1;
                continue;
            }
            let tags = match read_file(&path) {
                Ok(tags) => tags,
                Err(_) => {
                    added.unreadable.push(text);
                    continue;
                }
            };
            // The app's own copy, so the music stays when the original moves or goes.
            let copied = if copy {
                match copy_in(&path, &self.music) {
                    Ok(copied) => Some(copied),
                    Err(_) => {
                        added.uncopied += 1;
                        None
                    }
                }
            } else {
                None
            };
            let (kept, origin) = match &copied {
                Some((to, _)) => (to.to_string_lossy().into_owned(), Some(text.as_str())),
                None => (text.clone(), None),
            };
            let Some(row) = stash
                .lock()
                .add_local_from(&kept, origin, now_ms())
                .map_err(storage)?
            else {
                if let Some((to, _)) = &copied {
                    let _ = std::fs::remove_file(to);
                }
                added.already += 1;
                continue;
            };
            if let Some((_, bytes)) = copied {
                added.copied += 1;
                added.copy_bytes += bytes;
            }
            let id = LOCAL_BASE + row as u64;
            let cover = tags.cover.as_ref().and_then(|cover| {
                self.save_cover(id, cover).ok()?;
                Some(cover_url(id, 0))
            });
            let track = local_track(id, row, &stem_of(&path), tags, cover);
            let value = serde_json::to_value(&track).map_err(storage)?;
            stash.lock().set_local_track(row, &value).map_err(storage)?;
            added.added.push(track);
        }
        Ok(added)
    }

    /// Lets files go from the library: the app's own copies are deleted, the
    /// person's originals stay where they are.
    pub fn remove(&self, ids: Vec<u64>) -> CommandResult<u64> {
        let rows: Vec<i64> = ids
            .iter()
            .filter(|id| is_local(**id))
            .map(|id| (id - LOCAL_BASE) as i64)
            .collect();
        let stash = self.stash()?;
        for row in &rows {
            let Ok(Some((path, origin, _))) = stash.lock().local(*row) else {
                continue;
            };
            let path = PathBuf::from(path);
            // Only ever a file in the app's own folder: a remembered file is the person's.
            if origin.is_some() && is_inside(&path, &self.music) {
                let _ = std::fs::remove_file(&path);
            }
        }
        for id in &ids {
            self.drop_cover(*id);
        }
        stash.lock().remove_locals(&rows).map_err(storage)
    }

    /// How many own files there are, and what the app's copies take.
    pub fn summary(&self) -> CommandResult<Summary> {
        let (count, copies) = {
            let stash = self.stash()?.lock();
            (
                stash.locals_count().map_err(storage)?,
                stash.local_copies_count().map_err(storage)?,
            )
        };
        Ok(Summary {
            count,
            copies,
            copy_bytes: folder_size(&self.music),
        })
    }

    /// One own file as the edit panel shows it.
    pub fn info(&self, track_id: u64) -> CommandResult<Info> {
        let (path, origin, track) = self.row(track_id)?;
        let path = PathBuf::from(path);
        let format = extension_of(&path);
        let copied = origin.is_some();
        Ok(Info {
            id: track_id,
            title: track.title.clone(),
            artist: track
                .user
                .as_ref()
                .map(|user| user.username.clone())
                .unwrap_or_default(),
            album: track.description.clone().unwrap_or_default(),
            year: track
                .created_at
                .as_deref()
                .and_then(sound::tags::year_of)
                .unwrap_or_default(),
            genre: track.genre.clone().unwrap_or_default(),
            has_cover: self.cover(track_id).is_some(),
            copied,
            origin: origin.unwrap_or_else(|| path.to_string_lossy().into_owned()),
            tags_writable: copied && format == "mp3",
            format,
            bytes: std::fs::metadata(&path).ok().map(|meta| meta.len()),
            sound: self.sound(track_id)?,
            seconds: track.full_duration_ms as f64 / 1000.0,
        })
    }

    /// How an own file is played; as the file is, when nothing was set.
    fn sound(&self, track_id: u64) -> CommandResult<SoundEdit> {
        let stored = self
            .stash()?
            .lock()
            .local_sound((track_id - LOCAL_BASE) as i64)
            .map_err(storage)?;
        Ok(stored
            .and_then(|value| serde_json::from_value(value).ok())
            .unwrap_or_default())
    }

    /// Every own file played otherwise than as the file is, for the player.
    pub fn sounds(&self) -> CommandResult<Vec<SoundOf>> {
        let rows = self.stash()?.lock().local_sounds().map_err(storage)?;
        Ok(rows
            .into_iter()
            .filter_map(|(row, value)| {
                Some(SoundOf {
                    track_id: LOCAL_BASE + u64::try_from(row).ok()?,
                    sound: serde_json::from_value(value).ok()?,
                })
            })
            .collect())
    }

    /// An own file's outline, decoded from the file itself.
    pub fn waveform(&self, track_id: u64) -> CommandResult<Peaks> {
        let path = self
            .path(track_id)
            .ok_or_else(|| CommandError::App("no such own file".into()))?;
        peaks_path(&path, WAVEFORM_POINTS).map_err(|error| CommandError::App(error.to_string()))
    }

    /// A cover's bytes, to crop: the one saved for the track, or the one the
    /// file itself carries (`from_file`).
    pub fn cover_bytes(&self, track_id: u64, from_file: bool) -> CommandResult<Vec<u8>> {
        let none = || CommandError::App("no cover".into());
        if from_file {
            let path = self.path(track_id).ok_or_else(none)?;
            return read_file(&path)
                .ok()
                .and_then(|tags| tags.cover)
                .map(|cover| cover.bytes)
                .ok_or_else(none);
        }
        let (file, _) = self.cover(track_id).ok_or_else(none)?;
        std::fs::read(file).map_err(storage)
    }

    /// Saves what the person changed: into the stash always, into the copy's
    /// own tags when asked and possible.
    pub fn edit(&self, track_id: u64, edit: Edit) -> CommandResult<Edited> {
        let (path, origin, track) = self.row(track_id)?;
        let path = PathBuf::from(path);
        // An emptied title falls back to the file's name, as an untagged file's does.
        let stem = origin
            .as_deref()
            .map_or_else(|| stem_of(&path), |origin| stem_of(Path::new(origin)));
        let mut track = apply_edit(track, &edit, &stem);
        let mut no_cover_in_file = false;
        match &edit.cover {
            CoverEdit::Keep => {}
            CoverEdit::Remove => {
                self.drop_cover(track_id);
                track.artwork_url = None;
            }
            CoverEdit::FromFile => {
                self.drop_cover(track_id);
                track.artwork_url = None;
                match read_file(&path).ok().and_then(|tags| tags.cover) {
                    Some(cover) => {
                        self.save_cover(track_id, &cover).map_err(storage)?;
                        track.artwork_url = Some(cover_url(track_id, now_ms()));
                    }
                    None => no_cover_in_file = true,
                }
            }
            CoverEdit::Image { path: picture } => {
                let cover = read_picture(Path::new(picture))?;
                self.drop_cover(track_id);
                self.save_cover(track_id, &cover).map_err(storage)?;
                track.artwork_url = Some(cover_url(track_id, now_ms()));
            }
            CoverEdit::Data { data } => {
                let cover = decode_picture(data)?;
                self.drop_cover(track_id);
                self.save_cover(track_id, &cover).map_err(storage)?;
                track.artwork_url = Some(cover_url(track_id, now_ms()));
            }
        }
        if let Some(sound) = edit.sound {
            let full = track.full_duration_ms as f64 / 1000.0;
            let sound = sound.sane(full);
            let value = (!sound.is_plain())
                .then(|| serde_json::to_value(sound))
                .transpose()
                .map_err(storage)?;
            self.stash()?
                .lock()
                .set_local_sound((track_id - LOCAL_BASE) as i64, value.as_ref())
                .map_err(storage)?;
            // The track says how long it plays; `full_duration_ms` keeps the file's own length.
            if let Some(length) = sound.length(full) {
                track.duration_ms = (length * 1000.0).round() as u64;
            }
        }
        let row = (track_id - LOCAL_BASE) as i64;
        let value = serde_json::to_value(&track).map_err(storage)?;
        self.stash()?
            .lock()
            .set_local_track(row, &value)
            .map_err(storage)?;
        let written = edit.write_tags
            && origin.is_some()
            && extension_of(&path) == "mp3"
            && is_inside(&path, &self.music)
            && self.write_tags(&path, &track).is_ok();
        Ok(Edited {
            track,
            written,
            no_cover_in_file,
        })
    }

    /// The track as saved, written into an `.mp3` copy's tags: a new file
    /// beside it, then put in its place.
    fn write_tags(&self, path: &Path, track: &Track) -> std::io::Result<()> {
        let cover = self
            .cover(track.id)
            .and_then(|(file, _)| std::fs::read(file).ok())
            .and_then(Cover::sniff);
        let tags = sound::Tags {
            title: Some(track.title.clone()),
            artist: track.user.as_ref().map(|user| user.username.clone()),
            album: track.description.clone(),
            year: track.created_at.clone(),
            genre: track.genre.clone(),
            comment: None,
            cover,
        };
        let data = std::fs::read(path)?;
        let fresh = sound::id3::retag_mp3(&data, &tags);
        let part = path.with_extension("mp3.part");
        std::fs::write(&part, fresh)?;
        std::fs::rename(&part, path).inspect_err(|_| {
            let _ = std::fs::remove_file(&part);
        })
    }

    /// One own file's row: where it is, where it came from, its track.
    fn row(&self, track_id: u64) -> CommandResult<(String, Option<String>, Track)> {
        if !is_local(track_id) {
            return Err(CommandError::App("not an own file".into()));
        }
        let (path, origin, track) = self
            .stash()?
            .lock()
            .local((track_id - LOCAL_BASE) as i64)
            .map_err(storage)?
            .ok_or_else(|| CommandError::App("no such own file".into()))?;
        let track = serde_json::from_value(track).map_err(storage)?;
        Ok((path, origin, track))
    }

    fn save_cover(&self, id: u64, cover: &Cover) -> std::io::Result<()> {
        let extension = if cover.mime() == "image/png" {
            "png"
        } else {
            "jpg"
        };
        std::fs::create_dir_all(&self.covers)?;
        self.drop_cover(id);
        std::fs::write(self.covers.join(format!("{id}.{extension}")), &cover.bytes)
    }

    pub(crate) fn drop_cover(&self, id: u64) {
        for extension in ["jpg", "png"] {
            let _ = std::fs::remove_file(self.covers.join(format!("{id}.{extension}")));
        }
    }

    /// The file behind an own track, for the protocol and for measuring.
    pub fn path(&self, track_id: u64) -> Option<PathBuf> {
        if !is_local(track_id) {
            return None;
        }
        let row = (track_id - LOCAL_BASE) as i64;
        self.stash
            .as_ref()
            .ok()?
            .lock()
            .local_path(row)
            .ok()
            .flatten()
            .map(PathBuf::from)
    }

    /// An own track's saved cover, for the protocol.
    pub fn cover(&self, track_id: u64) -> Option<(PathBuf, &'static str)> {
        ["jpg", "png"].into_iter().find_map(|extension| {
            let path = self.covers.join(format!("{track_id}.{extension}"));
            path.is_file().then_some((
                path,
                if extension == "png" {
                    "image/png"
                } else {
                    "image/jpeg"
                },
            ))
        })
    }

    // For sync (`cloud_sync/files.rs`) ------------------------------------

    /// The app's own folder of copies.
    pub(crate) fn music_folder(&self) -> &Path {
        &self.music
    }

    /// Copies a file another computer shared into the app's own folder, under
    /// `name` made safe and free (the shared file itself is named by its content).
    pub(crate) fn copy_shared(&self, source: &Path, name: &str) -> std::io::Result<(PathBuf, u64)> {
        copy_in_as(source, Path::new(name), &self.music)
    }

    /// Puts a picture another computer shared as an own track's cover.
    pub(crate) fn set_cover_file(&self, id: u64, picture: &Path) -> std::io::Result<()> {
        let cover = Cover::sniff(std::fs::read(picture)?)
            .ok_or_else(|| std::io::Error::other("not a JPEG or PNG picture"))?;
        self.save_cover(id, &cover)
    }
}

/// The media type of an own file, by its extension.
pub fn mime_of(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|extension| extension.to_str())
        .map(str::to_ascii_lowercase)
        .as_deref()
    {
        Some("mp3") => "audio/mpeg",
        Some("flac") => "audio/flac",
        Some("wav") => "audio/wav",
        Some("ogg") => "audio/ogg",
        _ => "audio/mp4",
    }
}

/// A file's name without its extension: what an untagged file is called.
fn stem_of(path: &Path) -> String {
    path.file_stem()
        .map(|stem| stem.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.to_string_lossy().into_owned())
}

fn extension_of(path: &Path) -> String {
    path.extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase()
}

/// Whether `path` lies inside `folder` (the app's own copies, and nothing else, are ever deleted).
pub(crate) fn is_inside(path: &Path, folder: &Path) -> bool {
    !folder.as_os_str().is_empty()
        && path.starts_with(folder)
        && !path
            .components()
            .any(|part| matches!(part, std::path::Component::ParentDir))
}

fn folder_size(folder: &Path) -> u64 {
    std::fs::read_dir(folder)
        .map(|entries| {
            entries
                .filter_map(Result::ok)
                .filter_map(|entry| entry.metadata().ok())
                .filter(std::fs::Metadata::is_file)
                .map(|meta| meta.len())
                .sum()
        })
        .unwrap_or(0)
}

/// A name fit for any file system: no separators or characters Windows
/// refuses, no trailing dots or spaces, not absurdly long, never empty.
fn safe_name(stem: &str) -> String {
    let cleaned: String = stem
        .chars()
        .map(|c| {
            if c.is_control() || matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') {
                '_'
            } else {
                c
            }
        })
        .take(MAX_NAME)
        .collect();
    let trimmed = cleaned
        .trim()
        .trim_end_matches(['.', ' '])
        .trim_start_matches('.');
    if trimmed.is_empty() {
        "track".to_owned()
    } else {
        trimmed.to_owned()
    }
}

/// The copy's file name: the original's, made safe, with « (2)», « (3)»… while one is taken.
fn copy_name(source: &Path, taken: impl Fn(&str) -> bool) -> String {
    let stem = safe_name(&stem_of(source));
    let extension = extension_of(source);
    let named = |n: u32| {
        let stem = if n == 1 {
            stem.clone()
        } else {
            format!("{stem} ({n})")
        };
        if extension.is_empty() {
            stem
        } else {
            format!("{stem}.{extension}")
        }
    };
    (1..)
        .map(named)
        .find(|name| !taken(name))
        .unwrap_or_else(|| named(1))
}

/// Copies a file into the app's own folder: under a free name, written beside
/// it first and renamed, so a half-copied file is never there under its name.
fn copy_in(source: &Path, folder: &Path) -> std::io::Result<(PathBuf, u64)> {
    copy_in_as(source, source, folder)
}

/// [`copy_in`], the copy named after `named` (its name and extension) rather than the source.
fn copy_in_as(source: &Path, named: &Path, folder: &Path) -> std::io::Result<(PathBuf, u64)> {
    if folder.as_os_str().is_empty() {
        return Err(std::io::Error::other("no folder for the app's data"));
    }
    std::fs::create_dir_all(folder)?;
    let name = copy_name(named, |name| {
        let path = folder.join(name);
        path.exists()
            || path
                .with_extension(format!("{}.part", extension_of(&path)))
                .exists()
    });
    let to = folder.join(name);
    let part = to.with_extension(format!("{}.part", extension_of(&to)));
    let bytes = std::fs::copy(source, &part).inspect_err(|_| {
        let _ = std::fs::remove_file(&part);
    })?;
    std::fs::rename(&part, &to).inspect_err(|_| {
        let _ = std::fs::remove_file(&part);
    })?;
    Ok((to, bytes))
}

/// A picture from this computer, as a cover: a JPEG or PNG, not too big.
fn read_picture(path: &Path) -> CommandResult<Cover> {
    let size = std::fs::metadata(path).map_err(storage)?.len();
    if size > MAX_COVER_BYTES {
        return Err(CommandError::App("the picture is too big".into()));
    }
    let bytes = std::fs::read(path).map_err(storage)?;
    Cover::sniff(bytes).ok_or_else(|| CommandError::App("not a JPEG or PNG picture".into()))
}

/// A picture the window made, as a cover: base64 of a JPEG or PNG, not too big.
fn decode_picture(data: &str) -> CommandResult<Cover> {
    if data.len() as u64 > MAX_COVER_BYTES / 3 * 4 + 4 {
        return Err(CommandError::App("the picture is too big".into()));
    }
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data.trim())
        .map_err(|_| CommandError::App("not a JPEG or PNG picture".into()))?;
    Cover::sniff(bytes).ok_or_else(|| CommandError::App("not a JPEG or PNG picture".into()))
}

/// A picture from this computer, as bytes to crop in the window.
pub fn picture_bytes(path: &Path) -> CommandResult<Vec<u8>> {
    read_picture(path).map(|cover| cover.bytes)
}

/// A field as typed: no control characters, trimmed, not absurdly long.
fn field(text: &str) -> Option<String> {
    let cleaned: String = text
        .chars()
        .filter(|c| !c.is_control())
        .take(MAX_FIELD)
        .collect();
    let trimmed = cleaned.trim();
    (!trimmed.is_empty()).then(|| trimmed.to_owned())
}

/// The track with the person's words in place of the file's. An emptied
/// title is the file's name again; an emptied artist leaves the window to say
/// «Свой файл»; a year must be four digits.
fn apply_edit(mut track: Track, edit: &Edit, stem: &str) -> Track {
    track.title = field(&edit.title).unwrap_or_else(|| stem.to_owned());
    let artist = field(&edit.artist).unwrap_or_default();
    match &mut track.user {
        Some(user) => user.username = artist,
        None => track.user = Some(local_artist(artist)),
    }
    track.description = field(&edit.album);
    track.created_at = field(&edit.year).and_then(|year| sound::tags::year_of(&year));
    track.genre = field(&edit.genre);
    track
}

fn collect(path: &Path, depth: usize, into: &mut Vec<PathBuf>) {
    if into.len() >= MAX_FILES {
        return;
    }
    if path.is_dir() {
        if depth >= MAX_DEPTH {
            return;
        }
        let Ok(entries) = std::fs::read_dir(path) else {
            return;
        };
        let mut paths: Vec<PathBuf> = entries
            .filter_map(|entry| entry.ok().map(|e| e.path()))
            .collect();
        paths.sort();
        for child in paths {
            collect(&child, depth + 1, into);
        }
    } else if path
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            AUDIO_EXTENSIONS.contains(&extension.to_ascii_lowercase().as_str())
        })
    {
        into.push(path.to_path_buf());
    }
}

/// The artist an own file is shown by: only a name, and no page anywhere.
fn local_artist(username: String) -> User {
    User {
        id: 0,
        urn: "local:artist".into(),
        username,
        full_name: None,
        permalink_url: None,
        avatar_url: None,
        banner_url: None,
        description: None,
        city: None,
        country_code: None,
        followers_count: None,
        followings_count: None,
        track_count: None,
        playlist_count: None,
        likes_count: None,
        verified: false,
    }
}

/// An own file as a track: its tags, or its file name where it has none.
/// Without an artist tag the artist has no name: the window shows one in the
/// language chosen there (and a file stored before reads `Свой файл`).
pub(crate) fn local_track(
    id: u64,
    row: i64,
    stem: &str,
    tags: sound::FileTags,
    cover: Option<String>,
) -> Track {
    let artist = tags.artist.unwrap_or_default();
    let millis = tags
        .seconds
        .map_or(0, |seconds| (seconds * 1000.0).round() as u64);
    Track {
        id,
        urn: format!("local:{row}"),
        title: tags.title.unwrap_or_else(|| stem.to_owned()),
        permalink_url: None,
        artwork_url: cover,
        duration_ms: millis,
        full_duration_ms: millis,
        user: Some(local_artist(artist)),
        genre: tags.genre,
        tags: Vec::new(),
        description: tags.album,
        created_at: tags.year,
        playback_count: None,
        likes_count: None,
        reposts_count: None,
        comment_count: None,
        waveform_url: None,
        access: TrackAccess {
            policy: Policy::Allow,
            monetization: Monetization::NotApplicable,
            go_plus: false,
            preview: false,
            playable: true,
            encrypted: false,
        },
        downloadable: false,
        license: None,
        label_name: None,
        purchase_url: None,
        purchase_title: None,
        private: true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tells_own_tracks_and_their_types() {
        assert!(is_local(LOCAL_BASE + 1));
        assert!(!is_local(293));
        assert_eq!(mime_of(Path::new("/a/b.MP3")), "audio/mpeg");
        assert_eq!(mime_of(Path::new("/a/b.flac")), "audio/flac");
        assert_eq!(mime_of(Path::new("/a/b.m4a")), "audio/mp4");
    }

    #[test]
    fn an_untagged_file_is_named_by_its_file_and_leaves_the_artist_unnamed() {
        let track = local_track(LOCAL_BASE + 7, 7, "Вязки", sound::FileTags::default(), None);
        assert_eq!(track.title, "Вязки");
        let artist = track.user.expect("an own file always has an artist");
        assert_eq!(artist.urn, "local:artist");
        assert_eq!(artist.username, "");

        let tagged = sound::FileTags {
            artist: Some("Баста".into()),
            ..Default::default()
        };
        let track = local_track(LOCAL_BASE + 8, 8, "01", tagged, None);
        assert_eq!(
            track.user.map(|user| user.username).as_deref(),
            Some("Баста")
        );
    }

    #[test]
    fn names_copies_safely_and_never_twice() {
        assert_eq!(safe_name("AC/DC: Back?"), "AC_DC_ Back_");
        assert_eq!(safe_name("  ..  "), "track");
        assert_eq!(safe_name(".hidden. "), "hidden");
        assert_eq!(safe_name(&"я".repeat(500)).chars().count(), MAX_NAME);
        let source = Path::new("/music/Вязки.MP3");
        assert_eq!(copy_name(source, |_| false), "Вязки.mp3");
        let taken = ["Вязки.mp3", "Вязки (2).mp3"];
        assert_eq!(
            copy_name(source, |name| taken.contains(&name)),
            "Вязки (3).mp3"
        );
    }

    #[test]
    fn deletes_only_inside_the_apps_folder() {
        let music = Path::new("/data/my-music");
        assert!(is_inside(Path::new("/data/my-music/a.mp3"), music));
        assert!(!is_inside(
            Path::new("/data/my-music/../stash.sqlite3"),
            music
        ));
        assert!(!is_inside(Path::new("/music/a.mp3"), music));
        assert!(!is_inside(Path::new("/music/a.mp3"), Path::new("")));
    }

    #[test]
    fn edits_replace_the_files_words() {
        let tags = sound::FileTags {
            title: Some("01".into()),
            artist: Some("Неизвестен".into()),
            album: Some("Старый".into()),
            year: Some("2001-02-03".into()),
            ..Default::default()
        };
        let track = local_track(LOCAL_BASE + 3, 3, "Вязки", tags, None);
        let edit = Edit {
            title: "  Вязки\u{0007} ".into(),
            artist: "Баста".into(),
            album: "".into(),
            year: "2019".into(),
            genre: "Хип-хоп".into(),
            ..Edit::default()
        };
        let edited = apply_edit(track.clone(), &edit, "Вязки");
        assert_eq!(edited.title, "Вязки");
        assert_eq!(edited.user.as_ref().unwrap().username, "Баста");
        assert_eq!(edited.description, None);
        assert_eq!(edited.created_at.as_deref(), Some("2019"));
        assert_eq!(edited.genre.as_deref(), Some("Хип-хоп"));
        assert_eq!(edited.id, track.id);
        // Emptied: the file's name, no artist, a year that is not one is dropped.
        let emptied = apply_edit(
            track,
            &Edit {
                year: "19".into(),
                ..Edit::default()
            },
            "file-name",
        );
        assert_eq!(emptied.title, "file-name");
        assert_eq!(emptied.user.unwrap().username, "");
        assert_eq!(emptied.created_at, None);
    }

    #[test]
    fn keeps_a_sound_edit_inside_the_file() {
        let plain = SoundEdit::default();
        assert!(plain.sane(200.0).is_plain());
        let edit = SoundEdit {
            start: 10.0,
            end: Some(150.0),
            fade_in: 2.0,
            fade_out: 4.0,
            gain_db: 3.0,
        };
        assert_eq!(edit.sane(200.0), edit);
        assert_eq!(edit.length(200.0), Some(140.0));
        // An end at the file's own end is no end at all.
        let to_end = SoundEdit {
            end: Some(199.999),
            ..edit
        };
        assert_eq!(to_end.sane(200.0).end, None);
        assert_eq!(to_end.sane(200.0).length(200.0), Some(190.0));
        // Out of range: inside the file, at least a second, fades that fit, gain in range.
        let wild = SoundEdit {
            start: 500.0,
            end: Some(-3.0),
            fade_in: 90.0,
            fade_out: f64::NAN,
            gain_db: 40.0,
        }
        .sane(200.0);
        assert_eq!(wild.start, 199.0);
        assert_eq!(wild.end, None);
        assert_eq!(wild.fade_in, 1.0);
        assert_eq!(wild.fade_out, 0.0);
        assert_eq!(wild.gain_db, MAX_GAIN);
        // A file of unknown length keeps the end it was given.
        let unknown = SoundEdit {
            start: 5.0,
            end: Some(30.0),
            ..SoundEdit::default()
        }
        .sane(0.0);
        assert_eq!(unknown.end, Some(30.0));
        assert_eq!(unknown.length(0.0), Some(25.0));
        assert_eq!(SoundEdit::default().length(0.0), None);
    }

    #[test]
    fn reads_a_cropped_picture_the_window_sends() {
        let png = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0];
        let data = base64::engine::general_purpose::STANDARD.encode(png);
        let edit: CoverEdit =
            serde_json::from_value(serde_json::json!({ "kind": "data", "data": data })).unwrap();
        let CoverEdit::Data { data } = edit else {
            panic!("not a picture from the window");
        };
        assert_eq!(decode_picture(&data).unwrap().mime(), "image/png");
        assert!(decode_picture("bm90IGEgcGljdHVyZQ==").is_err());
        assert!(decode_picture("%%%").is_err());
    }

    #[test]
    fn reads_the_cover_edit_the_window_sends() {
        let edit: Edit = serde_json::from_value(serde_json::json!({
            "title": "a", "artist": "", "album": "", "year": "", "genre": "",
            "cover": { "kind": "image", "path": "/p/c.png" }, "writeTags": true
        }))
        .unwrap();
        assert_eq!(
            edit.cover,
            CoverEdit::Image {
                path: "/p/c.png".into()
            }
        );
        assert!(edit.write_tags);
        let keep: CoverEdit =
            serde_json::from_value(serde_json::json!({ "kind": "fromFile" })).unwrap();
        assert_eq!(keep, CoverEdit::FromFile);
    }

    /// A tiny silent WAV: something `read_file` takes as audio.
    fn wav() -> Vec<u8> {
        let data_len = 1600u32;
        let mut bytes = b"RIFF".to_vec();
        bytes.extend_from_slice(&(36 + data_len).to_le_bytes());
        bytes.extend_from_slice(b"WAVEfmt ");
        bytes.extend_from_slice(&16u32.to_le_bytes());
        bytes.extend_from_slice(&1u16.to_le_bytes());
        bytes.extend_from_slice(&1u16.to_le_bytes());
        bytes.extend_from_slice(&8000u32.to_le_bytes());
        bytes.extend_from_slice(&16000u32.to_le_bytes());
        bytes.extend_from_slice(&2u16.to_le_bytes());
        bytes.extend_from_slice(&16u16.to_le_bytes());
        bytes.extend_from_slice(b"data");
        bytes.extend_from_slice(&data_len.to_le_bytes());
        bytes.extend(std::iter::repeat_n(0u8, data_len as usize));
        bytes
    }

    #[test]
    fn copies_in_edits_and_lets_go_of_only_its_own_copy() {
        let root = std::env::temp_dir().join(format!("cloudify-own-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let data = root.join("data");
        let outside = root.join("music");
        std::fs::create_dir_all(&outside).unwrap();
        let original = outside.join("Тишина.wav");
        std::fs::write(&original, wav()).unwrap();
        let kept = outside.join("Kept.wav");
        std::fs::write(&kept, wav()).unwrap();
        let state = LocalFilesState::new(SharedStash::open(&data), Some(&data));

        let added = state.add(vec![original.clone()], true).unwrap();
        assert_eq!((added.added.len(), added.copied), (1, 1));
        assert!(added.copy_bytes > 0);
        let id = added.added[0].id;
        let copy = state.path(id).unwrap();
        assert_eq!(copy, data.join(MY_MUSIC).join("Тишина.wav"));
        // The same file again is known by where it came from.
        assert_eq!(state.add(vec![original.clone()], true).unwrap().already, 1);
        // The original can go: the copy still plays.
        std::fs::remove_file(&original).unwrap();
        assert!(copy.is_file());

        let remembered = state.add(vec![kept.clone()], false).unwrap();
        let kept_id = remembered.added[0].id;
        assert_eq!(remembered.copied, 0);
        assert_eq!(state.path(kept_id).unwrap(), kept);

        let info = state.info(id).unwrap();
        assert!(info.copied && !info.tags_writable);
        assert_eq!(info.origin, original.to_string_lossy());
        assert_eq!(info.title, "Тишина");

        let picture = root.join("cover.png");
        std::fs::write(&picture, b"\x89PNG\r\n\x1a\nrest").unwrap();
        let edited = state
            .edit(
                id,
                Edit {
                    title: "Новое имя".into(),
                    artist: "Я".into(),
                    cover: CoverEdit::Image {
                        path: picture.to_string_lossy().into_owned(),
                    },
                    write_tags: true,
                    ..Edit::default()
                },
            )
            .unwrap();
        assert!(
            !edited.written,
            "a WAV copy keeps its edits in the app only"
        );
        assert!(state.cover(id).is_some_and(|(_, mime)| mime == "image/png"));
        let listed = state.list().unwrap();
        let shown = listed.iter().find(|track| track.id == id).unwrap();
        assert_eq!(shown.title, "Новое имя");
        assert!(
            shown
                .artwork_url
                .as_deref()
                .is_some_and(|url| url.contains("?v="))
        );
        let from_file = state
            .edit(
                id,
                Edit {
                    title: "Новое имя".into(),
                    cover: CoverEdit::FromFile,
                    ..Edit::default()
                },
            )
            .unwrap();
        assert!(from_file.no_cover_in_file);
        assert!(state.cover(id).is_none());
        // A picture cropped in the window, and how the file is played: kept beside it.
        let cropped = base64::engine::general_purpose::STANDARD.encode(b"\x89PNG\r\n\x1a\ncrop");
        state
            .edit(
                id,
                Edit {
                    title: "Новое имя".into(),
                    cover: CoverEdit::Data { data: cropped },
                    sound: Some(SoundEdit {
                        gain_db: -4.5,
                        fade_in: 0.05,
                        ..SoundEdit::default()
                    }),
                    ..Edit::default()
                },
            )
            .unwrap();
        assert_eq!(
            state.cover_bytes(id, false).unwrap(),
            b"\x89PNG\r\n\x1a\ncrop"
        );
        assert!(state.cover_bytes(id, true).is_err(), "the file has none");
        assert_eq!(state.info(id).unwrap().sound.gain_db, -4.5);
        let sounds = state.sounds().unwrap();
        assert_eq!(sounds.len(), 1);
        assert_eq!(sounds[0].track_id, id);
        assert!(state.waveform(id).unwrap().seconds > 0.0);
        // Back to as the file is: nothing is kept.
        state
            .edit(
                id,
                Edit {
                    title: "Новое имя".into(),
                    sound: Some(SoundEdit::default()),
                    ..Edit::default()
                },
            )
            .unwrap();
        assert!(state.sounds().unwrap().is_empty());
        // Not a picture: refused, nothing changes.
        assert!(
            state
                .edit(
                    id,
                    Edit {
                        cover: CoverEdit::Image {
                            path: kept.to_string_lossy().into_owned()
                        },
                        ..Edit::default()
                    }
                )
                .is_err()
        );

        let summary = state.summary().unwrap();
        assert_eq!((summary.count, summary.copies), (2, 1));
        assert!(summary.copy_bytes > 0);

        assert_eq!(state.remove(vec![id, kept_id]).unwrap(), 2);
        assert!(!copy.exists(), "the app's copy goes");
        assert!(kept.is_file(), "the person's file stays");
        // Windows keeps the open database's files locked until the state goes; the
        // leftovers are only a temp folder, so tidying up must not fail the test.
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn writes_edits_into_an_mp3_copy_only() {
        let root = std::env::temp_dir().join(format!("cloudify-retag-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let data = root.join("data");
        std::fs::create_dir_all(data.join(MY_MUSIC)).unwrap();
        let state = LocalFilesState::new(SharedStash::open(&data), Some(&data));
        let copy = data.join(MY_MUSIC).join("a.mp3");
        std::fs::write(&copy, [0xFF, 0xFB, 0x90, 0x64]).unwrap();
        let track = local_track(LOCAL_BASE + 1, 1, "Вязки", sound::FileTags::default(), None);
        state.write_tags(&copy, &track).unwrap();
        let written = std::fs::read(&copy).unwrap();
        assert!(written.starts_with(b"ID3"));
        assert!(written.ends_with(&[0xFF, 0xFB, 0x90, 0x64]));
        assert!(!copy.with_extension("mp3.part").exists());
        // Windows keeps the open database's files locked until the state goes; the
        // leftovers are only a temp folder, so tidying up must not fail the test.
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn looks_through_folders_for_audio_only() {
        let folder = std::env::temp_dir().join(format!("cloudify-locals-{}", std::process::id()));
        std::fs::create_dir_all(folder.join("inner")).unwrap();
        std::fs::write(folder.join("a.mp3"), b"").unwrap();
        std::fs::write(folder.join("notes.txt"), b"").unwrap();
        std::fs::write(folder.join("inner").join("b.FLAC"), b"").unwrap();
        let mut found = Vec::new();
        collect(&folder, 0, &mut found);
        let names: Vec<String> = found
            .iter()
            .map(|p| p.file_name().unwrap().to_string_lossy().into_owned())
            .collect();
        assert_eq!(names, ["a.mp3", "b.FLAC"]);
        std::fs::remove_dir_all(folder).unwrap();
    }
}
