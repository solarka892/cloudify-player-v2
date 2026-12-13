//! Prints of how tracks sound (a neural network's description of each), in
//! a file of their own (`prints.sqlite3`).
//!
//! Not a table in the stash: an older build refuses a stash with a newer
//! schema, and several builds share one data folder, so a new table there
//! would lock the older ones out of everything. A separate file only costs
//! the older builds the prints they never knew about.

use std::path::Path;

use rusqlite::{Connection, Row, params};

use crate::error::{Error, Result};

/// Raised with a step in `migrate` when the table changes in a way an older
/// version could not read.
const SCHEMA_VERSION: i32 = 1;

const SCHEMA_V1: &str = "
CREATE TABLE prints (
    track_id INTEGER PRIMARY KEY,
    by       TEXT NOT NULL,
    vector   BLOB NOT NULL,
    seconds  REAL,
    whole    INTEGER NOT NULL,
    twin     INTEGER,
    heard_at INTEGER NOT NULL
) STRICT;

CREATE INDEX prints_by ON prints (by);
";

/// One track's print, as the ear that heard it wrote it.
#[derive(Debug, Clone, PartialEq)]
pub struct StoredPrint {
    pub track_id: u64,
    /// Which model and which version of the listening wrote it (e.g.
    /// `clap-htsat-unfused.q8/1`): prints by another are not comparable.
    pub by: String,
    /// The print's numbers as little-endian bytes; the ear reads them.
    pub vector: Vec<u8>,
    /// The track's length, seconds, when known.
    pub seconds: Option<f64>,
    /// Heard from a saved file rather than a sample of the stream.
    pub whole: bool,
    /// The smallest track id among uploads of the same recording; `None` when alone.
    pub twin: Option<u64>,
    /// Milliseconds since 1970, UTC.
    pub heard_at: i64,
}

pub struct Prints {
    conn: Connection,
}

impl Prints {
    /// Opens the file, creating it (and its folder) the first time.
    pub fn open(path: &Path) -> Result<Self> {
        if let Some(folder) = path.parent() {
            std::fs::create_dir_all(folder)?;
        }
        Self::prepare(Connection::open(path)?)
    }

    /// Prints that live only in memory, for tests.
    pub fn in_memory() -> Result<Self> {
        Self::prepare(Connection::open_in_memory()?)
    }

    fn prepare(conn: Connection) -> Result<Self> {
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        conn.busy_timeout(std::time::Duration::from_secs(5))?;
        let mut prints = Self { conn };
        prints.migrate()?;
        Ok(prints)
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
        Ok(())
    }

    /// Keeps a print, replacing the track's earlier one. The twin group is
    /// kept as given.
    pub fn save(&mut self, print: &StoredPrint) -> Result<()> {
        self.conn.execute(
            "INSERT INTO prints (track_id, by, vector, seconds, whole, twin, heard_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT (track_id) DO UPDATE SET
                by = excluded.by, vector = excluded.vector, seconds = excluded.seconds,
                whole = excluded.whole, twin = excluded.twin, heard_at = excluded.heard_at",
            params![
                id(print.track_id),
                print.by,
                print.vector,
                print.seconds,
                print.whole,
                print.twin.map(id),
                print.heard_at,
            ],
        )?;
        Ok(())
    }

    /// The prints of these tracks (tracks never heard are left out), in the order asked.
    pub fn get(&self, track_ids: &[u64]) -> Result<Vec<StoredPrint>> {
        let mut statement = self
            .conn
            .prepare_cached(&format!("SELECT {COLUMNS} FROM prints WHERE track_id = ?1"))?;
        let mut found = Vec::new();
        for &track_id in track_ids {
            let mut rows = statement.query_map([id(track_id)], print_row)?;
            if let Some(row) = rows.next() {
                found.push(row?);
            }
        }
        Ok(found)
    }

