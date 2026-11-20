//! The person's own files in the library: mp3, m4a, flac, wav, ogg from
//! disk, never uploaded anywhere. Each is listed in the stash with the track
//! it is shown as (read from the file's own tags, its cover saved beside the
//! app's data), and played through the app's `cloudify:` protocol like a
//! saved track. Letting a file go from the library never touches the file.

use std::path::{Path, PathBuf};

use serde::Serialize;
use sound::{AUDIO_EXTENSIONS, read_file};
use soundcloud::{Monetization, Policy, Track, TrackAccess, User};

use crate::downloads::now_ms;
use crate::error::{CommandError, CommandResult};
use crate::stash_file::SharedStash;

/// Own files' track ids start here, far above any SoundCloud id (and within
/// what JavaScript counts exactly).
pub const LOCAL_BASE: u64 = 1_000_000_000_000_000;
/// The folder for own files' covers, inside the app's data folder.
pub const COVERS: &str = "local-covers";
/// A folder is looked through this deep, and for at most this many files.
const MAX_DEPTH: usize = 8;
const MAX_FILES: usize = 10_000;

/// What became of a request to add files. Mirrored by `LocalAdded`.
#[derive(Debug, Default, Serialize)]
pub struct Added {
    pub added: Vec<Track>,
    /// In the library already.
    pub already: u32,
    /// Could not be read as audio.
    pub unreadable: Vec<String>,
}

pub struct LocalFilesState {
    stash: Result<SharedStash, String>,
    covers: PathBuf,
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

impl LocalFilesState {
    pub fn new(stash: Result<SharedStash, String>, data: Option<&Path>) -> Self {
        Self {
            stash,
            covers: data.map(|data| data.join(COVERS)).unwrap_or_default(),
        }
    }

    fn stash(&self) -> CommandResult<&SharedStash> {
        self.stash
            .as_ref()
            .map_err(|reason| CommandError::Storage(reason.clone()))
    }

    /// Every own file, as tracks, newest first.
    pub fn list(&self) -> CommandResult<Vec<Track>> {
        let rows = self
            .stash()?
            .lock()
            .locals()
            .map_err(|error| CommandError::Storage(error.to_string()))?;
        Ok(rows
            .into_iter()
            .filter_map(|(_, _, track)| serde_json::from_value(track).ok())
            .collect())
    }

    /// Takes files (and every audio file in folders) into the library.
    pub fn add(&self, paths: Vec<PathBuf>) -> CommandResult<Added> {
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
            let tags = match read_file(&path) {
                Ok(tags) => tags,
                Err(_) => {
                    added.unreadable.push(text);
                    continue;
                }
            };
            let Some(row) = stash
                .lock()
                .add_local(&text, now_ms())
                .map_err(|error| CommandError::Storage(error.to_string()))?
            else {
                added.already += 1;
                continue;
            };
            let id = LOCAL_BASE + row as u64;
            let cover = tags.cover.as_ref().and_then(|cover| {
                let name = format!(
                    "{id}.{}",
                    if cover.mime() == "image/png" {
                        "png"
                    } else {
                        "jpg"
                    }
                );
                std::fs::create_dir_all(&self.covers).ok()?;
                std::fs::write(self.covers.join(&name), &cover.bytes).ok()?;
                Some(protocol_url(&format!("local-cover/{id}")))
            });
            let stem = path
                .file_stem()
                .map(|stem| stem.to_string_lossy().into_owned())
                .unwrap_or_else(|| text.clone());
            let track = local_track(id, row, &stem, tags, cover);
            let value = serde_json::to_value(&track)
                .map_err(|error| CommandError::Storage(error.to_string()))?;
            stash
                .lock()
                .set_local_track(row, &value)
                .map_err(|error| CommandError::Storage(error.to_string()))?;
            added.added.push(track);
        }
        Ok(added)
    }

    /// Lets files go from the library; the files themselves stay where they are.
    pub fn remove(&self, ids: Vec<u64>) -> CommandResult<u64> {
        let rows: Vec<i64> = ids
            .iter()
            .filter(|id| is_local(**id))
            .map(|id| (id - LOCAL_BASE) as i64)
            .collect();
        for id in &ids {
            for extension in ["jpg", "png"] {
                let _ = std::fs::remove_file(self.covers.join(format!("{id}.{extension}")));
            }
        }
        self.stash()?
            .lock()
            .remove_locals(&rows)
            .map_err(|error| CommandError::Storage(error.to_string()))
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

/// An own file as a track: its tags, or its file name where it has none.
/// Without an artist tag the artist has no name: the window shows one in the
/// language chosen there (and a file stored before reads `Свой файл`).
fn local_track(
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
        user: Some(User {
            id: 0,
            urn: "local:artist".into(),
            username: artist,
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
        }),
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
