use std::path::Path;

use rusqlite::{Connection, OptionalExtension, Row, params};
use serde_json::Value;

use crate::error::{Error, Result};

/// Raised with a step in `migrate` when the tables change in a way an older
/// version could not read.
const SCHEMA_VERSION: i32 = 7;

/// Lyrics looked up on LRCLIB, and lookups that found nothing (asked again later).
const SCHEMA_V2: &str = "
CREATE TABLE lyrics (
    track_id INTEGER PRIMARY KEY,
    found    TEXT,
    asked_at INTEGER NOT NULL
) STRICT;
";

/// The library as it last came from SoundCloud (likes, playlists, followings),
/// so it reads — and is searched — without a network.
const SCHEMA_V3: &str = "
CREATE TABLE mirror (
    key      TEXT PRIMARY KEY,
    json     TEXT NOT NULL,
    saved_at INTEGER NOT NULL
) STRICT;
";

/// The person's own files in the library: where each is, and the track it is shown as.
const SCHEMA_V4: &str = "
CREATE TABLE locals (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    path     TEXT NOT NULL UNIQUE,
    track    TEXT NOT NULL,
    added_at INTEGER NOT NULL
) STRICT;
";

/// An own file the app keeps a copy of: `path` is then the copy in the app's
/// own folder, and `origin` where it was copied from (`NULL`: the file is only
/// remembered where it lies).
const SCHEMA_V5: &str = "
ALTER TABLE locals ADD COLUMN origin TEXT;
CREATE INDEX locals_by_origin ON locals (origin);
";

/// How an own file is played: where it starts and ends, its fades and its
/// gain, as JSON the app hands in (`NULL`: as the file is). Never written into
/// the file itself.
const SCHEMA_V6: &str = "
ALTER TABLE locals ADD COLUMN sound TEXT;
";

/// The originals of re-uploads the catalogs named, and lookups that found
/// nothing (asked again later).
const SCHEMA_V7: &str = "
CREATE TABLE originals (
    track_id INTEGER PRIMARY KEY,
    found    TEXT,
    asked_at INTEGER NOT NULL
) STRICT;
";

const SCHEMA_V1: &str = "
CREATE TABLE downloads (
    track_id INTEGER PRIMARY KEY,
    file     TEXT NOT NULL,
    format   TEXT NOT NULL,
    bytes    INTEGER NOT NULL,
    seconds  REAL NOT NULL,
    added_at INTEGER NOT NULL,
    track    TEXT NOT NULL
) STRICT;

CREATE INDEX downloads_by_time ON downloads (added_at);

CREATE TABLE jobs (
    track_id INTEGER PRIMARY KEY,
    track    TEXT NOT NULL,
    added_at INTEGER NOT NULL,
    paused   INTEGER NOT NULL DEFAULT 0,
    progress TEXT
) STRICT;

CREATE TABLE sounds (
    track_id    INTEGER PRIMARY KEY,
    version     INTEGER NOT NULL,
    profile     TEXT NOT NULL,
    measured_at INTEGER NOT NULL
) STRICT;
";

/// A saved track.
#[derive(Debug, Clone, PartialEq)]
pub struct Download {
    pub track_id: u64,
    /// The file's name inside the downloads folder.
    pub file: String,
    /// `m4a` or `mp3`.
    pub format: String,
    pub bytes: u64,
    pub seconds: f64,
    /// Milliseconds since 1970, UTC.
    pub added_at: i64,
    /// The track as the app showed it when it was saved.
    pub track: Value,
}

/// A download not finished yet.
#[derive(Debug, Clone, PartialEq)]
pub struct Job {
    pub track_id: u64,
    pub track: Value,
    pub added_at: i64,
    pub paused: bool,
    /// Where it stopped, in the downloader's own words (JSON); `None` before it starts.
    pub progress: Option<String>,
}

/// What a track sounds like, as the analyser that measured it wrote it.
#[derive(Debug, Clone, PartialEq)]
pub struct StoredSound {
    pub track_id: u64,
    /// The analyser's version: an older one's answer is measured again.
    pub version: u32,
    pub profile: Value,
    pub measured_at: i64,
}

