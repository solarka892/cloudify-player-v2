//! A track's rows as plain JSON, whatever the tables hold: for carrying an
//! own file's per-track data (how it sounds, its edits…) to another
//! computer, where the same file has another id. Tables and columns are read
//! from the file itself, so a table or column added later rides along
//! without this code knowing it; one the other side does not have is skipped.

use std::collections::BTreeMap;

use rusqlite::types::{Value as Sql, ValueRef};
use rusqlite::{OptionalExtension, params_from_iter};
use serde_json::{Map, Value};

use crate::error::Result;
use crate::store::Stash;

/// Tables keyed by `track_id` that are about this computer's files, not the track: never carried.
const OWN_TABLES: &[&str] = &["downloads", "jobs"];
/// The columns of `locals` that say where the file is on this computer: never carried.
const LOCAL_PLACE: &[&str] = &["id", "path", "origin", "track", "added_at"];

impl Stash {
    /// Every table with a `track_id` column that can be carried, with its columns.
    fn track_tables(&self) -> Result<Vec<(String, Vec<String>)>> {
        let mut tables = Vec::new();
        for table in self.table_names()? {
            if OWN_TABLES.contains(&table.as_str()) {
                continue;
            }
            let columns = self.columns(&table)?;
            if columns.iter().any(|column| column == "track_id") {
                tables.push((table, columns));
            }
        }
        Ok(tables)
    }

    /// The carried tables and their columns (`track_id` left out): what this
    /// version can take of a track's rows. What another version hands over
    /// beyond it is kept aside by the caller, not lost.
    pub fn track_schema(&self) -> Result<BTreeMap<String, Vec<String>>> {
        Ok(self
            .track_tables()?
            .into_iter()
            .map(|(table, columns)| {
                let columns = columns
                    .into_iter()
                    .filter(|column| column != "track_id")
                    .collect();
                (table, columns)
            })
            .collect())
    }

    /// The own files' extra columns this version has (see [`Stash::local_extras`]).
    pub fn local_extra_columns(&self) -> Result<Vec<String>> {
        Ok(self
            .columns("locals")?
            .into_iter()
            .filter(|column| !LOCAL_PLACE.contains(&column.as_str()))
            .collect())
    }

    fn table_names(&self) -> Result<Vec<String>> {
        let mut statement = self.conn.prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
        )?;
        let names = statement
            .query_map([], |row| row.get::<_, String>(0))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(names)
    }

    fn columns(&self, table: &str) -> Result<Vec<String>> {
        let mut statement = self
            .conn
            .prepare("SELECT name FROM pragma_table_info(?1)")?;
        let names = statement
            .query_map([table], |row| row.get::<_, String>(0))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(names)
    }

    /// A track's row in every carried table, by table: `{ "sounds": { "version": 3, … } }`
    /// (without `track_id`). Tables with no row for it are left out.
    pub fn track_rows(&self, track_id: u64) -> Result<Map<String, Value>> {
        let mut rows = Map::new();
        for (table, columns) in self.track_tables()? {
            let sql = format!("SELECT * FROM {} WHERE track_id = ?1", quote(&table));
            let row = self
                .conn
                .query_row(&sql, [track_id as i64], |row| {
                    let mut object = Map::new();
                    for (index, column) in columns.iter().enumerate() {
                        if column != "track_id" {
                            object.insert(column.clone(), to_json(row.get_ref(index)?));
                        }
                    }
                    Ok(object)
                })
                .optional()?;
            if let Some(object) = row {
                rows.insert(table, Value::Object(object));
            }
        }
        Ok(rows)
    }

    /// Makes a track's rows what `rows` says: each carried table gets the row
    /// given for it (only the columns this file has) or loses the track's row
    /// when none is given. A row this file cannot take (a column it requires
    /// is missing) is skipped.
    pub fn put_track_rows(&mut self, track_id: u64, rows: &Map<String, Value>) -> Result<()> {
        let tables = self.track_tables()?;
        let tx = self.conn.transaction()?;
        for (table, columns) in tables {
            match rows.get(&table).and_then(Value::as_object) {
                Some(object) => {
                    let mut names = vec!["track_id".to_owned()];
                    let mut values = vec![Sql::Integer(track_id as i64)];
                    for column in &columns {
                        if let Some(value) = object.get(column).filter(|_| column != "track_id") {
                            names.push(column.clone());
                            values.push(to_sql(value));
                        }
                    }
                    let sql = format!(
                        "INSERT OR REPLACE INTO {} ({}) VALUES ({})",
                        quote(&table),
                        names
                            .iter()
                            .map(|name| quote(name))
                            .collect::<Vec<_>>()
                            .join(", "),
                        vec!["?"; names.len()].join(", "),
                    );
                    // A constraint it breaks only skips this table's row.
                    let _ = tx.execute(&sql, params_from_iter(values));
                }
                None => {
                    tx.execute(
                        &format!("DELETE FROM {} WHERE track_id = ?1", quote(&table)),
                        [track_id as i64],
                    )?;
                }
            }
        }
        tx.commit()?;
        Ok(())
    }

    /// An own file's columns besides where it is and what it is shown as
    /// (none yet; a column added later is carried by itself).
    pub fn local_extras(&self, id: i64) -> Result<Map<String, Value>> {
        let columns = self.columns("locals")?;
        let row = self
            .conn
            .query_row("SELECT * FROM locals WHERE id = ?1", [id], |row| {
                let mut object = Map::new();
                for (index, column) in columns.iter().enumerate() {
                    if !LOCAL_PLACE.contains(&column.as_str()) {
                        object.insert(column.clone(), to_json(row.get_ref(index)?));
                    }
                }
                Ok(object)
            })
            .optional()?;
        Ok(row.unwrap_or_default())
    }

    /// Sets an own file's extra columns (only those this file has).
    pub fn set_local_extras(&mut self, id: i64, extras: &Map<String, Value>) -> Result<()> {
        let columns = self.columns("locals")?;
        for column in columns
            .iter()
            .filter(|column| !LOCAL_PLACE.contains(&column.as_str()))
        {
            if let Some(value) = extras.get(column) {
                let sql = format!("UPDATE locals SET {} = ?2 WHERE id = ?1", quote(column));
                let _ = self.conn.execute(&sql, (id, to_sql(value)));
            }
        }
        Ok(())
    }
}

