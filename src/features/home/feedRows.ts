import type { FeedItem, Track, TrackOrPlaylist, User } from "@/api/types";
import type { QueueSource } from "@/features/player/store";

// «Лента»: what the people you follow posted and reposted, newest first. The
// same track often comes in more than once — posted by its artist, then
// reposted by others you follow — and the feed shows it once.

/** The feed as where a track came from: «из ленты» (what a row's «…» puts on names it so). */
export const FEED: QueueSource = { kind: "feed" };

/** One row of the feed: a track or a playlist, once however many times it came in. */
export interface FeedRow {
  /** Its URN (`soundcloud:tracks:1`): the same thing is the same row. */
  key: string;
  item: TrackOrPlaylist;
  /** When it came in last: the feed is newest first, so the first time it shows. */
  at: string | null;
  /** Who reposted it, the latest first, each once; its own uploader is not counted. */
  reposters: User[];
}

/**
 * The feed's entries as rows: each track or playlist once, where it first
 * shows, with everyone who reposted it. Rows already made keep their place as
 * more pages come in; a later page only adds names to them.
 */
export function feedRows(items: readonly FeedItem[]): FeedRow[] {
  const rows: FeedRow[] = [];
  const byKey = new Map<string, FeedRow>();
  for (const entry of items) {
    const key = entry.item.urn;
    let row = byKey.get(key);
    if (!row) {
      row = { key, item: entry.item, at: entry.createdAt, reposters: [] };
      byKey.set(key, row);
      rows.push(row);
    }
    const by = entry.repostedBy;
    // An artist reposting their own track is still only their own post.
    if (!by || by.id === entry.item.user?.id) continue;
    if (!row.reposters.some((known) => known.id === by.id)) row.reposters.push(by);
  }
  return rows;
}

/** The feed's tracks in its order, each once: what plays when one of its rows is pressed. */
export function feedTracks(rows: readonly FeedRow[]): Track[] {
  return rows.flatMap((row) => (row.item.kind === "track" ? [row.item] : []));
}

/**
 * Whom «репост от …» names: one or two people, and how many more there are
 * («репост от Маши и ещё 2»). `null` when nobody reposted it.
 */
export function repostNames(
  reposters: readonly User[],
): { shown: readonly User[]; more: number } | null {
  if (reposters.length === 0) return null;
  if (reposters.length <= 2) return { shown: reposters, more: 0 };
  return { shown: reposters.slice(0, 1), more: reposters.length - 1 };
}
