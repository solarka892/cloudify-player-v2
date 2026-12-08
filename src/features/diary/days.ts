import type { PartOfDay, Play, PlaySource } from "@/api/types";
import { tr } from "@/i18n";
import { formatSeconds } from "@/ui/format";

// The diary read the way people remember: by days, and inside a day by its
// night, morning, day and evening, newest first. A play is placed by the clock
// where it was played (its own offset), so the evenings of a trip stay evenings.
// Every word is read from the dictionary when it is asked for.

const MINUTE = 60_000;

const pad = (n: number) => String(n).padStart(2, "0");

/** The wall clock a play started at, read with the UTC getters. */
const wall = (play: Play) => new Date(play.startedAt + play.utcOffset * MINUTE);

/** The day a play belongs to on its own clock: `2026-11-04`. */
export function dayOf(play: Play): string {
  return wall(play).toISOString().slice(0, 10);
}

/** When it started on its own clock: `03:40`. */
export function clockOf(play: Play): string {
  const at = wall(play);
  return `${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`;
}

/** When it stopped sounding (or sounds now), on its own clock. */
function endClockOf(play: Play): string {
  const at = new Date((play.endedAt ?? play.startedAt + play.listenedMs) + play.utcOffset * MINUTE);
  return `${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`;
}

export function partOf(play: Play): PartOfDay {
  const hour = wall(play).getUTCHours();
  return hour < 6 ? "night" : hour < 12 ? "morning" : hour < 18 ? "day" : "evening";
}

/** Today on this computer's clock: `2026-11-04`. */
export function todayKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const dateOfKey = (key: string) => new Date(`${key}T00:00:00Z`);

function shiftKey(key: string, days: number): string {
  const at = dateOfKey(key);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/** «Сегодня», «Вчера», else the weekday: «Понедельник». */
export function dayWord(key: string, today: string): string {
  const words = tr().diary;
  if (key === today) return words.today;
  if (key === shiftKey(today, -1)) return words.yesterday;
  return words.weekdays[dateOfKey(key).getUTCDay()] ?? "";
}

/** «4 ноября», with the year once it is not this one: «4 ноября 2025». */
export function dayDate(key: string, today: string): string {
  const at = dateOfKey(key);
  const year = key.slice(0, 4) === today.slice(0, 4) ? null : at.getUTCFullYear();
  return tr().diary.date(at.getUTCDate(), at.getUTCMonth(), year);
}

/** The day of the month alone, for the strip of days. */
export function dayNumber(key: string): number {
  return dateOfKey(key).getUTCDate();
}

/** Monday starts a week on the strip of days. */
export function isMonday(key: string): boolean {
  return dateOfKey(key).getUTCDay() === 1;
}

export function isWeekend(key: string): boolean {
  const day = dateOfKey(key).getUTCDay();
  return day === 0 || day === 6;
}

/** The `count` days up to and including `last`, oldest first. */
export function daysUpTo(last: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => shiftKey(last, i - count + 1));
}

/** «Ночь на 4-е» (a night belongs to the day it ends in), «Утро», «День», «Вечер». */
export function partName(part: PartOfDay, key: string): string {
  return tr().diary.partName(part, dayNumber(key));
}

/** What the player names a part played again: «ночь на 4-е», «вечер 3 ноября». */
export function partTitle(part: PartOfDay, key: string, today: string): string {
  return tr().diary.partTitle(part, dayNumber(key), dayDate(key, today));
}

/** Light, dusk (the sun under the horizon by up to 6°) or dark, by the sun's height. */
export type Sky = "light" | "dusk" | "dark";

export function skyOf(sun: number | null): Sky | null {
  if (sun === null) return null;
  return sun > 0 ? "light" : sun > -6 ? "dusk" : "dark";
}

