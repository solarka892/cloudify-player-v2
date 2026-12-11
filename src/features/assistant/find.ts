import type { InfiniteData } from "@tanstack/react-query";
import type { TrackFilter } from "@/api/ai";
import { diaryPlays } from "@/api/diary";
import { myLikes } from "@/api/library";
import type { LikedTrack, Page, Track } from "@/api/types";
import { queryClient } from "@/app/queryClient";
import { useUnliked } from "@/features/library/unliked";
import { artistNames } from "@/features/selection/engine";
import { squash } from "@/features/selection/focus";
import type { Taste } from "@/features/selection/taste";

// Which tracks a step is about. The model never sees the library: it says
// «liked in September 2025, by this artist, never heard to the end», and
// here the app finds them in the whole list of likes, or in the diary.

/** A track and when it was liked (or last played), ms since 1970. */
export interface Found {
  track: Track;
  at: number | null;
}

/** The first moment of a `YYYY-MM-DD` day, here. */
export function dayStart(day: string): number {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1).getTime();
}

/** The first moment of the day after. */
export function dayEnd(day: string): number {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, (date ?? 1) + 1).getTime();
}

/** Heard to the end at least once, by the diary. */
function finished(taste: Taste | null, id: number): boolean {
  const e = taste?.tracks.get(id);
  return e !== undefined && e.finished + e.again + e.late > 0;
}

function byArtist(track: Track, wanted: string): boolean {
  const key = squash(wanted);
  if (!key) return true;
  const names = [track.user?.username ?? "", ...artistNames(track)].map(squash);
  return names.some((name) => name.includes(key)) || squash(track.title).includes(key);
}

/** Whether one track fits every part of the filter that was given. */
export function fits(filter: TrackFilter, found: Found, taste: Taste | null): boolean {
  const { track, at } = found;
  if (filter.since && (at === null || at < dayStart(filter.since))) return false;
  if (filter.until && (at === null || at >= dayEnd(filter.until))) return false;
  if (filter.artist && !byArtist(track, filter.artist)) return false;
  if (filter.genre) {
    const wanted = squash(filter.genre);
    const words = [track.genre ?? "", ...track.tags].map(squash);
    if (!words.some((word) => word.includes(wanted))) return false;
  }
  if (filter.title && !squash(track.title).includes(squash(filter.title))) return false;
  if (filter.neverFinished && finished(taste, track.id)) return false;
  const minutes = (track.fullDurationMs || track.durationMs) / 60_000;
  if (filter.longerThan !== null && minutes <= filter.longerThan) return false;
  if (filter.shorterThan !== null && minutes >= filter.shorterThan) return false;
  return true;
}

/** The tracks a filter finds among `items` (newest first), cut to its limit. */
export function pick(filter: TrackFilter, items: readonly Found[], taste: Taste | null): Track[] {
  const all = items.filter((found) => fits(filter, found, taste)).map((found) => found.track);
  if (filter.limit === null) return all;
  return filter.oldest ? all.slice(-filter.limit).reverse() : all.slice(0, filter.limit);
}

const LIKES_KEY = ["library", "likes", "all"];

/** Every like, newest first: what the library already loaded, and the rest. */
export async function allLikes(): Promise<Found[]> {
  const cached = queryClient.getQueryData<InfiniteData<Page<LikedTrack>, string | null>>(LIKES_KEY);
  const pages: Page<LikedTrack>[] = [...(cached?.pages ?? [])];
  if (pages.length === 0) pages.push(await myLikes({ limit: 200 }));
  // Safe against a list that never ends: 200 pages of 200 is 40 000 likes.
  for (let next = pages.at(-1)?.next; next && pages.length < 200; next = pages.at(-1)?.next) {
    pages.push(await myLikes({ cursor: next }));
  }
  const gone = useUnliked.getState().ids;
  return pages
    .flatMap((page) => page.items)
    .filter((like) => !gone.has(like.track.id))
    .map((like) => ({ track: like.track, at: like.likedAt ? Date.parse(like.likedAt) : null }));
}

/** What was played, latest play of each track first, back to `since` (or all kept). */
export async function playedSince(since: string | null): Promise<Found[]> {
  const from = since ? dayStart(since) : 0;
  const seen = new Map<number, Found>();
  let before: string | null = null;
  for (let page = 0; page < 100; page++) {
    const got = await diaryPlays(before, 500);
    for (const play of got.items) {
      if (!seen.has(play.track.id))
        seen.set(play.track.id, { track: play.track, at: play.startedAt });
    }
    const last = got.items.at(-1);
    if (!got.next || !last || last.startedAt < from) break;
    before = got.next;
  }
  return [...seen.values()];
}

/** The tracks the filter finds, from wherever it looks. */
export async function find(filter: TrackFilter, taste: Taste | null): Promise<Track[]> {
  const items = filter.from === "played" ? await playedSince(filter.since) : await allLikes();
  return pick(filter, items, taste);
}
