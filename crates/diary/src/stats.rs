//! «Статистика» on the diary's page: how much was really heard in a stretch
//! of time (this week, month, year, or everything kept), how plays ended,
//! who and what was heard most, when, from where, and how many days in a row
//! had music. Only counts of what the diary wrote down; nothing is guessed.
//!
//! A stretch is read by the calendar on the clock where the plays happened,
//! like the strip of days. «Than last week» compares with the same stretch
//! of the period before, up to the same moment: Wednesday evening is set
//! against last Monday to last Wednesday evening, not against a whole week.

use std::collections::HashMap;

use chrono::{DateTime, Datelike, Duration, Months, NaiveDate, NaiveDateTime, Timelike};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::Result;
use crate::setting::Now;
use crate::store::{Diary, SourceKind};

/// Artists the stats name.
const TOP_ARTISTS: usize = 6;
/// Tracks the stats name.
const TOP_TRACKS: usize = 10;
const DAY_MS: i64 = 86_400_000;
/// No clock runs more than 14 hours off UTC: a day either side is safe.
const OFFSET_MARGIN: i64 = DAY_MS;

/// The stretch of time the stats are about.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Period {
    /// From this Monday.
    Week,
    /// From the 1st of this month.
    Month,
    /// From 1 January.
    Year,
    /// Everything the diary keeps.
    All,
}

/// How much was played in a stretch.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Totals {
    pub plays: u64,
    pub heard_ms: u64,
}

/// How the plays ended.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
pub struct Endings {
    /// Played to the end (and those started over).
    pub finished: u64,
    /// Left early for another track, «не то» included.
    pub skipped: u64,
    /// Neither: stopped (the app closed, the track broke off) or still playing.
    pub other: u64,
}

/// An artist heard in the stretch: as the app last showed them, and how much.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TopArtist {
    /// The artist as the latest of their tracks carried them (name, face).
    pub user: Value,
    pub plays: u64,
    pub heard_ms: u64,
}

/// A track heard in the stretch, and how much.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TopTrack {
    pub track: Value,
    pub plays: u64,
    pub heard_ms: u64,
    /// Of those, played to the end.
    pub finished: u64,
}

/// Where plays came from: one kind of queue, and how much played from it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceShare {
    pub kind: SourceKind,
    pub plays: u64,
    pub heard_ms: u64,
}

/// Days in a row with music, over everything the diary keeps.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
pub struct Streak {
    /// Ending today, or yesterday while today has nothing yet; 0 when broken.
    pub current: u32,
    /// The longest there was.
    pub longest: u32,
}

/// Everything «Статистика» shows for one stretch.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    pub period: Period,
    /// The local date it starts, `2026-11-02`; `None` for everything kept.
    pub from: Option<String>,
    pub plays: u64,
    /// Sound really heard: seeking past a part does not count.
    pub heard_ms: u64,
    /// Different tracks among the plays.
    pub tracks: u64,
    /// Days with music in the stretch.
    pub days: u32,
    /// Days the stretch has had so far, today included (for «5 из 7»).
    pub span_days: u32,
    pub endings: Endings,
    /// The period before, up to the same moment; `None` for everything kept
    /// and when the diary does not reach back to its start.
    pub previous: Option<Totals>,
    /// Heard by the hour the plays started, 0–23, on the clock they played on.
    pub hours: Vec<u64>,
    /// Heard by weekday, Monday first.
    pub weekdays: Vec<u64>,
    /// Most heard first.
    pub artists: Vec<TopArtist>,
    /// Most heard first.
    pub top: Vec<TopTrack>,
    /// Most heard first.
    pub sources: Vec<SourceShare>,
    pub streak: Streak,
}

/// One play in the stretch, as the stats count it.
struct Row {
    urn: String,
    artist: Option<i64>,
    seen: i64,
    /// On the clock the play happened on.
    local: NaiveDateTime,
    heard: u64,
    outcome: Option<String>,
    source: SourceKind,
}

#[derive(Default)]
struct Tally {
    plays: u64,
    heard: u64,
    finished: u64,
    /// The track whose copy of the artist is the latest (artists only).
    latest: Option<(i64, String)>,
}

