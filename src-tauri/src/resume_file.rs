//! Where the player stopped, kept for the next run: the queue and the place in
//! it, as two JSON files in the app's data folder (`resume/`) and nowhere else.
//!
//! The frontend owns their shape and checks it when it reads them back; here
//! they are only kept. The queue is written when it changes, the place often,
//! so a long queue is not written again every few seconds. Each file is
//! written whole or not at all: a new file next to it, then renamed over it,
//! so quitting in the middle of a write leaves the last whole one.

use std::fs;
use std::io::{self, ErrorKind};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};
use serde_json::Value;

/// The folder inside the app's data folder.
pub const FOLDER: &str = "resume";

/// One of the two files. Mirrored by `ResumePart` in `src/api/resume.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Part {
    /// The queue itself: its tracks, where it came from, its order.
    Queue,
    /// Where in the queue: which track and which second.
    Place,
}

impl Part {
    fn file_name(self) -> &'static str {
        match self {
            Self::Queue => "queue.json",
            Self::Place => "place.json",
        }
    }
}

/// Both parts as they were kept; `None` for one that is missing or is not
/// JSON. Mirrored by `KeptResume` in `src/api/resume.ts`.
#[derive(Debug, Default, PartialEq, Serialize)]
pub struct Kept {
    pub queue: Option<Value>,
    pub place: Option<Value>,
}

/// The folder the two files live in, or why there is none this run.
pub struct ResumeFiles(Result<PathBuf, String>);

impl ResumeFiles {
    pub fn at(folder: PathBuf) -> Self {
        Self(Ok(folder))
    }

    /// No folder this run, and why: the player simply starts empty next time.
    pub fn unavailable(reason: impl Into<String>) -> Self {
        Self(Err(reason.into()))
    }

    pub fn folder(&self) -> Result<PathBuf, String> {
        self.0.clone()
    }
}

/// Reads both files.
pub fn read(folder: &Path) -> io::Result<Kept> {
    Ok(Kept {
        queue: read_part(&folder.join(Part::Queue.file_name()))?,
        place: read_part(&folder.join(Part::Place.file_name()))?,
    })
}

fn read_part(path: &Path) -> io::Result<Option<Value>> {
    let bytes = match fs::read(path) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error),
    };
    // Not JSON (cut short when the whole computer went down): as good as none,
    // and the next write replaces it.
    Ok(serde_json::from_slice(&bytes).ok())
}

/// Every write gets a file of its own to fill before it takes the real name,
/// so two windows of the app (or two writes of one) never fill the same one.
static NEXT_WRITE: AtomicU64 = AtomicU64::new(0);

/// Writes one part whole, in place of what it held.
pub fn keep(folder: &Path, part: Part, value: &Value) -> io::Result<()> {
    fs::create_dir_all(folder)?;
    let bytes = serde_json::to_vec(value)?;
    let target = folder.join(part.file_name());
    let draft = folder.join(format!(
        "{}.{}-{}.tmp",
        part.file_name(),
        std::process::id(),
        NEXT_WRITE.fetch_add(1, Ordering::Relaxed)
    ));
    let written = fs::write(&draft, bytes).and_then(|()| fs::rename(&draft, &target));
    if written.is_err() {
        let _ = fs::remove_file(&draft);
    }
    written
}

/// Forgets both parts (and anything a crash left behind next to them).
pub fn forget(folder: &Path) -> io::Result<()> {
    match fs::remove_dir_all(folder) {
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(()),
        done => done,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    /// A folder of its own for one test, gone when it ends.
    struct Scratch(PathBuf);

    impl Scratch {
        fn new(name: &str) -> Self {
            let folder = std::env::temp_dir()
                .join(format!("cloudify-resume-{}-{name}", std::process::id()))
                .join(FOLDER);
            let _ = fs::remove_dir_all(&folder);
            Self(folder)
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            if let Some(parent) = self.0.parent() {
                let _ = fs::remove_dir_all(parent);
            }
        }
    }

    fn files_in(folder: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(folder)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        names
    }

    #[test]
    fn nothing_kept_reads_as_nothing() {
        let scratch = Scratch::new("nothing");
        assert_eq!(read(&scratch.0).unwrap(), Kept::default());
    }

    #[test]
    fn keeps_both_parts_and_reads_them_back() {
        let scratch = Scratch::new("both");
        let queue =
            json!({ "version": 1, "tracks": [{ "id": 1, "title": "Кино — Группа крови" }] });
        let place = json!({ "version": 1, "index": 0, "position": 221.4 });
        keep(&scratch.0, Part::Queue, &queue).unwrap();
        keep(&scratch.0, Part::Place, &place).unwrap();
        assert_eq!(
            read(&scratch.0).unwrap(),
            Kept {
                queue: Some(queue),
                place: Some(place)
            }
        );
    }

    #[test]
    fn a_new_write_replaces_the_old_one_whole() {
        let scratch = Scratch::new("replace");
        keep(
            &scratch.0,
            Part::Place,
            &json!({ "position": 10, "heard": [0, 1, 2, 3] }),
        )
        .unwrap();
        keep(&scratch.0, Part::Place, &json!({ "position": 15 })).unwrap();
        assert_eq!(
            read(&scratch.0).unwrap().place,
            Some(json!({ "position": 15 }))
        );
        // No drafts are left next to the real file.
        assert_eq!(files_in(&scratch.0), ["place.json"]);
    }

    #[test]
    fn a_part_that_is_not_json_reads_as_nothing() {
        let scratch = Scratch::new("broken");
        keep(&scratch.0, Part::Place, &json!({ "position": 15 })).unwrap();
        fs::write(
            scratch.0.join("queue.json"),
            b"{\"version\":1,\"tracks\":[{\"id\"",
        )
        .unwrap();
        let kept = read(&scratch.0).unwrap();
        assert_eq!(kept.queue, None);
        assert_eq!(kept.place, Some(json!({ "position": 15 })));
    }

    #[test]
    fn forget_takes_everything_and_can_be_asked_twice() {
        let scratch = Scratch::new("forget");
        keep(&scratch.0, Part::Queue, &json!({ "id": "a" })).unwrap();
        keep(&scratch.0, Part::Place, &json!({ "queueId": "a" })).unwrap();
        // What a crash in the middle of a write would leave.
        fs::write(scratch.0.join("queue.json.1-0.tmp"), b"{").unwrap();
        forget(&scratch.0).unwrap();
        assert!(!scratch.0.exists());
        forget(&scratch.0).unwrap();
        assert_eq!(read(&scratch.0).unwrap(), Kept::default());
        // The next write makes the folder again.
        keep(&scratch.0, Part::Place, &json!({ "queueId": "b" })).unwrap();
        assert_eq!(
            read(&scratch.0).unwrap().place,
            Some(json!({ "queueId": "b" }))
        );
    }

    #[test]
    fn parts_are_named_as_the_frontend_names_them() {
        assert_eq!(
            serde_json::from_value::<Part>(json!("queue")).unwrap(),
            Part::Queue
        );
        assert_eq!(
            serde_json::from_value::<Part>(json!("place")).unwrap(),
            Part::Place
        );
        assert!(serde_json::from_value::<Part>(json!("everything")).is_err());
    }

    #[test]
    fn what_was_kept_reaches_the_frontend_in_its_shape() {
        let kept = Kept {
            queue: None,
            place: Some(json!({ "index": 2 })),
        };
        assert_eq!(
            serde_json::to_value(kept).unwrap(),
            json!({ "queue": null, "place": { "index": 2 } })
        );
    }
}