pub struct Stash {
    pub(crate) conn: Connection,
}

impl Stash {
    /// Opens the file, creating it (and its folder) the first time.
    pub fn open(path: &Path) -> Result<Self> {
        if let Some(folder) = path.parent() {
            std::fs::create_dir_all(folder)?;
        }
        Self::prepare(Connection::open(path)?)
    }

    /// A stash that lives only in memory, for tests.
    pub fn in_memory() -> Result<Self> {
        Self::prepare(Connection::open_in_memory()?)
    }

    fn prepare(conn: Connection) -> Result<Self> {
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        conn.busy_timeout(std::time::Duration::from_secs(5))?;
        let mut stash = Self { conn };
        stash.migrate()?;
        Ok(stash)
    }

    fn migrate(&mut self) -> Result<()> {
        let version: i32 = self
            .conn
            .pragma_query_value(None, "user_version", |row| row.get(0))?;
        if version > SCHEMA_VERSION {
            return Err(Error::Newer(version));
        }
        if version < 1 {
            let tx = self.conn.transaction()?;
            tx.execute_batch(SCHEMA_V1)?;
            tx.pragma_update(None, "user_version", 1)?;
            tx.commit()?;
        }
        if version < 2 {
            let tx = self.conn.transaction()?;
            tx.execute_batch(SCHEMA_V2)?;
            tx.pragma_update(None, "user_version", 2)?;
            tx.commit()?;
        }
        if version < 3 {
            let tx = self.conn.transaction()?;
            tx.execute_batch(SCHEMA_V3)?;
            tx.pragma_update(None, "user_version", 3)?;
            tx.commit()?;
        }
        if version < 4 {
            let tx = self.conn.transaction()?;
            tx.execute_batch(SCHEMA_V4)?;
            tx.pragma_update(None, "user_version", 4)?;
            tx.commit()?;
        }
        if version < 5 {
            let tx = self.conn.transaction()?;
            tx.execute_batch(SCHEMA_V5)?;
            tx.pragma_update(None, "user_version", 5)?;
            tx.commit()?;
        }
        if version < 6 {
            let tx = self.conn.transaction()?;
            tx.execute_batch(SCHEMA_V6)?;
            tx.pragma_update(None, "user_version", 6)?;
            tx.commit()?;
        }
        if version < 7 {
            let tx = self.conn.transaction()?;
            tx.execute_batch(SCHEMA_V7)?;
            tx.pragma_update(None, "user_version", 7)?;
            tx.commit()?;
        }
        Ok(())
    }

    // Downloads -----------------------------------------------------------

    /// Every saved track, newest first.
    pub fn downloads(&self) -> Result<Vec<Download>> {
        let mut statement = self.conn.prepare(
            "SELECT track_id, file, format, bytes, seconds, added_at, track
             FROM downloads ORDER BY added_at DESC, track_id DESC",
        )?;
        let rows = statement.query_map([], download_row)?;
        rows.map(|row| row?.finish()).collect()
    }

    pub fn download(&self, track_id: u64) -> Result<Option<Download>> {
        self.conn
            .query_row(
                "SELECT track_id, file, format, bytes, seconds, added_at, track
                 FROM downloads WHERE track_id = ?1",
                [id(track_id)],
                download_row,
            )
            .optional()?
            .map(RawDownload::finish)
            .transpose()
    }

    /// Files a finished download and lets go of its job, in one step.
    pub fn save_download(&mut self, download: &Download) -> Result<()> {
        let tx = self.conn.transaction()?;
        tx.execute(
            "INSERT INTO downloads (track_id, file, format, bytes, seconds, added_at, track)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT (track_id) DO UPDATE SET
                file = excluded.file, format = excluded.format, bytes = excluded.bytes,
                seconds = excluded.seconds, added_at = excluded.added_at, track = excluded.track",
            params![
                id(download.track_id),
                download.file,
                download.format,
                download.bytes as i64,
                download.seconds,
                download.added_at,
                download.track.to_string(),
            ],
        )?;
        tx.execute(
            "DELETE FROM jobs WHERE track_id = ?1",
            [id(download.track_id)],
        )?;
        tx.commit()?;
        Ok(())
    }

