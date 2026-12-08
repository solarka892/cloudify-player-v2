//! Firefox-family cookies: `cookies.sqlite` in each profile folder.
//!
//! The browser keeps that file open and puts recent writes (a sign-in a
//! moment ago) into `cookies.sqlite-wal` beside it, so the file is never
//! opened in place: both are copied into a private temporary folder, read
//! there, and deleted with the folder.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use rusqlite::{Connection, OpenFlags};

use super::{Found, ReadError};
use crate::signin::{COOKIE, is_soundcloud};

/// SoundCloud session cookies in one `cookies.sqlite`, in no particular order.
pub fn read(file: &Path) -> Result<Vec<Found>, ReadError> {
    let copy = PrivateCopy::of(file)?;
    // Declared after the copy, so the database closes before the folder goes.
    let db = Connection::open_with_flags(
        copy.database(),
        OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(damaged)?;
    let mut rows = db
        .prepare("SELECT host, value, creationTime FROM moz_cookies WHERE name = ?1")
        .map_err(damaged)?;
    let cookies = rows
        .query_map([COOKIE], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, Option<i64>>(2)?,
            ))
        })
        .map_err(damaged)?
        .collect::<rusqlite::Result<Vec<_>>>()
        .map_err(damaged)?;
    Ok(cookies
        .into_iter()
        .filter(|(host, value, _)| is_soundcloud(host) && !value.trim().is_empty())
        .map(|(_, value, created)| Found {
            value,
            // Microseconds since 1970.
            created: created.unwrap_or(0) as f64 / 1_000_000.0,
        })
        .collect())
}

fn damaged(error: rusqlite::Error) -> ReadError {
    ReadError::Damaged(format!("cookies.sqlite: {error}"))
}

/// The write-ahead log beside a SQLite file.
pub fn wal_of(file: &Path) -> PathBuf {
    let mut name = file.as_os_str().to_owned();
    name.push("-wal");
    PathBuf::from(name)
}

/// A copy of a cookie database (and its write-ahead log) in a folder only
/// this user can open, deleted with everything in it when dropped.
struct PrivateCopy {
    folder: PathBuf,
}

impl PrivateCopy {
    fn of(file: &Path) -> Result<Self, ReadError> {
        let folder = private_folder()?;
        let copy = Self { folder };
        fs::copy(file, copy.database())?;
        match fs::copy(wal_of(file), wal_of(&copy.database())) {
            Ok(_) => {}
            // No log: everything is in the database file itself.
            Err(error) if error.kind() == io::ErrorKind::NotFound => {}
            Err(error) => return Err(error.into()),
        }
        Ok(copy)
    }

    fn database(&self) -> PathBuf {
        self.folder.join("cookies.sqlite")
    }
}

impl Drop for PrivateCopy {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.folder);
    }
}

/// A new, empty folder in the system's temporary folder, readable by this
/// user only.
fn private_folder() -> io::Result<PathBuf> {
    static NEXT: AtomicU64 = AtomicU64::new(0);
    let mut last = io::Error::other("no temporary folder could be made");
    for _ in 0..8 {
        let n = NEXT.fetch_add(1, Ordering::Relaxed);
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |time| time.subsec_nanos());
        let folder = std::env::temp_dir().join(format!(
            "cloudify-cookies-{}-{n}-{nanos}",
            std::process::id()
        ));
        // Only Unix narrows the folder's mode, so elsewhere the builder never changes.
        #[cfg_attr(not(unix), allow(unused_mut))]
        let mut builder = fs::DirBuilder::new();
        #[cfg(unix)]
        {
            use std::os::unix::fs::DirBuilderExt;
            builder.mode(0o700);
        }
        match builder.create(&folder) {
            Ok(()) => return Ok(folder),
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => last = error,
            Err(error) => return Err(error),
        }
    }
    Err(last)
}

#[cfg(test)]
pub(super) mod tests {
    use super::*;

