//! The diary shared between computers (sync): this computer's own closed
//! plays handed out as plain JSON, other computers' plays taken in (each once,
//! remembering where it came from), and the plays taken out anywhere taken
//! out here too.
//!
//! A play is the same on every computer by its track and the moment its
//! sound started. Forgotten plays are kept only as a fingerprint of those two
//! ([`play_key`]), not as the track.

use std::collections::HashSet;

use rusqlite::{OptionalExtension, params_from_iter, types::Value as Sql, types::ValueRef};
use serde_json::{Map, Value};
use sha2::{Digest, Sha256};

use crate::error::Result;
use crate::store::{Diary, forget_lonely_tracks};

/// The setting that keeps when the whole diary was last erased.
pub(crate) const CLEARED_AT: &str = "cleared_at";
const DAY_MS: i64 = 86_400_000;
/// Columns never handed out: this file's own row number, and where a play came from.
const LOCAL_COLUMNS: &[&str] = &["id", "origin"];

/// A play's name on every computer, without saying which track it was.
pub fn play_key(track: &str, started_at: i64) -> String {
    let digest = Sha256::digest(format!("{track}\n{started_at}").as_bytes());
    digest[..16]
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

pub(crate) fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |since| since.as_millis() as i64)
}

/// One own play handed out: where it stands in order, and the play as JSON
/// (every column but the row number, and the track as `track_json`).
#[derive(Debug, Clone, PartialEq)]
pub struct SharedPlay {
    pub started_at: i64,
    pub id: i64,
    pub json: Value,
}

impl Diary {
    fn play_columns(&self) -> Result<Vec<String>> {
        let mut statement = self
            .db
            .prepare("SELECT name FROM pragma_table_info('plays')")?;
        let names = statement
            .query_map([], |row| row.get::<_, String>(0))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(names)
    }

    /// This computer's own closed plays after `after` (`(started_at, id)` of
    /// the last one handed out; `None`: from the first), oldest first, at most
    /// `limit`. Stops at a play still going, so it is handed out once it ends.
    pub fn own_plays_after(
        &self,
        after: Option<(i64, i64)>,
        limit: u32,
    ) -> Result<Vec<SharedPlay>> {
        let columns = self.play_columns()?;
        let (at, id) = after.unwrap_or((i64::MIN, i64::MIN));
        let mut statement = self.db.prepare(
            "SELECT plays.*, tracks.json FROM plays JOIN tracks ON tracks.urn = plays.track
             WHERE plays.origin IS NULL AND (plays.started_at, plays.id) > (?1, ?2)
             ORDER BY plays.started_at, plays.id LIMIT ?3",
        )?;
        let mut rows = statement.query((at, id, limit))?;
        let mut plays = Vec::new();
        while let Some(row) = rows.next()? {
            let mut object = Map::new();
            let mut ended = false;
            let mut started_at = 0;
            let mut play_id = 0;
            for (index, column) in columns.iter().enumerate() {
                let value = row.get_ref(index)?;
                match column.as_str() {
                    "id" => play_id = value.as_i64().unwrap_or_default(),
                    "started_at" => started_at = value.as_i64().unwrap_or_default(),
                    "ended_at" => ended = !matches!(value, ValueRef::Null),
                    _ => {}
                }
                if !LOCAL_COLUMNS.contains(&column.as_str()) {
                    object.insert(column.clone(), to_json(value));
                }
            }
            if !ended {
                break;
            }
            let track: String = row.get(columns.len())?;
            object.insert(
                "track_json".into(),
                serde_json::from_str(&track).unwrap_or(Value::Null),
            );
            plays.push(SharedPlay {
                started_at,
                id: play_id,
                json: Value::Object(object),
            });
        }
        Ok(plays)
    }