/// A name as SQL quotes it.
fn quote(name: &str) -> String {
    format!("\"{}\"", name.replace('"', "\"\""))
}

fn to_json(value: ValueRef<'_>) -> Value {
    match value {
        ValueRef::Null => Value::Null,
        ValueRef::Integer(number) => Value::from(number),
        ValueRef::Real(number) => {
            serde_json::Number::from_f64(number).map_or(Value::Null, Value::Number)
        }
        ValueRef::Text(text) => Value::String(String::from_utf8_lossy(text).into_owned()),
        ValueRef::Blob(bytes) => {
            let hex: String = bytes.iter().map(|byte| format!("{byte:02x}")).collect();
            serde_json::json!({ "blob": hex })
        }
    }
}

fn to_sql(value: &Value) -> Sql {
    match value {
        Value::Null => Sql::Null,
        Value::Bool(flag) => Sql::Integer(i64::from(*flag)),
        Value::Number(number) => number
            .as_i64()
            .map(Sql::Integer)
            .or_else(|| number.as_f64().map(Sql::Real))
            .unwrap_or(Sql::Null),
        Value::String(text) => Sql::Text(text.clone()),
        Value::Object(object) => match object.get("blob").and_then(Value::as_str) {
            Some(hex) if object.len() == 1 => Sql::Blob(
                (0..hex.len() / 2)
                    .filter_map(|at| u8::from_str_radix(hex.get(at * 2..at * 2 + 2)?, 16).ok())
                    .collect(),
            ),
            _ => Sql::Text(value.to_string()),
        },
        Value::Array(_) => Sql::Text(value.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::StoredSound;

    #[test]
    fn a_tracks_rows_travel_to_another_id() {
        let mut here = Stash::in_memory().unwrap();
        here.save_sound(&StoredSound {
            track_id: 7,
            version: 3,
            profile: json!({"lufs": -9.5}),
            measured_at: 100,
        })
        .unwrap();
        here.conn
            .execute_batch(
                "CREATE TABLE edits (track_id INTEGER PRIMARY KEY, trim_ms INTEGER, gain REAL);
                 INSERT INTO edits VALUES (7, 1500, -2.5);",
            )
            .unwrap();
        let rows = here.track_rows(7).unwrap();
        assert_eq!(rows["edits"], json!({"trim_ms": 1500, "gain": -2.5}));

        // There, the same file is track 42, and the stash has no `edits` table yet.
        let mut there = Stash::in_memory().unwrap();
        there.put_track_rows(42, &rows).unwrap();
        let sound = there.sound(42).unwrap().unwrap();
        assert_eq!(sound.version, 3);
        assert_eq!(sound.profile, json!({"lufs": -9.5}));
        assert!(!there.track_rows(42).unwrap().contains_key("edits"));
    }

    #[test]
    fn a_row_not_given_is_taken_away_and_downloads_never_move() {
        let mut stash = Stash::in_memory().unwrap();
        stash
            .save_sound(&StoredSound {
                track_id: 1,
                version: 1,
                profile: json!({}),
                measured_at: 1,
            })
            .unwrap();
        stash.put_track_rows(1, &Map::new()).unwrap();
        assert!(stash.sound(1).unwrap().is_none());
        let tables: Vec<String> = stash
            .track_tables()
            .unwrap()
            .into_iter()
            .map(|(t, _)| t)
            .collect();
        assert!(!tables.contains(&"downloads".to_owned()));
        assert!(!tables.contains(&"jobs".to_owned()));
    }

    #[test]
    fn an_own_files_extra_columns_ride_along() {
        let mut stash = Stash::in_memory().unwrap();
        let id = stash.add_local("/a.mp3", 1).unwrap().unwrap();
        // Columns added after the base ones (an own file's sound edit) already ride along.
        assert!(!stash.local_extras(id).unwrap().contains_key("crop"));
        stash
            .conn
            .execute_batch("ALTER TABLE locals ADD COLUMN crop TEXT")
            .unwrap();
        let mut extras = Map::new();
        extras.insert("crop".into(), json!("0,0,1,1"));
        extras.insert("unknown".into(), json!(1));
        stash.set_local_extras(id, &extras).unwrap();
        assert_eq!(stash.local_extras(id).unwrap()["crop"], json!("0,0,1,1"));
    }
}
