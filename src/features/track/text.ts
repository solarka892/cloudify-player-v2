import type { Comment, Track } from "@/api/types";
import { locale, tr } from "@/i18n";
import { formatSeconds } from "@/ui/format";

// How a track's own page reads its numbers and moments, in the chosen language.

const compacts = new Map<string, Intl.NumberFormat>();

/** `1234567` → «1,2 млн» / "1.2M", `34012` → «34 тыс.» / "34K", small numbers as they are. */
export function compactCount(value: number): string {
  const at = locale();
  let compact = compacts.get(at);
  if (!compact) {
    compact = new Intl.NumberFormat(at, { notation: "compact", maximumFractionDigits: 1 });
    compacts.set(at, compact);
  }
  return compact.format(value);
}

/**
 * What SoundCloud counted for the track, in words: «1,2 млн прослушиваний»,
 * «34 тыс. лайков»… A count SoundCloud did not send is left out; a zero is said.
 */
export function statsOf(track: Track): string[] {
  const words = tr().track.stats;
  const lines: [number | null, (n: number, shown: string) => string][] = [
    [track.playbackCount, words.plays],
    [track.likesCount, words.likes],
    [track.repostsCount, words.reposts],
    [track.commentCount, words.comments],
  ];
  // The word agrees with the count as it is shown: «1,1 тыс. репостов».
  return lines.flatMap(([count, say]) => (count == null ? [] : [say(count, compactCount(count))]));
}

/** The year the track went up on SoundCloud, if it says. */
export function yearOf(track: Track): number | null {
  if (!track.createdAt) return null;
  const date = new Date(track.createdAt);
  return Number.isNaN(date.getTime()) ? null : date.getFullYear();
}

/** Where in the track a timed comment was left, as «1:23»; `null` for an untimed one. */
export function momentOf(comment: Comment): string | null {
  return comment.timestampMs == null ? null : formatSeconds(comment.timestampMs / 1000);
}

/** A timed comment placed on the track: `at` runs from 0 (the start) to 1 (the end). */
export interface Mark {
  comment: Comment;
  at: number;
}

/**
 * Timed comments as marks along the track, at most `slots` of them: the track
 * is cut into that many even slots and each keeps its newest comment, so marks
 * never pile up into one blot.
 */
export function marksOf(comments: readonly Comment[], durationMs: number, slots: number): Mark[] {
  if (durationMs <= 0 || slots <= 0) return [];
  const bySlot = new Map<number, Mark>();
  for (const comment of comments) {
    if (comment.timestampMs == null || comment.timestampMs < 0) continue;
    const at = Math.min(1, comment.timestampMs / durationMs);
    const slot = Math.min(slots - 1, Math.floor(at * slots));
    // Comments come newest first: the first one met in a slot stays.
    if (!bySlot.has(slot)) bySlot.set(slot, { comment, at });
  }
  return [...bySlot.values()].sort((a, b) => a.at - b.at);
}