/** A minute of the day as a clock: 462 → «7:42». */
export function minuteClock(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${pad(minutes % 60)}`;
}

/** «9 ч 02 мин»: how long the light lasted. */
export function lightLength(rise: number, set: number): string {
  const minutes = (set - rise + 1440) % 1440;
  return tr().diary.lightLength(Math.floor(minutes / 60), minutes % 60);
}

/** A part of a day; it is named at render (`partName`), in the language of that moment. */
export interface PartGroup {
  /** `2026-11-04:night`. */
  key: string;
  day: string;
  part: PartOfDay;
  /** Newest first. */
  plays: Play[];
  /** «00:22–03:41». */
  span: string;
  heardMs: number;
  finished: number;
  /** What the sky was through most of it, when the place was known. */
  sky: Sky | null;
}

export interface DayGroup {
  key: string;
  count: number;
  heardMs: number;
  /** Sunrise and sunset on the day's clock, in minutes, when known. */
  rise: number | null;
  set: number | null;
  /** Newest first: evening, day, morning, night. */
  parts: PartGroup[];
}

const isFinished = (play: Play) => play.outcome === "finished" || play.outcome === "again";

/** Plays (newest first) as days of parts, newest first all the way down. */
export function groupDays(plays: readonly Play[]): DayGroup[] {
  const days: DayGroup[] = [];
  const index = new Map<string, DayGroup>();
  const parts = new Map<string, PartGroup>();
  for (const play of plays) {
    const key = dayOf(play);
    let day = index.get(key);
    if (!day) {
      day = { key, count: 0, heardMs: 0, rise: null, set: null, parts: [] };
      index.set(key, day);
      days.push(day);
    }
    day.count += 1;
    day.heardMs += play.listenedMs;
    if (day.rise === null && play.setting.rise !== null && play.setting.set !== null) {
      day.rise = play.setting.rise;
      day.set = play.setting.set;
    }
    const part = partOf(play);
    const partKey = `${key}:${part}`;
    let group = parts.get(partKey);
    if (!group) {
      group = {
        key: partKey,
        day: key,
        part,
        plays: [],
        span: "",
        heardMs: 0,
        finished: 0,
        sky: null,
      };
      parts.set(partKey, group);
      day.parts.push(group);
    }
    group.plays.push(play);
    group.heardMs += play.listenedMs;
    if (isFinished(play)) group.finished += 1;
  }
  for (const group of parts.values()) {
    const newest = group.plays[0];
    const oldest = group.plays.at(-1);
    if (newest && oldest) {
      const from = clockOf(oldest);
      const to = endClockOf(newest);
      group.span = from === to ? from : `${from}–${to}`;
    }
    const skies = new Map<Sky, number>();
    for (const play of group.plays) {
      const sky = skyOf(play.setting.sun);
      if (sky) skies.set(sky, (skies.get(sky) ?? 0) + 1);
    }
    group.sky = [...skies.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }
  return days;
}

/** How a play ended, as a row says it, with how far it got (0…1). */
export interface Ending {
  tone: "done" | "left" | "live";
  text: string;
  share: number;
  /** Heard to the end and started again. */
  again: boolean;
}

/**
 * `live`: where the player is in it now, when it is the one sounding. An open
 * play the player is not on (the window was reloaded mid-song) reads as
 * stopped, which is how it will be closed.
 */
export function endingOf(play: Play, live?: { position: number; playing: boolean }): Ending {
  const words = tr().diary.ending;
  const length = Math.max(1, play.durationMs);
  const at = (ms: number) => formatSeconds(ms / 1000);
  switch (play.outcome) {
    case null: {
      if (!live) return endingOf({ ...play, outcome: "stopped" });
      const where = at(live.position * 1000);
      return {
        tone: "live",
        text: live.playing ? words.playing(where) : words.paused(where),
        share: (live.position * 1000) / length,
        again: false,
      };
    }
    case "finished":
      return { tone: "done", text: words.finished, share: 1, again: false };
    case "again":
      return { tone: "done", text: words.finished, share: 1, again: true };
    case "skipped":
      return {
        tone: "left",
        text: words.skipped(at(play.positionMs)),
        share: play.positionMs / length,
        again: false,
      };
    case "rejected":
      return {
        tone: "left",
        text: words.rejected(at(play.positionMs)),
        share: play.positionMs / length,
        again: false,
      };
    case "stopped":
      return {
        tone: "left",
        text: words.stopped(at(play.positionMs)),
        share: play.positionMs / length,
        again: false,
      };
  }
}

/** Where a play came from, as a row says it: «из лайков», ««ночь на 14-е»». */
export function sourceWords(source: PlaySource): string {
  return tr().diary.source[source.kind](source.title);
}