impl Diary {
    /// The stats for `period`, as of `now`.
    pub fn stats(&self, period: Period, now: &Now) -> Result<Stats> {
        let today = now.local();
        let now_ms = local_ms(today);
        let start = period_start(period, today.date());
        let from_ms = start.map_or(i64::MIN, midnight_ms);
        let rows = self.rows_between(from_ms, i64::MAX)?;

        let mut stats = Stats {
            period,
            from: start.map(|date| date.format("%Y-%m-%d").to_string()),
            plays: 0,
            heard_ms: 0,
            tracks: 0,
            days: 0,
            span_days: 0,
            endings: Endings::default(),
            previous: None,
            hours: vec![0; 24],
            weekdays: vec![0; 7],
            artists: Vec::new(),
            top: Vec::new(),
            sources: Vec::new(),
            streak: self.streak(today.date())?,
        };
        let mut tracks: HashMap<&str, Tally> = HashMap::new();
        let mut artists: HashMap<i64, Tally> = HashMap::new();
        let mut sources: HashMap<SourceKind, Totals> = HashMap::new();
        let mut days: Vec<NaiveDate> = Vec::new();
        for row in &rows {
            stats.plays += 1;
            stats.heard_ms += row.heard;
            let hour = row.local.hour() as usize;
            stats.hours[hour] += row.heard;
            let weekday = row.local.weekday().num_days_from_monday() as usize;
            stats.weekdays[weekday] += row.heard;
            days.push(row.local.date());
            let finished = matches!(row.outcome.as_deref(), Some("finished" | "again"));
            match row.outcome.as_deref() {
                Some("finished" | "again") => stats.endings.finished += 1,
                Some("skipped" | "rejected") => stats.endings.skipped += 1,
                _ => stats.endings.other += 1,
            }
            let track = tracks.entry(&row.urn).or_default();
            track.plays += 1;
            track.heard += row.heard;
            track.finished += u64::from(finished);
            if let Some(id) = row.artist {
                let artist = artists.entry(id).or_default();
                artist.plays += 1;
                artist.heard += row.heard;
                if artist
                    .latest
                    .as_ref()
                    .is_none_or(|(seen, _)| row.seen > *seen)
                {
                    artist.latest = Some((row.seen, row.urn.clone()));
                }
            }
            let source = sources.entry(row.source).or_default();
            source.plays += 1;
            source.heard_ms += row.heard;
        }
        days.sort_unstable();
        days.dedup();
        stats.days = u32::try_from(days.len()).unwrap_or(u32::MAX);
        stats.tracks = tracks.len() as u64;
        let first_day = match start {
            Some(date) => Some(date),
            None => self.first_day()?,
        };
        stats.span_days = first_day.map_or(0, |first| {
            u32::try_from((today.date() - first).num_days() + 1).unwrap_or(0)
        });

        // The tracks and artists heard most; ties go to more plays, then the name.
        let mut top: Vec<(&str, Tally)> = tracks.into_iter().collect();
        top.sort_by(|(a_urn, a), (b_urn, b)| {
            (b.heard, b.plays, *a_urn).cmp(&(a.heard, a.plays, *b_urn))
        });
        for (urn, tally) in top.into_iter().take(TOP_TRACKS) {
            stats.top.push(TopTrack {
                track: self.track_json(urn)?,
                plays: tally.plays,
                heard_ms: tally.heard,
                finished: tally.finished,
            });
        }
        let mut heard_most: Vec<(i64, Tally)> = artists.into_iter().collect();
        heard_most.sort_by(|(a_id, a), (b_id, b)| {
            (b.heard, b.plays, *a_id).cmp(&(a.heard, a.plays, *b_id))
        });
        for (_, tally) in heard_most.into_iter().take(TOP_ARTISTS) {
            let Some((_, urn)) = tally.latest else {
                continue;
            };
            let user = self.track_json(&urn)?["user"].take();
            stats.artists.push(TopArtist {
                user,
                plays: tally.plays,
                heard_ms: tally.heard,
            });
        }
        let mut shares: Vec<SourceShare> = sources
            .into_iter()
            .map(|(kind, totals)| SourceShare {
                kind,
                plays: totals.plays,
                heard_ms: totals.heard_ms,
            })
            .collect();
        shares.sort_by(|a, b| {
            (b.heard_ms, b.plays, b.kind.as_str()).cmp(&(a.heard_ms, a.plays, a.kind.as_str()))
        });
        stats.sources = shares;

        // The period before, up to the same moment, when the diary reaches back
        // to its first day: a diary begun later would make any week look bigger.
        if let Some(start) = start {
            let before = previous_start(period, start);
            let since = self.first_play_ms()?;
            if since.is_some_and(|since| since < midnight_ms(before) + DAY_MS) {
                let elapsed = now_ms - midnight_ms(start);
                let until = (midnight_ms(before) + elapsed).min(midnight_ms(start));
                stats.previous = Some(self.totals_between(midnight_ms(before), until)?);
            }
        }
        Ok(stats)
    }

