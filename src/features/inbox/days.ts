import type { Message } from "@/api/types";
import { dayDate, todayKey } from "@/features/diary/days";
import { tr } from "@/i18n";
import { shortDate } from "@/ui/format";

// When things in the inbox happened, read on this computer's clock: groups of
// days («Сегодня», «Вчера», «4 ноября») and short «how long ago» words.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Milliseconds since 1970, or `null` for no time or one that does not read. */
export function timeOf(iso: string | null): number | null {
  if (!iso) return null;
  const at = Date.parse(iso);
  return Number.isNaN(at) ? null : at;
}

/** The day a time falls on here: `2026-11-12`. */
export function localDay(iso: string | null): string | null {
  const at = timeOf(iso);
  return at === null ? null : todayKey(new Date(at));
}

/** «Сегодня», «Вчера», else the date: «4 ноября», with the year once it is not this one. */
export function dayTitle(key: string, now: Date = new Date()): string {
  const words = tr().inbox;
  const today = todayKey(now);
  if (key === today) return words.today;
  const yesterday = todayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  if (key === yesterday) return words.yesterday;
  return dayDate(key, today);
}

/** Items of one day; it is named at render (`groupTitle`), in the language of that moment. */
export interface DayGroup<T> {
  /** `2026-11-12`, or `""` for what has no date. */
  key: string;
  items: T[];
}

/** A group's title: «Сегодня», «Вчера», «4 ноября», or «Без даты» for what has no date. */
export function groupTitle(key: string, now: Date = new Date()): string {
  return key ? dayTitle(key, now) : tr().inbox.undated;
}

/**
 * Newest first, in groups by day on this computer's clock. What has no date
 * keeps its order and comes last, under «Без даты».
 */
export function byDay<T>(items: readonly T[], at: (item: T) => string | null): DayGroup<T>[] {
  const dated = items
    .map((item, order) => ({ item, order, time: timeOf(at(item)) }))
    .sort((a, b) => {
      if (a.time === null || b.time === null) {
        return a.time === b.time ? a.order - b.order : a.time === null ? 1 : -1;
      }
      return b.time - a.time || a.order - b.order;
    });
  const groups: DayGroup<T>[] = [];
  for (const { item, time } of dated) {
    const key = time === null ? "" : todayKey(new Date(time));
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = { key, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

/**
 * Items already in reading order, cut where the day changes: a conversation's
 * day separators. What has no date stays with the run before it (a run of
 * them at the very start has no day, and no title over it).
 */
export function runsByDay<T>(items: readonly T[], at: (item: T) => string | null): DayGroup<T>[] {
  const runs: DayGroup<T>[] = [];
  for (const item of items) {
    const key = localDay(at(item));
    let run = runs[runs.length - 1];
    if (!run || (key !== null && run.key !== key)) {
      run = { key: key ?? "", items: [] };
      runs.push(run);
    }
    run.items.push(item);
  }
  return runs;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The clock here: «21:40». */
export function clock(iso: string | null): string {
  const at = timeOf(iso);
  if (at === null) return "";
  const date = new Date(at);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Within the last day, how long ago: «только что», «5 мин назад», «3 ч назад»; else `null`. */
function lately(at: number, now: number): string | null {
  const words = tr().common;
  const since = now - at;
  if (since < MINUTE) return words.justNow;
  if (since < HOUR) return words.minutesAgo(Math.floor(since / MINUTE));
  if (since < DAY) return words.hoursAgo(Math.floor(since / HOUR));
  return null;
}

/**
 * How long ago, for a row under its day's title: «5 мин назад», «3 ч назад»;
 * older than a day, the day's title already says when, so the clock.
 */
export function agoWords(iso: string | null, now: Date = new Date()): string {
  const at = timeOf(iso);
  if (at === null) return "";
  return lately(at, now.getTime()) ?? clock(iso);
}

/**
 * When, for a conversation with no day's title above it: «5 мин назад»,
 * «3 ч назад», then «вчера», «3 дня назад», «12 окт».
 */
export function whenWords(iso: string | null, now: Date = new Date()): string {
  const at = timeOf(iso);
  if (at === null || iso === null) return "";
  return lately(at, now.getTime()) ?? shortDate(iso, now);
}

/**
 * A conversation as it is read, oldest at the top. Messages that say when are
 * put in time order (SoundCloud's own order is not known); with no times at
 * all, its order is taken as newest first, like its other lists. A message
 * with no time stays beside its neighbour from SoundCloud's list.
 */
export function chatOrder(messages: readonly Message[]): Message[] {
  const times = messages.map((message) => timeOf(message.sentAt));
  if (times.every((time) => time === null)) return [...messages].reverse();
  const near = times.map((time, i) => {
    if (time !== null) return time;
    for (let step = 1; step < times.length; step++) {
      const found = times[i + step] ?? times[i - step];
      if (found !== null && found !== undefined) return found;
    }
    return 0;
  });
  return messages
    .map((message, i) => ({ message, i, at: near[i] ?? 0 }))
    .sort((a, b) => a.at - b.at || b.i - a.i)
    .map(({ message }) => message);
}