    /// Takes a saved track out of the list; the caller deletes its file.
    pub fn forget_download(&mut self, track_id: u64) -> Result<Option<Download>> {
        let found = self.download(track_id)?;
        if found.is_some() {
            self.conn
                .execute("DELETE FROM downloads WHERE track_id = ?1", [id(track_id)])?;
        }
        Ok(found)
    }

    /// How many tracks are saved and how many bytes they take.
    pub fn downloads_size(&self) -> Result<(u64, u64)> {
        let (count, bytes): (i64, i64) = self.conn.query_row(
            "SELECT COUNT(*), COALESCE(SUM(bytes), 0) FROM downloads",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )?;
        Ok((count as u64, bytes as u64))
    }

    // Jobs ----------------------------------------------------------------

    /// Downloads not finished yet, in the order they were asked for.
    pub fn jobs(&self) -> Result<Vec<Job>> {
        let mut statement = self.conn.prepare(
            "SELECT track_id, track, added_at, paused, progress
             FROM jobs ORDER BY added_at, track_id",
        )?;
        let rows = statement.query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, i64>(2)?,
                row.get::<_, i64>(3)?,
                row.get::<_, Option<String>>(4)?,
            ))
        })?;
        rows.map(|row| {
            let (track_id, track, added_at, paused, progress) = row?;
            Ok(Job {
                track_id: track_id as u64,
                track: serde_json::from_str(&track)?,
                added_at,
                paused: paused != 0,
                progress,
            })
        })
        .collect()
    }

    /// Adds a job, or refreshes the one already there (keeping its place).
    pub fn save_job(&mut self, job: &Job) -> Result<()> {
        self.conn.execute(
            "INSERT INTO jobs (track_id, track, added_at, paused, progress)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT (track_id) DO UPDATE SET
                track = excluded.track, paused = excluded.paused, progress = excluded.progress",
            params![
                id(job.track_id),
                job.track.to_string(),
                job.added_at,
                i64::from(job.paused),
                job.progress,
            ],
        )?;
        Ok(())
    }

    /// Where a job stopped, and whether it waits for a press to go on.
    pub fn set_job_progress(
        &mut self,
        track_id: u64,
        progress: Option<&str>,
        paused: bool,
    ) -> Result<()> {
        self.conn.execute(
            "UPDATE jobs SET progress = ?2, paused = ?3 WHERE track_id = ?1",
            params![id(track_id), progress, i64::from(paused)],
        )?;
        Ok(())
    }

    pub fn forget_job(&mut self, track_id: u64) -> Result<()> {
        self.conn
            .execute("DELETE FROM jobs WHERE track_id = ?1", [id(track_id)])?;
        Ok(())
    }

    // Sounds --------------------------------------------------------------

    pub fn sound(&self, track_id: u64) -> Result<Option<StoredSound>> {
        Ok(self.sounds(&[track_id])?.into_iter().next())
    }

    /// What is known of these tracks' sound (tracks never measured are left out).
    pub fn sounds(&self, track_ids: &[u64]) -> Result<Vec<StoredSound>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT track_id, version, profile, measured_at FROM sounds WHERE track_id = ?1",
        )?;
        let mut found = Vec::new();
        for &track_id in track_ids {
            let row = statement
                .query_row([id(track_id)], |row| {
                    Ok((
                        row.get::<_, i64>(1)?,
                        row.get::<_, String>(2)?,
                        row.get::<_, i64>(3)?,
                    ))
                })
                .optional()?;
            if let Some((version, profile, measured_at)) = row {
                found.push(StoredSound {
                    track_id,
                    version: version as u32,
                    profile: serde_json::from_str(&profile)?,
                    measured_at,
                });
            }
        }
        Ok(found)
    }

    pub fn save_sound(&mut self, sound: &StoredSound) -> Result<()> {
        self.conn.execute(
            "INSERT INTO sounds (track_id, version, profile, measured_at) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT (track_id) DO UPDATE SET
                version = excluded.version, profile = excluded.profile,
                measured_at = excluded.measured_at",
            params![
                id(sound.track_id),
                i64::from(sound.version),
                sound.profile.to_string(),
                sound.measured_at,
            ],
        )?;
        Ok(())
    }

    /// How many tracks have their sound measured.
    pub fn sounds_count(&self) -> Result<u64> {
        let count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM sounds", [], |row| row.get(0))?;
        Ok(count as u64)
    }

    /// Forgets every measurement; returns how many there were.
    pub fn forget_sounds(&mut self) -> Result<u64> {
        Ok(self.conn.execute("DELETE FROM sounds", [])? as u64)
    }

    // Lyrics --------------------------------------------------------------

    /// What a lookup found (`None` inside: nothing), and when it asked; `None` if never asked.
    pub fn lyrics(&self, track_id: u64) -> Result<Option<(Option<Value>, i64)>> {
        let row = self
            .conn
            .query_row(
                "SELECT found, asked_at FROM lyrics WHERE track_id = ?1",
                [id(track_id)],
                |row| Ok((row.get::<_, Option<String>>(0)?, row.get::<_, i64>(1)?)),
            )
            .optional()?;
        row.map(|(found, asked_at)| {
            let found = found.map(|text| serde_json::from_str(&text)).transpose()?;
            Ok((found, asked_at))
        })
        .transpose()
    }

    pub fn save_lyrics(
        &mut self,
        track_id: u64,
        found: Option<&Value>,
        asked_at: i64,
    ) -> Result<()> {
        self.conn.execute(
            "INSERT INTO lyrics (track_id, found, asked_at) VALUES (?1, ?2, ?3)
             ON CONFLICT (track_id) DO UPDATE SET found = excluded.found, asked_at = excluded.asked_at",
            params![id(track_id), found.map(Value::to_string), asked_at],
        )?;
        Ok(())
    }

    /// Forgets every lookup; returns how many there were.
    pub fn forget_lyrics(&mut self) -> Result<u64> {
        Ok(self.conn.execute("DELETE FROM lyrics", [])? as u64)
    }

    // Originals of re-uploads -----------------------------------------------

    /// What a lookup found (`None` inside: nothing), and when it asked; `None` if never asked.
    pub fn original(&self, track_id: u64) -> Result<Option<(Option<Value>, i64)>> {
        let row = self
            .conn
            .query_row(
                "SELECT found, asked_at FROM originals WHERE track_id = ?1",
                [id(track_id)],
                |row| Ok((row.get::<_, Option<String>>(0)?, row.get::<_, i64>(1)?)),
            )
            .optional()?;
        row.map(|(found, asked_at)| {
            let found = found.map(|text| serde_json::from_str(&text)).transpose()?;
            Ok((found, asked_at))
        })
        .transpose()
    }

    pub fn save_original(
        &mut self,
        track_id: u64,
        found: Option<&Value>,
        asked_at: i64,
    ) -> Result<()> {
        self.conn.execute(
            "INSERT INTO originals (track_id, found, asked_at) VALUES (?1, ?2, ?3)
             ON CONFLICT (track_id) DO UPDATE SET found = excluded.found, asked_at = excluded.asked_at",
            params![id(track_id), found.map(Value::to_string), asked_at],
        )?;
        Ok(())
    }

    /// Forgets every lookup; returns how many there were.
    pub fn forget_originals(&mut self) -> Result<u64> {
        Ok(self.conn.execute("DELETE FROM originals", [])? as u64)
    }

    // The person's own files -----------------------------------------------

    /// Takes a file in; `None` when it is in already. The id is the row's own.
    pub fn add_local(&mut self, path: &str, added_at: i64) -> Result<Option<i64>> {
        self.add_local_from(path, None, added_at)
    }

    /// Takes a file in, saying where it was copied from when `path` is the
    /// app's own copy; `None` when it is in already.
    pub fn add_local_from(
        &mut self,
        path: &str,
        origin: Option<&str>,
        added_at: i64,
    ) -> Result<Option<i64>> {
        let added = self.conn.execute(
            "INSERT INTO locals (path, origin, track, added_at) VALUES (?1, ?2, '{}', ?3)
             ON CONFLICT (path) DO NOTHING",
            params![path, origin, added_at],
        )?;
        Ok((added == 1).then(|| self.conn.last_insert_rowid()))
    }

    /// Whether a file is in already: remembered where it lies, or copied from there.
    pub fn local_known(&self, path: &str) -> Result<bool> {
        Ok(self
            .conn
            .query_row(
                "SELECT 1 FROM locals WHERE path = ?1 OR origin = ?1 LIMIT 1",
                [path],
                |_| Ok(()),
            )
            .optional()?
            .is_some())
    }

    /// One own file: where it is, where it was copied from (if it is the app's copy), its track.
    pub fn local(&self, id: i64) -> Result<Option<(String, Option<String>, Value)>> {
        let row = self
            .conn
            .query_row(
                "SELECT path, origin, track FROM locals WHERE id = ?1",
                [id],
                |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, Option<String>>(1)?,
                        row.get::<_, String>(2)?,
                    ))
                },
            )
            .optional()?;
        row.map(|(path, origin, track)| Ok((path, origin, serde_json::from_str(&track)?)))
            .transpose()
    }

    /// How many own files are the app's own copies.
    pub fn local_copies_count(&self) -> Result<u64> {
        let count: i64 = self.conn.query_row(
            "SELECT COUNT(*) FROM locals WHERE origin IS NOT NULL",
            [],
            |row| row.get(0),
        )?;
        Ok(count as u64)
    }

    /// The track a file is shown as, once its tags are read.
    pub fn set_local_track(&mut self, id: i64, track: &Value) -> Result<()> {
        self.conn.execute(
            "UPDATE locals SET track = ?2 WHERE id = ?1",
            params![id, track.to_string()],
        )?;
        Ok(())
    }

    /// How an own file is played (its trim, fades and gain); `None` when as the file is.
    pub fn local_sound(&self, id: i64) -> Result<Option<Value>> {
        let sound = self
            .conn
            .query_row("SELECT sound FROM locals WHERE id = ?1", [id], |row| {
                row.get::<_, Option<String>>(0)
            })
            .optional()?
            .flatten();
        sound
            .map(|sound| Ok(serde_json::from_str(&sound)?))
            .transpose()
    }

    /// Sets how an own file is played; `None` plays it as the file is.
    pub fn set_local_sound(&mut self, id: i64, sound: Option<&Value>) -> Result<()> {
        self.conn.execute(
            "UPDATE locals SET sound = ?2 WHERE id = ?1",
            params![id, sound.map(Value::to_string)],
        )?;
        Ok(())
    }

    /// Every own file played otherwise than as the file is: id and how.
    pub fn local_sounds(&self) -> Result<Vec<(i64, Value)>> {
        let mut statement = self
            .conn
            .prepare("SELECT id, sound FROM locals WHERE sound IS NOT NULL ORDER BY id")?;
        let rows = statement.query_map([], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
        })?;
        rows.map(|row| {
            let (id, sound) = row?;
            Ok((id, serde_json::from_str(&sound)?))
        })
        .collect()
    }

    /// Every own file, newest first: id, path, track.
    pub fn locals(&self) -> Result<Vec<(i64, String, Value)>> {
        let mut statement = self
            .conn
            .prepare("SELECT id, path, track FROM locals ORDER BY added_at DESC, id DESC")?;
        let rows = statement.query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
            ))
        })?;
        rows.map(|row| {
            let (id, path, track) = row?;
            Ok((id, path, serde_json::from_str(&track)?))
        })
        .collect()
    }

    pub fn local_path(&self, id: i64) -> Result<Option<String>> {
        Ok(self
            .conn
            .query_row("SELECT path FROM locals WHERE id = ?1", [id], |row| {
                row.get(0)
            })
            .optional()?)
    }

    /// Lets files go from the library (the files themselves stay where they are).
    pub fn remove_locals(&mut self, ids: &[i64]) -> Result<u64> {
        let mut removed = 0;
        for id in ids {
            removed += self
                .conn
                .execute("DELETE FROM locals WHERE id = ?1", [id])? as u64;
        }
        Ok(removed)
    }

    // The library's mirror ------------------------------------------------

    /// What was kept under these keys, with when; keys never kept are left out.
    pub fn mirror(&self, keys: &[String]) -> Result<Vec<(String, Value, i64)>> {
        let mut statement = self
            .conn
            .prepare_cached("SELECT json, saved_at FROM mirror WHERE key = ?1")?;
        let mut found = Vec::new();
        for key in keys {
            let row = statement
                .query_row([key], |row| {
                    Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?))
                })
                .optional()?;
            if let Some((json, saved_at)) = row {
                found.push((key.clone(), serde_json::from_str(&json)?, saved_at));
            }
        }
        Ok(found)
    }

    pub fn keep_mirror(&mut self, key: &str, value: &Value, saved_at: i64) -> Result<()> {
        self.conn.execute(
            "INSERT INTO mirror (key, json, saved_at) VALUES (?1, ?2, ?3)
             ON CONFLICT (key) DO UPDATE SET json = excluded.json, saved_at = excluded.saved_at",
            params![key, value.to_string(), saved_at],
        )?;
        Ok(())
    }

    /// How many lists the mirror keeps, and how many bytes of JSON they take.
    pub fn mirror_size(&self) -> Result<(u64, u64)> {
        let (count, bytes): (i64, i64) = self.conn.query_row(
            "SELECT COUNT(*), COALESCE(SUM(LENGTH(json)), 0) FROM mirror",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )?;
        Ok((count as u64, bytes as u64))
    }

    /// How many own files are in the library.
    pub fn locals_count(&self) -> Result<u64> {
        let count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM locals", [], |row| row.get(0))?;
        Ok(count as u64)
    }

    /// Forgets the whole mirror (another account signed in, or asked to).
    pub fn forget_mirror(&mut self) -> Result<u64> {
        Ok(self.conn.execute("DELETE FROM mirror", [])? as u64)
    }

    /// How many lookups are kept, and how many found lyrics.
    pub fn lyrics_count(&self) -> Result<(u64, u64)> {
        let (all, found): (i64, i64) =
            self.conn
                .query_row("SELECT COUNT(*), COUNT(found) FROM lyrics", [], |row| {
                    Ok((row.get(0)?, row.get(1)?))
                })?;
        Ok((all as u64, found as u64))
    }
}