    /// Takes in plays another computer (`origin`) handed out: each once (a
    /// play already here by its track and start is left), none older than the
    /// diary keeps, none `skip` says no to. Returns how many came in.
    pub fn import_plays(
        &mut self,
        origin: &str,
        plays: &[Value],
        skip: &dyn Fn(&str, i64) -> bool,
    ) -> Result<usize> {
        let columns = self.play_columns()?;
        let cutoff = self
            .keep_days()?
            .map(|days| now_ms() - i64::from(days) * DAY_MS);
        let tx = self.db.transaction()?;
        let mut added = 0;
        for play in plays {
            let Some(object) = play.as_object() else {
                continue;
            };
            let (Some(track), Some(started_at)) = (
                object.get("track").and_then(Value::as_str),
                object.get("started_at").and_then(Value::as_i64),
            ) else {
                continue;
            };
            if object.get("ended_at").is_none_or(Value::is_null)
                || cutoff.is_some_and(|cutoff| started_at < cutoff)
                || skip(track, started_at)
            {
                continue;
            }
            let here = tx
                .query_row(
                    "SELECT 1 FROM plays WHERE track = ?1 AND started_at = ?2 LIMIT 1",
                    (track, started_at),
                    |_| Ok(()),
                )
                .optional()?;
            if here.is_some() {
                continue;
            }
            let track_json = object.get("track_json").cloned().unwrap_or(Value::Null);
            if !track_json.is_object() {
                continue;
            }
            tx.execute(
                "INSERT OR IGNORE INTO tracks (urn, json, seen) VALUES (?1, ?2, ?3)",
                (track, track_json.to_string(), started_at),
            )?;
            let mut names = vec!["origin".to_owned()];
            let mut values = vec![Sql::Text(origin.to_owned())];
            for column in &columns {
                if LOCAL_COLUMNS.contains(&column.as_str()) {
                    continue;
                }
                if let Some(value) = object.get(column) {
                    names.push(column.clone());
                    values.push(to_sql(value));
                }
            }
            let sql = format!(
                "INSERT INTO plays ({}) VALUES ({})",
                names.join(", "),
                vec!["?"; names.len()].join(", ")
            );
            // A play this version cannot take (a required column missing) is skipped.
            if tx.execute(&sql, params_from_iter(values)).is_ok() {
                added += 1;
            }
        }
        forget_lonely_tracks(&tx)?;
        tx.commit()?;
        Ok(added)
    }

    /// The plays taken out here: their fingerprints, and when the whole diary was last erased.
    pub fn gone(&self) -> Result<(Vec<String>, Option<i64>)> {
        let mut statement = self.db.prepare("SELECT key FROM gone ORDER BY at, key")?;
        let keys = statement
            .query_map([], |row| row.get::<_, String>(0))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        let cleared = self.get(CLEARED_AT)?.and_then(|text| text.parse().ok());
        Ok((keys, cleared))
    }

    /// Takes out the plays another computer took out: those named in `keys`,
    /// and every one that started before `cleared_at`. Returns how many went.
    pub fn drop_gone(&mut self, keys: &HashSet<String>, cleared_at: Option<i64>) -> Result<usize> {
        let tx = self.db.transaction()?;
        let mut gone = 0;
        if let Some(cleared) = cleared_at {
            gone += tx.execute("DELETE FROM plays WHERE started_at < ?1", [cleared])?;
        }
        if !keys.is_empty() {
            let named: Vec<(i64, String, i64)> = {
                let mut statement = tx.prepare("SELECT id, track, started_at FROM plays")?;
                statement
                    .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))?
                    .collect::<rusqlite::Result<Vec<_>>>()?
            };
            for (id, track, started_at) in named {
                if keys.contains(&play_key(&track, started_at)) {
                    gone += tx.execute("DELETE FROM plays WHERE id = ?1", [id])?;
                }
            }
        }
        forget_lonely_tracks(&tx)?;
        tx.commit()?;
        Ok(gone)
    }
}