    /// Every print written by `by` (one model at one version), by track id.
    pub fn all_by(&self, by: &str) -> Result<Vec<StoredPrint>> {
        let mut statement = self.conn.prepare_cached(&format!(
            "SELECT {COLUMNS} FROM prints WHERE by = ?1 ORDER BY track_id"
        ))?;
        let rows = statement.query_map([by], print_row)?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    /// Puts these tracks in one twin group (`None`: each alone again); tracks
    /// never heard are passed over. Returns how many changed.
    pub fn set_twin(&mut self, track_ids: &[u64], twin: Option<u64>) -> Result<u64> {
        let tx = self.conn.transaction()?;
        let mut changed = 0;
        {
            let mut statement =
                tx.prepare_cached("UPDATE prints SET twin = ?2 WHERE track_id = ?1")?;
            for &track_id in track_ids {
                changed += statement.execute(params![id(track_id), twin.map(id)])? as u64;
            }
        }
        tx.commit()?;
        Ok(changed)
    }

    /// How many tracks have a print.
    pub fn count(&self) -> Result<u64> {
        let count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM prints", [], |row| row.get(0))?;
        Ok(count as u64)
    }

    /// Forgets every print; returns how many there were.
    pub fn forget_all(&mut self) -> Result<u64> {
        Ok(self.conn.execute("DELETE FROM prints", [])? as u64)
    }
}

const COLUMNS: &str = "track_id, by, vector, seconds, whole, twin, heard_at";

/// SQLite integers are signed; track ids fit with room to spare.
fn id(track_id: u64) -> i64 {
    track_id as i64
}

fn print_row(row: &Row<'_>) -> rusqlite::Result<StoredPrint> {
    Ok(StoredPrint {
        track_id: row.get::<_, i64>(0)? as u64,
        by: row.get(1)?,
        vector: row.get(2)?,
        seconds: row.get(3)?,
        whole: row.get(4)?,
        twin: row.get::<_, Option<i64>>(5)?.map(|twin| twin as u64),
        heard_at: row.get(6)?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn print(track_id: u64, by: &str) -> StoredPrint {
        StoredPrint {
            track_id,
            by: by.into(),
            vector: (0..2048).map(|i| (i % 251) as u8).collect(),
            seconds: Some(181.5),
            whole: false,
            twin: None,
            heard_at: 5,
        }
    }

    #[test]
    fn keeps_prints_and_replaces_a_tracks_earlier_one() {
        let mut prints = Prints::in_memory().unwrap();
        prints.save(&print(7, "ear/1")).unwrap();
        prints.save(&print(3, "ear/1")).unwrap();
        let mut newer = print(7, "ear/2");
        newer.whole = true;
        newer.seconds = None;
        newer.vector[0] = 99;
        prints.save(&newer).unwrap();
        assert_eq!(prints.count().unwrap(), 2);
        assert_eq!(
            prints.get(&[7, 1, 3]).unwrap(),
            [newer.clone(), print(3, "ear/1")]
        );
        assert_eq!(prints.all_by("ear/1").unwrap(), [print(3, "ear/1")]);
        assert_eq!(prints.all_by("ear/2").unwrap(), [newer]);
        assert_eq!(prints.forget_all().unwrap(), 2);
        assert!(prints.get(&[7]).unwrap().is_empty());
    }

    #[test]
    fn groups_twins_and_lets_them_go() {
        let mut prints = Prints::in_memory().unwrap();
        for track_id in [4, 9, 12] {
            prints.save(&print(track_id, "ear/1")).unwrap();
        }
        // 50 was never heard: passed over.
        assert_eq!(prints.set_twin(&[4, 9, 50], Some(4)).unwrap(), 2);
        let twins: Vec<_> = prints
            .all_by("ear/1")
            .unwrap()
            .into_iter()
            .map(|print| (print.track_id, print.twin))
            .collect();
        assert_eq!(twins, [(4, Some(4)), (9, Some(4)), (12, None)]);
        assert_eq!(prints.set_twin(&[9], None).unwrap(), 1);
        assert_eq!(prints.get(&[9]).unwrap()[0].twin, None);
    }

    #[test]
    fn a_newer_file_is_left_alone() {
        let folder = std::env::temp_dir().join(format!("prints-test-{}", std::process::id()));
        let path = folder.join("prints.sqlite3");
        drop(Prints::open(&path).unwrap());
        Connection::open(&path)
            .unwrap()
            .pragma_update(None, "user_version", 99)
            .unwrap();
        assert!(matches!(Prints::open(&path), Err(Error::Newer(99))));
        std::fs::remove_dir_all(folder).unwrap();
    }
}