/// SQLite integers are signed; track ids fit with room to spare.
fn id(track_id: u64) -> i64 {
    track_id as i64
}

struct RawDownload {
    track_id: i64,
    file: String,
    format: String,
    bytes: i64,
    seconds: f64,
    added_at: i64,
    track: String,
}

impl RawDownload {
    fn finish(self) -> Result<Download> {
        Ok(Download {
            track_id: self.track_id as u64,
            file: self.file,
            format: self.format,
            bytes: self.bytes as u64,
            seconds: self.seconds,
            added_at: self.added_at,
            track: serde_json::from_str(&self.track)?,
        })
    }
}

fn download_row(row: &Row<'_>) -> rusqlite::Result<RawDownload> {
    Ok(RawDownload {
        track_id: row.get(0)?,
        file: row.get(1)?,
        format: row.get(2)?,
        bytes: row.get(3)?,
        seconds: row.get(4)?,
        added_at: row.get(5)?,
        track: row.get(6)?,
    })
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn download(track_id: u64, added_at: i64) -> Download {
        Download {
            track_id,
            file: format!("{track_id}.m4a"),
            format: "m4a".into(),
            bytes: 1000 + track_id,
            seconds: 180.5,
            added_at,
            track: json!({ "id": track_id, "title": "Вязки" }),
        }
    }

    fn job(track_id: u64, added_at: i64) -> Job {
        Job {
            track_id,
            track: json!({ "id": track_id }),
            added_at,
            paused: false,
            progress: None,
        }
    }

    #[test]
    fn keeps_downloads_newest_first_and_counts_them() {
        let mut stash = Stash::in_memory().unwrap();
        stash.save_download(&download(1, 10)).unwrap();
        stash.save_download(&download(2, 30)).unwrap();
        stash.save_download(&download(3, 20)).unwrap();
        let ids: Vec<u64> = stash
            .downloads()
            .unwrap()
            .iter()
            .map(|d| d.track_id)
            .collect();
        assert_eq!(ids, [2, 3, 1]);
        assert_eq!(stash.downloads_size().unwrap(), (3, 3006));
        assert_eq!(stash.download(3).unwrap(), Some(download(3, 20)));
        assert_eq!(stash.forget_download(3).unwrap(), Some(download(3, 20)));
        assert_eq!(stash.forget_download(3).unwrap(), None);
        assert_eq!(stash.downloads_size().unwrap(), (2, 2003));
    }

    #[test]
    fn a_finished_download_lets_go_of_its_job() {
        let mut stash = Stash::in_memory().unwrap();
        stash.save_job(&job(5, 1)).unwrap();
        stash.save_job(&job(4, 2)).unwrap();
        stash
            .set_job_progress(5, Some("{\"segments\":3}"), true)
            .unwrap();
        let jobs = stash.jobs().unwrap();
        assert_eq!(jobs.iter().map(|j| j.track_id).collect::<Vec<_>>(), [5, 4]);
        assert!(jobs[0].paused);
        assert_eq!(jobs[0].progress.as_deref(), Some("{\"segments\":3}"));
        // Asking again keeps its place in the queue.
        stash.save_job(&job(5, 99)).unwrap();
        assert_eq!(stash.jobs().unwrap()[0].track_id, 5);
        stash.save_download(&download(5, 3)).unwrap();
        assert_eq!(stash.jobs().unwrap().len(), 1);
        stash.forget_job(4).unwrap();
        assert!(stash.jobs().unwrap().is_empty());
    }

    #[test]
    fn remembers_sounds() {
        let mut stash = Stash::in_memory().unwrap();
        let sound = StoredSound {
            track_id: 7,
            version: 1,
            profile: json!({ "lufs": -9.5, "bpm": 128.0 }),
            measured_at: 5,
        };
        stash.save_sound(&sound).unwrap();
        assert_eq!(stash.sound(7).unwrap(), Some(sound.clone()));
        assert_eq!(stash.sounds(&[1, 7, 8]).unwrap(), [sound]);
        assert_eq!(stash.sounds_count().unwrap(), 1);
        assert_eq!(stash.forget_sounds().unwrap(), 1);
        assert_eq!(stash.sound(7).unwrap(), None);
    }

    #[test]
    fn remembers_originals_and_lookups_that_found_nothing() {
        let mut stash = Stash::in_memory().unwrap();
        assert_eq!(stash.original(1).unwrap(), None);
        stash
            .save_original(1, Some(&json!({ "artist": "Баста" })), 10)
            .unwrap();
        stash.save_original(2, None, 20).unwrap();
        assert_eq!(
            stash.original(1).unwrap(),
            Some((Some(json!({ "artist": "Баста" })), 10))
        );
        assert_eq!(stash.original(2).unwrap(), Some((None, 20)));
        assert_eq!(stash.forget_originals().unwrap(), 2);
        assert_eq!(stash.original(1).unwrap(), None);
    }

    #[test]
    fn remembers_lyrics_and_lookups_that_found_nothing() {
        let mut stash = Stash::in_memory().unwrap();
        assert_eq!(stash.lyrics(1).unwrap(), None);
        stash
            .save_lyrics(1, Some(&json!({ "plain": "строка" })), 10)
            .unwrap();
        stash.save_lyrics(2, None, 20).unwrap();
        assert_eq!(
            stash.lyrics(1).unwrap(),
            Some((Some(json!({ "plain": "строка" })), 10))
        );
        assert_eq!(stash.lyrics(2).unwrap(), Some((None, 20)));
        assert_eq!(stash.lyrics_count().unwrap(), (2, 1));
        assert_eq!(stash.forget_lyrics().unwrap(), 2);
    }

    #[test]
    fn keeps_own_files_once_each() {
        let mut stash = Stash::in_memory().unwrap();
        let first = stash.add_local("/music/a.mp3", 1).unwrap().unwrap();
        assert_eq!(stash.add_local("/music/a.mp3", 2).unwrap(), None);
        let second = stash.add_local("/music/b.flac", 3).unwrap().unwrap();
        stash
            .set_local_track(first, &json!({ "title": "a" }))
            .unwrap();
        let all = stash.locals().unwrap();
        assert_eq!(
            all.iter().map(|(id, _, _)| *id).collect::<Vec<_>>(),
            [second, first]
        );
        assert_eq!(all[1].2, json!({ "title": "a" }));
        assert_eq!(
            stash.local_path(second).unwrap().as_deref(),
            Some("/music/b.flac")
        );
        assert_eq!(stash.remove_locals(&[first, 99]).unwrap(), 1);
        assert_eq!(stash.locals().unwrap().len(), 1);
    }

    #[test]
    fn remembers_how_an_own_file_is_played() {
        let mut stash = Stash::in_memory().unwrap();
        let first = stash.add_local("/music/a.mp3", 1).unwrap().unwrap();
        let second = stash.add_local("/music/b.mp3", 2).unwrap().unwrap();
        assert_eq!(stash.local_sound(first).unwrap(), None);
        let cut = json!({ "start": 1.5, "end": null, "gainDb": -3.0 });
        stash.set_local_sound(second, Some(&cut)).unwrap();
        assert_eq!(stash.local_sound(second).unwrap(), Some(cut.clone()));
        assert_eq!(stash.local_sounds().unwrap(), [(second, cut)]);
        stash.set_local_sound(second, None).unwrap();
        assert!(stash.local_sounds().unwrap().is_empty());
        assert_eq!(stash.local_sound(99).unwrap(), None);
    }

    #[test]
    fn knows_copies_by_where_they_came_from() {
        let mut stash = Stash::in_memory().unwrap();
        let copy = stash
            .add_local_from("/app/my-music/a.mp3", Some("/music/a.mp3"), 1)
            .unwrap()
            .unwrap();
        stash.add_local("/music/b.mp3", 2).unwrap().unwrap();
        assert!(stash.local_known("/music/a.mp3").unwrap());
        assert!(stash.local_known("/app/my-music/a.mp3").unwrap());
        assert!(stash.local_known("/music/b.mp3").unwrap());
        assert!(!stash.local_known("/music/c.mp3").unwrap());
        assert_eq!(stash.local_copies_count().unwrap(), 1);
        let (path, origin, _) = stash.local(copy).unwrap().unwrap();
        assert_eq!(path, "/app/my-music/a.mp3");
        assert_eq!(origin.as_deref(), Some("/music/a.mp3"));
        assert_eq!(stash.local(99).unwrap(), None);
    }

    #[test]
    fn mirrors_the_library() {
        let mut stash = Stash::in_memory().unwrap();
        stash
            .keep_mirror("likes", &json!({ "pages": [1, 2] }), 5)
            .unwrap();
        stash
            .keep_mirror("likes", &json!({ "pages": [3] }), 6)
            .unwrap();
        let found = stash.mirror(&["likes".into(), "never".into()]).unwrap();
        assert_eq!(found, [("likes".to_owned(), json!({ "pages": [3] }), 6)]);
        assert_eq!(stash.forget_mirror().unwrap(), 1);
        assert!(stash.mirror(&["likes".into()]).unwrap().is_empty());
    }

    #[test]
    fn a_newer_file_is_left_alone() {
        let folder = std::env::temp_dir().join(format!("stash-test-{}", std::process::id()));
        let path = folder.join("stash.sqlite3");
        drop(Stash::open(&path).unwrap());
        Connection::open(&path)
            .unwrap()
            .pragma_update(None, "user_version", 99)
            .unwrap();
        assert!(matches!(Stash::open(&path), Err(Error::Newer(99))));
        std::fs::remove_dir_all(folder).unwrap();
    }
}