    /// A pretend `cookies.sqlite` with the columns Firefox has (the ones read here, and a few more).
    pub fn cookie_db(path: &Path) -> Connection {
        let db = Connection::open(path).unwrap();
        db.execute_batch(
            "CREATE TABLE moz_cookies (
                id INTEGER PRIMARY KEY, originAttributes TEXT NOT NULL DEFAULT '',
                name TEXT, value TEXT, host TEXT, path TEXT, expiry INTEGER,
                lastAccessed INTEGER, creationTime INTEGER, isSecure INTEGER, isHttpOnly INTEGER
            );",
        )
        .unwrap();
        db
    }

    pub fn add(db: &Connection, name: &str, value: &str, host: &str, created_secs: i64) {
        db.execute(
            "INSERT INTO moz_cookies (name, value, host, path, creationTime) VALUES (?1, ?2, ?3, '/', ?4)",
            rusqlite::params![name, value, host, created_secs * 1_000_000],
        )
        .unwrap();
    }

    fn folder(name: &str) -> PathBuf {
        let folder = std::env::temp_dir().join(format!(
            "cloudify-firefox-test-{name}-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&folder);
        fs::create_dir_all(&folder).unwrap();
        folder
    }

    fn values(mut found: Vec<Found>) -> Vec<String> {
        found.sort_by(|a, b| b.created.total_cmp(&a.created));
        found.into_iter().map(|f| f.value).collect()
    }

    #[test]
    fn reads_only_soundclouds_session() {
        let dir = folder("only");
        let file = dir.join("cookies.sqlite");
        let db = cookie_db(&file);
        add(&db, "oauth_token", "2-1-old", ".soundcloud.com", 100);
        add(&db, "oauth_token", "2-1-new", "soundcloud.com", 200);
        add(&db, "oauth_token", "2-1-evil", "evilsoundcloud.com", 300);
        add(&db, "oauth_token", "2-1-other", ".example.com", 400);
        add(&db, "sc_anonymous_id", "x", ".soundcloud.com", 500);
        add(&db, "oauth_token", "  ", ".soundcloud.com", 600);
        drop(db);

        let found = read(&file).unwrap();
        assert_eq!(values(found), ["2-1-new", "2-1-old"]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn sees_a_sign_in_still_in_the_write_ahead_log() {
        let dir = folder("wal");
        let file = dir.join("cookies.sqlite");
        let db = cookie_db(&file);
        db.execute_batch("PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0;")
            .unwrap();
        add(&db, "oauth_token", "2-1-fresh", ".soundcloud.com", 700);
        // The browser is still running: the row lives only in the log.
        assert!(wal_of(&file).exists());

        let found = read(&file).unwrap();
        assert_eq!(values(found), ["2-1-fresh"]);
        drop(db);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn leaves_no_copy_behind() {
        let dir = folder("clean");
        let file = dir.join("cookies.sqlite");
        let db = cookie_db(&file);
        add(&db, "oauth_token", "2-1-a", ".soundcloud.com", 1);
        drop(db);
        let copy = PrivateCopy::of(&file).unwrap();
        let copied = copy.folder.clone();
        assert!(copy.database().is_file());
        drop(copy);
        assert!(!copied.exists());
        fs::remove_dir_all(dir).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn the_copy_is_private() {
        use std::os::unix::fs::PermissionsExt;
        let folder = private_folder().unwrap();
        let mode = fs::metadata(&folder).unwrap().permissions().mode() & 0o777;
        fs::remove_dir_all(&folder).unwrap();
        assert_eq!(mode, 0o700);
    }

    #[test]
    fn a_file_that_is_not_a_cookie_store_is_damaged_not_a_panic() {
        let dir = folder("junk");
        let file = dir.join("cookies.sqlite");
        fs::write(&file, b"not sqlite at all, just bytes").unwrap();
        assert!(matches!(read(&file), Err(ReadError::Damaged(_))));
        let missing = dir.join("nothing.sqlite");
        assert!(matches!(read(&missing), Err(ReadError::Missing)));
        fs::remove_dir_all(dir).unwrap();
    }
}