fn to_json(value: ValueRef<'_>) -> Value {
    match value {
        ValueRef::Null | ValueRef::Blob(_) => Value::Null,
        ValueRef::Integer(number) => Value::from(number),
        ValueRef::Real(number) => {
            serde_json::Number::from_f64(number).map_or(Value::Null, Value::Number)
        }
        ValueRef::Text(text) => Value::String(String::from_utf8_lossy(text).into_owned()),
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
        other => Sql::Text(other.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::{Heard, NewPlay, Now, Outcome, PlayExtra, Source, SourceKind};

    fn now(utc_ms: i64) -> Now {
        Now {
            utc_ms,
            offset_min: 180,
            zone: None,
        }
    }

    fn play(diary: &mut Diary, track: u64, at: i64) -> i64 {
        let id = diary
            .start(
                &NewPlay {
                    urn: format!("soundcloud:tracks:{track}"),
                    track: json!({ "id": track, "title": format!("Song {track}") }),
                    duration_ms: 200_000,
                    from_ms: 0,
                    source: Source {
                        kind: SourceKind::Likes,
                        title: None,
                        id: None,
                    },
                    added: false,
                    extra: PlayExtra::default(),
                },
                &now(at),
            )
            .unwrap();
        diary
            .end(
                id,
                Outcome::Finished,
                Heard {
                    position_ms: 200_000,
                    listened_ms: 200_000,
                },
                at + 200_000,
            )
            .unwrap();
        id
    }

    fn fresh() -> Diary {
        Diary::open_in_memory().unwrap()
    }

    #[test]
    fn own_plays_go_over_once_and_come_back_never() {
        let at = now_ms() - 3_600_000;
        let mut here = fresh();
        play(&mut here, 1, at);
        play(&mut here, 2, at + 300_000);
        let out = here.own_plays_after(None, 100).unwrap();
        assert_eq!(out.len(), 2);
        let last = out.last().map(|p| (p.started_at, p.id));
        assert!(here.own_plays_after(last, 100).unwrap().is_empty());

        let mut there = fresh();
        let lines: Vec<Value> = out.iter().map(|p| p.json.clone()).collect();
        assert_eq!(there.import_plays("mac", &lines, &|_, _| false).unwrap(), 2);
        // The same lines again change nothing.
        assert_eq!(there.import_plays("mac", &lines, &|_, _| false).unwrap(), 0);
        assert_eq!(there.settings(&now(at)).unwrap().plays, 2);
        // Plays that came from elsewhere are never handed out again from here.
        assert!(there.own_plays_after(None, 100).unwrap().is_empty());
    }

    #[test]
    fn a_play_still_going_waits() {
        let at = now_ms() - 3_600_000;
        let mut diary = fresh();
        play(&mut diary, 1, at);
        diary
            .start(
                &NewPlay {
                    urn: "soundcloud:tracks:9".into(),
                    track: json!({ "id": 9 }),
                    duration_ms: 1,
                    from_ms: 0,
                    source: Source {
                        kind: SourceKind::Likes,
                        title: None,
                        id: None,
                    },
                    added: false,
                    extra: PlayExtra::default(),
                },
                &now(at + 400_000),
            )
            .unwrap();
        assert_eq!(diary.own_plays_after(None, 100).unwrap().len(), 1);
    }

    #[test]
    fn a_forgotten_play_goes_everywhere_by_its_fingerprint() {
        let at = now_ms() - 3_600_000;
        let mut here = fresh();
        let id = play(&mut here, 1, at);
        play(&mut here, 2, at + 300_000);
        let lines: Vec<Value> = here
            .own_plays_after(None, 100)
            .unwrap()
            .into_iter()
            .map(|p| p.json)
            .collect();
        let mut there = fresh();
        there.import_plays("mac", &lines, &|_, _| false).unwrap();

        here.forget(id).unwrap();
        let (keys, cleared) = here.gone().unwrap();
        assert_eq!(keys, vec![play_key("soundcloud:tracks:1", at)]);
        assert_eq!(cleared, None);
        let keys: HashSet<String> = keys.into_iter().collect();
        assert_eq!(there.drop_gone(&keys, None).unwrap(), 1);
        assert_eq!(there.settings(&now(at)).unwrap().plays, 1);
    }

    #[test]
    fn an_erased_diary_is_erased_everywhere_up_to_that_moment() {
        let at = now_ms() - 3_600_000;
        let mut here = fresh();
        play(&mut here, 1, at);
        let lines: Vec<Value> = here
            .own_plays_after(None, 100)
            .unwrap()
            .into_iter()
            .map(|p| p.json)
            .collect();
        here.clear().unwrap();
        let (_, cleared) = here.gone().unwrap();
        assert!(cleared.is_some_and(|cleared| cleared > at));
        let mut there = fresh();
        there.import_plays("mac", &lines, &|_, _| false).unwrap();
        assert_eq!(there.drop_gone(&HashSet::new(), cleared).unwrap(), 1);
    }

    #[test]
    fn plays_older_than_the_diary_keeps_stay_out() {
        let old = now_ms() - 40 * DAY_MS;
        let mut here = fresh();
        play(&mut here, 1, old);
        let lines: Vec<Value> = here
            .own_plays_after(None, 100)
            .unwrap()
            .into_iter()
            .map(|p| p.json)
            .collect();
        let mut there = fresh();
        there.set_keep_days(Some(30), now_ms()).unwrap();
        assert_eq!(there.import_plays("mac", &lines, &|_, _| false).unwrap(), 0);
    }
}