    /// The plays that started between two moments on their own clock (`to` not included).
    fn rows_between(&self, from: i64, to: i64) -> Result<Vec<Row>> {
        let mut statement = self.db.prepare_cached(
            "SELECT p.track, json_extract(t.json, '$.user.id'), t.seen, p.started_at,
                    p.utc_offset, p.listened_ms, p.outcome, p.source_kind
             FROM plays p JOIN tracks t ON t.urn = p.track
             WHERE p.started_at >= ?1 AND p.started_at < ?2
               AND p.started_at + p.utc_offset * 60000 >= ?3
               AND p.started_at + p.utc_offset * 60000 < ?4",
        )?;
        let rows = statement.query_map(
            params![
                from.saturating_sub(OFFSET_MARGIN),
                to.saturating_add(OFFSET_MARGIN),
                from,
                to
            ],
            |row| {
                let started: i64 = row.get(3)?;
                let offset: i64 = row.get(4)?;
                Ok(Row {
                    urn: row.get(0)?,
                    // A newer version's other shape reads as no artist, not as an error.
                    artist: row.get::<_, Option<i64>>(1).ok().flatten(),
                    seen: row.get(2)?,
                    local: naive(started + offset * 60_000),
                    heard: u64::try_from(row.get::<_, i64>(5)?).unwrap_or_default(),
                    outcome: row.get(6)?,
                    source: SourceKind::parse(&row.get::<_, String>(7)?),
                })
            },
        )?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    fn totals_between(&self, from: i64, to: i64) -> Result<Totals> {
        let (plays, heard) = self.db.query_row(
            "SELECT COUNT(*), COALESCE(SUM(listened_ms), 0) FROM plays
             WHERE started_at >= ?1 AND started_at < ?2
               AND started_at + utc_offset * 60000 >= ?3
               AND started_at + utc_offset * 60000 < ?4",
            params![
                from.saturating_sub(OFFSET_MARGIN),
                to.saturating_add(OFFSET_MARGIN),
                from,
                to
            ],
            |row| Ok((row.get::<_, i64>(0)?, row.get::<_, i64>(1)?)),
        )?;
        Ok(Totals {
            plays: u64::try_from(plays).unwrap_or_default(),
            heard_ms: u64::try_from(heard).unwrap_or_default(),
        })
    }

    /// The oldest kept play's start, on its own clock.
    fn first_play_ms(&self) -> Result<Option<i64>> {
        Ok(self.db.query_row(
            "SELECT MIN(started_at + utc_offset * 60000) FROM plays",
            [],
            |row| row.get(0),
        )?)
    }

    fn first_day(&self) -> Result<Option<NaiveDate>> {
        Ok(self.first_play_ms()?.map(|at| naive(at).date()))
    }

    fn track_json(&self, urn: &str) -> Result<Value> {
        let text: String =
            self.db
                .query_row("SELECT json FROM tracks WHERE urn = ?1", [urn], |row| {
                    row.get(0)
                })?;
        Ok(serde_json::from_str(&text)?)
    }

    /// Days in a row with music: the run going on now, and the longest.
    fn streak(&self, today: NaiveDate) -> Result<Streak> {
        let mut statement = self.db.prepare_cached(
            "SELECT DISTINCT strftime('%Y-%m-%d', started_at / 1000 + utc_offset * 60, 'unixepoch')
             FROM plays ORDER BY 1",
        )?;
        let days = statement
            .query_map([], |row| row.get::<_, String>(0))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        let days: Vec<NaiveDate> = days
            .iter()
            .filter_map(|day| NaiveDate::parse_from_str(day, "%Y-%m-%d").ok())
            .collect();
        Ok(streak_of(&days, today))
    }
}

/// Runs of days in a row in `days` (sorted, each once).
fn streak_of(days: &[NaiveDate], today: NaiveDate) -> Streak {
    let mut longest = 0;
    let mut run = 0;
    let mut last: Option<NaiveDate> = None;
    for &day in days {
        run = if last.is_some_and(|last| day - last == Duration::days(1)) {
            run + 1
        } else {
            1
        };
        longest = longest.max(run);
        last = Some(day);
    }
    // A run is still going when it reached today, or yesterday while today is young.
    let current = match last {
        Some(last) if last == today || last + Duration::days(1) == today => run,
        _ => 0,
    };
    Streak { current, longest }
}

/// The first day of `period` that holds `today`; `None` for everything kept.
fn period_start(period: Period, today: NaiveDate) -> Option<NaiveDate> {
    match period {
        Period::Week => {
            Some(today - Duration::days(i64::from(today.weekday().num_days_from_monday())))
        }
        Period::Month => today.with_day(1),
        Period::Year => NaiveDate::from_ymd_opt(today.year(), 1, 1),
        Period::All => None,
    }
}

/// The first day of the period before the one starting on `start`.
fn previous_start(period: Period, start: NaiveDate) -> NaiveDate {
    match period {
        Period::Week => start - Duration::days(7),
        Period::Month => start - Months::new(1),
        Period::Year => start - Months::new(12),
        Period::All => start,
    }
}

/// A wall-clock moment as milliseconds, the way plays' own clocks are compared.
fn local_ms(at: NaiveDateTime) -> i64 {
    at.and_utc().timestamp_millis()
}

fn midnight_ms(date: NaiveDate) -> i64 {
    local_ms(date.and_hms_opt(0, 0, 0).unwrap_or_default())
}

fn naive(local_ms: i64) -> NaiveDateTime {
    DateTime::from_timestamp_millis(local_ms)
        .unwrap_or_default()
        .naive_utc()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::setting::PlayExtra;
    use crate::store::{Heard, NewPlay, Outcome, Source};
    use serde_json::json;

    const MINUTE: i64 = 60_000;
    const HOUR: i64 = 60 * MINUTE;

    /// Wednesday 4 November 2026, 19:00 in Moscow, plus `minutes`.
    fn moscow(minutes: i64) -> Now {
        Now {
            utc_ms: 1_793_808_000_000 + minutes * MINUTE,
            offset_min: 180,
            zone: Some("Europe/Moscow".into()),
        }
    }

    fn days(n: i64) -> i64 {
        n * 24 * 60
    }

    fn track(id: u64, artist: u64, kind: SourceKind) -> NewPlay {
        NewPlay {
            urn: format!("soundcloud:tracks:{id}"),
            track: json!({
                "id": id, "title": format!("t{id}"),
                "user": { "id": artist, "username": format!("a{artist}"), "avatarUrl": format!("face{artist}") }
            }),
            duration_ms: 200_000,
            from_ms: 0,
            source: Source {
                kind,
                title: None,
                id: None,
            },
            added: false,
            extra: PlayExtra::default(),
        }
    }

    /// A play of track `id` by `artist` at `at`, from `kind`, ended as `outcome` after `heard_s`.
    fn play(
        diary: &mut Diary,
        (id, artist, kind): (u64, u64, SourceKind),
        at: &Now,
        outcome: Outcome,
        heard_s: u64,
    ) {
        let started = diary.start(&track(id, artist, kind), at).unwrap();
        let heard = Heard {
            position_ms: heard_s * 1000,
            listened_ms: heard_s * 1000,
        };
        diary
            .end(started, outcome, heard, at.utc_ms + 5 * MINUTE)
            .unwrap();
    }

    const LIKES: SourceKind = SourceKind::Likes;
    const MIX: SourceKind = SourceKind::Selection;

    #[test]
    fn an_empty_diary_counts_nothing_and_compares_with_nothing() {
        let diary = Diary::open_in_memory().unwrap();
        let stats = diary.stats(Period::Week, &moscow(0)).unwrap();
        assert_eq!(
            (stats.plays, stats.heard_ms, stats.tracks, stats.days),
            (0, 0, 0, 0)
        );
        assert_eq!(stats.from.as_deref(), Some("2026-11-02"), "Monday");
        assert_eq!(stats.span_days, 3, "Monday to Wednesday");
        assert_eq!(stats.previous, None);
        assert_eq!(stats.streak, Streak::default());
        assert!(stats.artists.is_empty() && stats.top.is_empty() && stats.sources.is_empty());
        assert_eq!((stats.hours.len(), stats.weekdays.len()), (24, 7));
        let all = diary.stats(Period::All, &moscow(0)).unwrap();
        assert_eq!((all.from, all.span_days), (None, 0));
    }

    #[test]
    fn a_week_counts_what_was_heard_and_how_it_ended() {
        let mut diary = Diary::open_in_memory().unwrap();
        // Sunday evening, last week: not this week.
        play(
            &mut diary,
            (9, 90, LIKES),
            &moscow(-days(3)),
            Outcome::Finished,
            200,
        );
        // Monday 00:30 (the night into the 2nd), this week.
        play(
            &mut diary,
            (1, 10, LIKES),
            &moscow(-days(3) + 5 * 60 + 30),
            Outcome::Finished,
            200,
        );
        play(
            &mut diary,
            (2, 20, MIX),
            &moscow(-days(1)),
            Outcome::Skipped,
            12,
        );
        play(&mut diary, (1, 10, MIX), &moscow(0), Outcome::Again, 180);
        play(&mut diary, (3, 10, MIX), &moscow(10), Outcome::Rejected, 5);
        play(&mut diary, (4, 30, MIX), &moscow(20), Outcome::Stopped, 60);
        // Still playing: counted, with what it has heard so far.
        diary.start(&track(5, 30, MIX), &moscow(30)).unwrap();

        let stats = diary.stats(Period::Week, &moscow(35)).unwrap();
        assert_eq!(stats.plays, 6);
        assert_eq!(stats.heard_ms, (200 + 12 + 180 + 5 + 60) * 1000);
        assert_eq!(stats.tracks, 5);
        assert_eq!((stats.days, stats.span_days), (3, 3));
        assert_eq!(
            stats.endings,
            Endings {
                finished: 2,
                skipped: 2,
                other: 2
            }
        );
        // By the clock they played on: 00:30 and 19:xx; Monday, Tuesday, Wednesday.
        assert_eq!(stats.hours[0], 200_000);
        assert_eq!(stats.hours[19], (12 + 180 + 5 + 60) * 1000);
        assert_eq!(stats.hours.iter().sum::<u64>(), stats.heard_ms);
        assert_eq!(&stats.weekdays[..3], [200_000, 12_000, 245_000]);
        assert_eq!(stats.weekdays[6], 0, "last Sunday is last week's");
    }

    #[test]
    fn the_most_heard_come_first_with_faces_and_sources() {
        let mut diary = Diary::open_in_memory().unwrap();
        play(
            &mut diary,
            (1, 10, LIKES),
            &moscow(0),
            Outcome::Finished,
            200,
        );
        play(
            &mut diary,
            (1, 10, LIKES),
            &moscow(5),
            Outcome::Finished,
            200,
        );
        play(&mut diary, (2, 20, MIX), &moscow(10), Outcome::Skipped, 10);
        play(&mut diary, (2, 20, MIX), &moscow(11), Outcome::Skipped, 10);
        play(&mut diary, (2, 20, MIX), &moscow(12), Outcome::Skipped, 10);
        play(
            &mut diary,
            (3, 10, MIX),
            &moscow(15),
            Outcome::Finished,
            150,
        );

        let stats = diary.stats(Period::Week, &moscow(20)).unwrap();
        let top: Vec<_> = stats
            .top
            .iter()
            .map(|t| (t.track["id"].as_u64().unwrap(), t.plays, t.finished))
            .collect();
        // Heard time leads: three skips weigh less than one track heard out.
        assert_eq!(top, [(1, 2, 2), (3, 1, 1), (2, 3, 0)]);
        let artists: Vec<_> = stats
            .artists
            .iter()
            .map(|a| (a.user["username"].as_str().unwrap(), a.plays, a.heard_ms))
            .collect();
        assert_eq!(artists, [("a10", 3, 550_000), ("a20", 3, 30_000)]);
        assert_eq!(stats.artists[0].user["avatarUrl"], "face10");
        let sources: Vec<_> = stats.sources.iter().map(|s| (s.kind, s.plays)).collect();
        assert_eq!(sources, [(LIKES, 2), (MIX, 4)]);
    }

    #[test]
    fn last_week_is_compared_up_to_the_same_moment() {
        let mut diary = Diary::open_in_memory().unwrap();
        // Last Monday: the diary reaches back to last week's start.
        play(
            &mut diary,
            (1, 10, LIKES),
            &moscow(-days(9)),
            Outcome::Finished,
            100,
        );
        // Last Wednesday, an hour earlier than now: counted.
        play(
            &mut diary,
            (2, 10, LIKES),
            &moscow(-days(7) - 60),
            Outcome::Finished,
            50,
        );
        // Last Wednesday, an hour later than now: not yet, by this week's clock.
        play(
            &mut diary,
            (3, 10, LIKES),
            &moscow(-days(7) + 60),
            Outcome::Finished,
            70,
        );
        play(
            &mut diary,
            (4, 10, LIKES),
            &moscow(0),
            Outcome::Finished,
            30,
        );

        let stats = diary.stats(Period::Week, &moscow(5)).unwrap();
        assert_eq!(
            stats.previous,
            Some(Totals {
                plays: 2,
                heard_ms: 150_000
            })
        );
        assert_eq!(stats.heard_ms, 30_000);
        // Everything kept has nothing before it to compare with.
        assert_eq!(diary.stats(Period::All, &moscow(5)).unwrap().previous, None);
    }

    #[test]
    fn a_diary_younger_than_the_last_period_does_not_compare() {
        let mut diary = Diary::open_in_memory().unwrap();
        // Started last Tuesday: last week is only partly written.
        play(
            &mut diary,
            (1, 10, LIKES),
            &moscow(-days(8)),
            Outcome::Finished,
            100,
        );
        play(
            &mut diary,
            (2, 10, LIKES),
            &moscow(0),
            Outcome::Finished,
            100,
        );
        assert_eq!(
            diary.stats(Period::Week, &moscow(5)).unwrap().previous,
            None
        );
        // A month: from 1 November; October is not in the diary either.
        let month = diary.stats(Period::Month, &moscow(5)).unwrap();
        assert_eq!(month.from.as_deref(), Some("2026-11-01"));
        assert_eq!((month.plays, month.span_days, month.previous), (1, 4, None));
        let year = diary.stats(Period::Year, &moscow(5)).unwrap();
        assert_eq!(year.from.as_deref(), Some("2026-01-01"));
        assert_eq!(year.span_days, 308);
        // Everything kept spans from the first play's day to today.
        let all = diary.stats(Period::All, &moscow(5)).unwrap();
        assert_eq!((all.plays, all.span_days), (2, 9));
    }

    #[test]
    fn a_month_starts_on_the_first_by_the_plays_own_clock() {
        let mut diary = Diary::open_in_memory().unwrap();
        // 31 October, 23:30 in Moscow (20:30 UTC): October's.
        let october = Now {
            utc_ms: moscow(0).utc_ms - days(4) * MINUTE + 4 * HOUR + 30 * MINUTE,
            ..moscow(0)
        };
        play(&mut diary, (1, 10, LIKES), &october, Outcome::Finished, 100);
        // The same instant on a clock three hours further on is 1 November.
        let further = Now {
            offset_min: 360,
            ..october.clone()
        };
        play(&mut diary, (2, 10, LIKES), &further, Outcome::Finished, 100);
        let month = diary.stats(Period::Month, &moscow(0)).unwrap();
        assert_eq!(month.plays, 1);
        assert_eq!(month.top[0].track["id"], 2);
        assert_eq!(month.hours[2], 100_000, "02:30 on its own clock");
    }

    #[test]
    fn days_in_a_row_go_on_until_a_day_is_missed() {
        let date = |d: u32| NaiveDate::from_ymd_opt(2026, 11, d).unwrap();
        let days = [1, 2, 3, 5, 6, 7, 8].map(date);
        assert_eq!(
            streak_of(&days, date(8)),
            Streak {
                current: 4,
                longest: 4
            }
        );
        // Nothing yet today: yesterday's run still counts.
        assert_eq!(streak_of(&days, date(9)).current, 4);
        // A day missed breaks it; the longest stays.
        assert_eq!(
            streak_of(&days, date(10)),
            Streak {
                current: 0,
                longest: 4
            }
        );
        assert_eq!(streak_of(&[1, 2, 3, 5].map(date), date(5)).longest, 3);
        assert_eq!(streak_of(&[], date(5)), Streak::default());
    }

    #[test]
    fn the_streak_is_read_from_the_diary() {
        let mut diary = Diary::open_in_memory().unwrap();
        for day in [-3, -2, -1, 0] {
            play(
                &mut diary,
                (1, 10, LIKES),
                &moscow(days(day)),
                Outcome::Finished,
                10,
            );
        }
        play(
            &mut diary,
            (1, 10, LIKES),
            &moscow(days(-10)),
            Outcome::Finished,
            10,
        );
        let stats = diary.stats(Period::Week, &moscow(5)).unwrap();
        assert_eq!(
            stats.streak,
            Streak {
                current: 4,
                longest: 4
            }
        );
    }

    #[test]
    fn periods_read_as_the_frontend_names_them() {
        let period: Period = serde_json::from_value(json!("month")).unwrap();
        assert_eq!(period, Period::Month);
        assert_eq!(
            previous_start(Period::Month, NaiveDate::from_ymd_opt(2026, 3, 1).unwrap()),
            NaiveDate::from_ymd_opt(2026, 2, 1).unwrap()
        );
    }
}
