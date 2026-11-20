import type { LucideIcon } from "lucide-react";
import type { Track } from "@/api/types";
import { type Entry, entry, type Hit, search } from "@/features/command/match";
import type { Ran } from "@/features/command/store";
import { fold } from "@/features/library/filter";
import type { Cap } from "@/features/player/hotkeys";
import { type Words, wordsIn } from "@/i18n";
import { LANGS } from "@/i18n/lang";

// What the command line lists for what is typed: the app's commands, places
// and the person's own tracks, matched here, then SoundCloud's answers last.

export type RowKind = "command" | "place" | "track" | "online";

/** One line of the command line: something it can do, open or play. */
export interface Row {
  /** Stable across keystrokes: rows that stay keep their place on screen. */
  id: string;
  kind: RowKind;
  title: string;
  /** The line under the title; a track's is its artist and how it is yours. */
  line?: string;
  icon?: LucideIcon;
  /** A cover or a face instead of the icon. */
  art?: string | null;
  /** A person's face is round. */
  round?: boolean;
  /** The key that does the same outside the line. */
  keys?: readonly Cap[];
  /** How things stand now: «сейчас выключен», «80 %». */
  state?: string;
  /** Needs SoundCloud: why, in the words the line says without a network instead of running. */
  net?: string;
  /** Why it can't be done now, network aside. */
  blocked?: string;
  /** Runs and leaves the line open (louder, quieter): you can press it again. */
  keepOpen?: boolean;
  track?: Track;
  /** What was typed, for a completion that shows the rest brighter. */
  typed?: string;
  /** The artist, matched as a second field. */
  artist?: string;
  /** Other words it answers to. */
  aliases?: readonly string[];
  /** Below 1 when it only borrows another's name (see `EntryText`). */
  weight?: number;
  /** `next`: a track goes right after the playing one (⌘Enter) instead of playing now. */
  run: (next: boolean) => void;
}

/** A row as the line shows it: what matched in it. */
export interface Shown {
  row: Row;
  hits: Hit[];
}

/** A group of the list; its name is said by the view, in the chosen language. */
export type GroupId = "command" | "track" | "place" | "online" | "recent" | "now" | "searches";

export interface Group {
  id: GroupId;
  rows: Shown[];
}

export interface Lines {
  groups: Group[];
  /** Every row in the order shown: the arrows walk this. */
  rows: Shown[];
  /** What was typed was read in the other keyboard layout as this. */
  layout: string | null;
  /** Nothing typed: what was run lately and what fits now. */
  empty: boolean;
}

/**
 * A row's name as every language says it, for its `aliases`: the line finds it
 * by any of them, whichever language is chosen (one may switch and still type
 * the old words).
 */
export function names(pick: (words: Words) => string): string[] {
  return LANGS.map((lang) => pick(wordsIn(lang.id)));
}

export const toEntry = (row: Row): Entry<Row> =>
  entry(row, {
    title: row.title,
    artist: row.artist ?? "",
    aliases: row.aliases ?? [],
    weight: row.weight ?? 1,
  });

/** How many of each kind the line shows at most. */
const CAP: Record<RowKind, number> = { command: 5, track: 6, place: 4, online: 8 };

/** A number the line answers at once. */
export type Numbered =
  | { kind: "volume"; percent: number }
  | { kind: "seek"; seconds: number; clock: string };

/**
 * «громкость 30», «звук 30», "volume 30", «30 %», «30%» set the volume;
 * «1:30», «на 1:30», "jump to 1:30" go to that place in the track.
 */
export function numbered(text: string): Numbered | null {
  const raw = text.trim().toLowerCase();
  const volume = raw.match(
    /^(?:(?:громкость|звук|volume|vol)\s*(?:(?:на|to)\s*)?(\d{1,3})\s*%?|(\d{1,3})\s*%)$/,
  );
  if (volume) {
    const percent = Number(volume[1] ?? volume[2]);
    return { kind: "volume", percent: Math.min(100, percent) };
  }
  const seek = raw.match(
    /^(?:(?:на|перемотать на|перемотай на|to|go to|jump to|skip to|seek to|seek)\s+)?(\d{1,2}):([0-5]\d)$/,
  );
  if (seek) {
    const minutes = Number(seek[1]);
    const seconds = Number(seek[2]);
    return { kind: "seek", seconds: minutes * 60 + seconds, clock: `${minutes}:${seek[2]}` };
  }
  return null;
}

const GROUP_OF: Record<RowKind, GroupId> = {
  command: "command",
  track: "track",
  place: "place",
  online: "online",
};

/**
 * The rows found on this computer for `text`. `first` (a number's own
 * command) leads; then the groups by their best answer, so the likeliest
 * meaning comes first. A few letters are more often a command than a song:
 * commands and places win a tie then.
 */
export function lines({
  text,
  entries,
  first = [],
  boost,
}: {
  text: string;
  entries: readonly Entry<Row>[];
  first?: readonly Row[];
  boost: (row: Row) => number;
}): Lines {
  const typed = text.trim();
  const short = fold(typed).length;
  const prior = short <= 4 ? 6 : short <= 7 ? 3 : 0;
  const { results, layout } = search(entries, typed, {
    boost: (row) => boost(row) + (row.kind === "command" || row.kind === "place" ? prior : 0),
    groups: { of: (row) => row.kind, size: (kind) => CAP[kind as RowKind] ?? 0 },
  });

  const groups = new Map<GroupId, Group & { best: number }>();
  if (first.length) {
    groups.set("command", {
      id: "command",
      rows: first.map((row) => ({ row, hits: [] })),
      best: Number.POSITIVE_INFINITY,
    });
  }
  for (const found of results) {
    const id = GROUP_OF[found.item.kind];
    const group = groups.get(id) ?? { id, rows: [], best: found.score };
    group.rows.push({ row: found.item, hits: found.hits });
    groups.set(id, group);
  }
  const ordered: Group[] = [...groups.values()]
    .sort((a, b) => b.best - a.best)
    .map(({ id, rows }) => ({ id, rows }));
  return { groups: ordered, rows: ordered.flatMap((g) => g.rows), layout, empty: false };
}

/** SoundCloud's answers go last, under what is already yours. */
export function withOnline(found: Lines, online: readonly Row[]): Lines {
  if (online.length === 0) return found;
  const group: Group = {
    id: "online",
    rows: online.slice(0, CAP.online).map((row) => ({ row, hits: [] })),
  };
  const groups = [...found.groups, group];
  return { ...found, groups, rows: groups.flatMap((g) => g.rows) };
}

/** The empty line: what was run lately, what fits now, the recent searches. */
export function emptyLines(parts: {
  recent: readonly Row[];
  now: readonly Row[];
  searches: readonly Row[];
}): Lines {
  const groups: Group[] = [];
  const seen = new Set<string>();
  const add = (id: GroupId, rows: readonly Row[]) => {
    const fresh = rows.filter((row) => !seen.has(row.id));
    for (const row of fresh) seen.add(row.id);
    if (fresh.length) groups.push({ id, rows: fresh.map((row) => ({ row, hits: [] })) });
  };
  add("recent", parts.recent);
  add("now", parts.now);
  add("searches", parts.searches);
  return { groups, rows: groups.flatMap((g) => g.rows), layout: null, empty: true };
}

/** What was run lately counts: most the same day, half after three days, little after a week or two. */
export function recency(ran: readonly Ran[], id: string, now: number): number {
  const at = ran.find((r) => r.id === id)?.at;
  if (at === undefined) return 0;
  const days = Math.max(0, now - at) / 86_400_000;
  return 12 * 0.5 ** (days / 3);
}
