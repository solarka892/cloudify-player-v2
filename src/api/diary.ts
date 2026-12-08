import { call } from "@/api/invoke";
import type {
  DaySummary,
  DiaryCity,
  DiaryPage,
  DiarySettings,
  DiaryStats,
  DiaryTaste,
  Heard,
  PlayOutcome,
  PlaySource,
  StatsPeriod,
  Track,
} from "@/api/types";

// The listening diary: a file on this computer that only Rust reads and writes.
// Nothing here goes to SoundCloud or anywhere else.

/** A play whose sound has just started. */
export interface StartPlay {
  track: Track;
  source: PlaySource;
  /** Put next by hand («Играть следующим»). */
  added: boolean;
  /** Where in the track the sound began. */
  fromMs: number;
  /** What the person chose that the play's setting keeps (none in older callers). */
  extra?: {
    activity: string | null;
    weather: { kind: string; temp: number } | null;
    mood: { hard: number; dark: number } | null;
    context: boolean | null;
  };
}

/** Writes down a play that has just started sounding; resolves to its id. */
export function diaryStart(play: StartPlay): Promise<number> {
  return call<number>("diary_start", { play });
}

/** How far a play has got. */
export function diaryProgress(id: number, heard: Heard): Promise<void> {
  return call<void>("diary_progress", { id, heard });
}

/** Closes a play with how it ended; a closed play stays as it was. */
export function diaryEnd(id: number, outcome: PlayOutcome, heard: Heard): Promise<void> {
  return call<void>("diary_end", { id, outcome, heard });
}

/** The track was liked, or the like taken back, while this play went on. */
export function diaryLiked(id: number, liked: boolean): Promise<void> {
  return call<void>("diary_liked", { id, liked });
}

/** «Больше такого» was pressed, or taken back, while this play went on. */
export function diaryMore(id: number, more: boolean): Promise<void> {
  return call<void>("diary_more", { id, more });
}

/** «Не то» taken back: the play reads as skipped; `false` when it was not a «не то». */
export function diaryUnreject(id: number): Promise<boolean> {
  return call<boolean>("diary_unreject", { id });
}

/** What «Подборка» learns from: every closed play as numbers, and the tracks it can offer back. */
export function diaryTaste(): Promise<DiaryTaste> {
  return call<DiaryTaste>("diary_taste");
}

/**
 * Plays, newest first; `before` is the `next` of the page before. With `find`,
 * only plays of tracks whose title or artist holds those words, in any case.
 */
export function diaryPlays(
  before: string | null = null,
  limit?: number,
  find?: string,
): Promise<DiaryPage> {
  return call<DiaryPage>("diary_plays", { before, limit: limit ?? null, find: find || null });
}

/** The latest days that have plays, newest first: how much was played on each. */
export function diaryDays(limit = 31): Promise<DaySummary[]> {
  return call<DaySummary[]>("diary_days", { limit });
}

/** «Статистика» for this week, month, year or all kept, counted in Rust. */
export function diaryStats(period: StatsPeriod): Promise<DiaryStats> {
  return call<DiaryStats>("diary_stats", { period });
}

/** How long plays are kept, the place the sun is worked out for, how much is kept. */
export function diarySettings(): Promise<DiarySettings> {
  return call<DiarySettings>("diary_settings");
}

/** Keeps plays this many days (`null`: always); resolves to how many older ones went. */
export function diaryKeep(days: number | null): Promise<number> {
  return call<number>("diary_keep", { days });
}

/** Names the city the sun is worked out for; `null` goes back to the time zone. */
export function diaryCity(city: DiaryCity | null): Promise<void> {
  return call<void>("diary_city", { city });
}

/** Takes one play out of the diary. */
export function diaryForget(id: number): Promise<void> {
  return call<void>("diary_forget", { id });
}

/** Erases every play; how long to keep and the city stay. */
export function diaryClear(): Promise<void> {
  return call<void>("diary_clear");
}
