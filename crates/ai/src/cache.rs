//! What the model already said, kept on this computer (`ai/ai.sqlite3` in the
//! app's data folder), so nothing is asked twice: a track's real name, its
//! description, the words heard in it. Each answer remembers what it was
//! asked with; when the question changes (a renamed upload) it is stale and
//! asked again. «Nothing to say» is kept too, as `null`.

use std::path::Path;

use rusqlite::{Connection, OptionalExtension, params};
use serde_json::Value;

use crate::Result;
use crate::settings::Task;

pub struct Cache {
    conn: Connection,
}

impl Cache {
    pub fn open(path: &Path) -> Result<Self> {
        Self::prepare(Connection::open(path)?)
    }

    /// A cache that lives only as long as the value (tests).
    pub fn in_memory() -> Result<Self> {
        Self::prepare(Connection::open_in_memory()?)
    }

    fn prepare(conn: Connection) -> Result<Self> {
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS kept (
                task  TEXT NOT NULL,
                key   TEXT NOT NULL,
                asked TEXT NOT NULL,
                value TEXT NOT NULL,
                at    INTEGER NOT NULL,
                PRIMARY KEY (task, key)
            );",
        )?;
        Ok(Self { conn })
    }

    /// The kept answer for `key`, if it was asked with `asked`. `Some(Value::Null)`:
    /// asked before, and the model had nothing to say.
    pub fn get(&self, task: Task, key: &str, asked: &str) -> Result<Option<Value>> {
        let kept: Option<(String, String)> = self
            .conn
            .query_row(
                "SELECT asked, value FROM kept WHERE task = ?1 AND key = ?2",
                params![task.as_str(), key],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .optional()?;
        Ok(kept
            .filter(|(was, _)| was == asked)
            .and_then(|(_, value)| serde_json::from_str(&value).ok()))
    }

    pub fn put(&self, task: Task, key: &str, asked: &str, value: &Value, at: i64) -> Result<()> {
        self.conn.execute(
            "INSERT INTO kept (task, key, asked, value, at) VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT (task, key) DO UPDATE SET asked = ?3, value = ?4, at = ?5",
            params![task.as_str(), key, asked, value.to_string(), at],
        )?;
        Ok(())
    }

    /// The kept answer for `key`, whatever it was asked with (reading back, not asking).
    pub fn latest(&self, task: Task, key: &str) -> Result<Option<Value>> {
        let kept: Option<String> = self
            .conn
            .query_row(
                "SELECT value FROM kept WHERE task = ?1 AND key = ?2",
                params![task.as_str(), key],
                |row| row.get(0),
            )
            .optional()?;
        Ok(kept.and_then(|value| serde_json::from_str(&value).ok()))
    }

    /// How many answers are kept.
    pub fn count(&self) -> Result<u64> {
        let count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM kept", [], |row| row.get(0))?;
        Ok(count.max(0) as u64)
    }

    /// Forgets every answer; returns how many there were.
    pub fn forget(&self) -> Result<u64> {
        Ok(self.conn.execute("DELETE FROM kept", [])? as u64)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn keeps_an_answer_for_the_same_question_only() {
        let cache = Cache::in_memory().unwrap();
        cache
            .put(
                Task::Names,
                "42",
                "Bаста - Вязки|music lover",
                &json!({ "artist": "Баста" }),
                1,
            )
            .unwrap();
        assert_eq!(
            cache
                .get(Task::Names, "42", "Bаста - Вязки|music lover")
                .unwrap(),
            Some(json!({ "artist": "Баста" }))
        );
        // Renamed upload: asked again.
        assert_eq!(
            cache.get(Task::Names, "42", "Вязки|music lover").unwrap(),
            None
        );
        // Another task's answer for the same track is its own.
        assert_eq!(
            cache
                .get(Task::Describe, "42", "Bаста - Вязки|music lover")
                .unwrap(),
            None
        );
    }

    #[test]
    fn remembers_nothing_to_say_and_forgets_everything() {
        let cache = Cache::in_memory().unwrap();
        cache.put(Task::Names, "1", "a", &Value::Null, 1).unwrap();
        cache.put(Task::Names, "1", "a", &Value::Null, 2).unwrap();
        cache
            .put(Task::Transcribe, "1", "", &json!({ "text": "ла-ла" }), 3)
            .unwrap();
        assert_eq!(cache.get(Task::Names, "1", "a").unwrap(), Some(Value::Null));
        assert_eq!(cache.count().unwrap(), 2);
        assert_eq!(cache.forget().unwrap(), 2);
        assert_eq!(cache.count().unwrap(), 0);
    }
}
