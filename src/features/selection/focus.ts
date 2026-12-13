import { create } from "zustand";
import { searchTracks } from "@/api/search";
import type { Track } from "@/api/types";
import { endOfDay } from "@/features/selection/hidden";

// «Фонк и немного лоу-фая», «что-то на английском, медленное, под дождь»:
// what the assistant heard about the *kind* of music, kept until the end of
// the day like «без … на сегодня». It leans the selection two ways: every
// candidate gets a nudge by how well its genre, tags, title and language fit
// (the engine's `describedBy`), and the genres asked for bring their own
// tracks from SoundCloud's search, so there is something to lean towards even
// when the library has none. «Только …» leaves out whatever does not fit.

export type Tempo = "slow" | "mid" | "fast";

export interface Focus {
  /** Lowercase genre names, as SoundCloud writes them. */
  genres: readonly string[];
  /** Other words for the sound or the mood: `rainy`, `night drive`. */
  tags: readonly string[];
  /** Nothing but these genres. */
  only: boolean;
  /** ISO 639-1 of the lyrics, `none` for instrumental. */
  language: string | null;
  tempo: Tempo | null;
  until: number;
}

const KEY = "cloudify.selection.focus";

/** A genre or a tag as compared: lowercase, letters and digits only. */
export function squash(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/** Spellings that mean the same genre on SoundCloud. */
const SAME: Record<string, readonly string[]> = {
  lofi: ["lofi", "lofihiphop", "chillhop"],
  hiphop: ["hiphop", "hiphoprap", "rap"],
  rap: ["rap", "hiphop", "hiphoprap"],
  dnb: ["drumandbass", "dnb", "drumnbass"],
  drumandbass: ["drumandbass", "dnb", "drumnbass"],
  rnb: ["randb", "rnb", "rnbsoul"],
  randb: ["randb", "rnb", "rnbsoul"],
  edm: ["edm", "electronic", "dance", "danceedm"],
  electronic: ["electronic", "edm", "electronica"],
};

function spellings(genre: string): string[] {
  const key = squash(genre);
  return [...new Set([key, ...(SAME[key] ?? [])])].filter(Boolean);
}

const CYRILLIC = /\p{Script=Cyrillic}/u;
const LATIN = /\p{Script=Latin}/u;

/** A guess at the lyrics' language from the title alone; `null` when the title cannot tell. */
export function titleLanguage(track: Track): string | null {
  const text = `${track.title} ${track.user?.username ?? ""}`;
  if (CYRILLIC.test(text)) return "ru";
  if (LATIN.test(text)) return null;
  return null;
}

/** How well a track fits, 0 … 1, and whether it fits a genre at all. */
export function fitOf(focus: Pick<Focus, "genres" | "tags" | "language">, track: Track) {
  const genre = squash(track.genre ?? "");
  const words = [genre, ...track.tags.map(squash)].filter(Boolean);
  const title = squash(track.title);
  const genreHit =
    focus.genres.length > 0 &&
    focus.genres.some((wanted) =>
      spellings(wanted).some((one) => words.some((word) => word === one || word.includes(one))),
    );
  const tagHits = focus.tags.filter((tag) => {
    const one = squash(tag);
    return one.length > 2 && (words.some((word) => word.includes(one)) || title.includes(one));
  }).length;
  let score = 0;
  let parts = 0;
  if (focus.genres.length > 0) {
    score += genreHit ? 1 : 0;
    parts += 1;
  }
  if (focus.tags.length > 0) {
    score += Math.min(1, tagHits / Math.min(2, focus.tags.length));
    parts += 0.5;
  }
  if (focus.language && focus.language !== "none") {
    const guess = titleLanguage(track);
    if (focus.language === "ru") score += guess === "ru" ? 0.5 : 0;
    else score += guess === "ru" ? 0 : 0.5;
    parts += 0.5;
  }
  return { score: parts === 0 ? 0 : score / parts, genreHit };
}

/** The engine's outside lean: −1 … +1. */
export function leanOf(focus: Focus): (track: Track) => number {
  return (track) => {
    const { score } = fitOf(focus, track);
    // Half way is neutral: a track that fits nothing leans away, gently.
    return Math.max(-1, Math.min(1, score * 2 - 0.6));
  };
}

/** «Только …»: a track that is none of the genres asked for stays out. */
export function leftOutBy(focus: Focus): ((track: Track) => boolean) | null {
  if (!focus.only || focus.genres.length === 0) return null;
  return (track) => !fitOf(focus, track).genreHit;
}

const isFocus = (value: unknown): value is Focus => {
  if (typeof value !== "object" || value === null) return false;
  const one = value as Record<string, unknown>;
  return Array.isArray(one.genres) && Array.isArray(one.tags) && typeof one.until === "number";
};

function saved(now: number): Focus | null {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return isFocus(kept) && kept.until > now ? kept : null;
  } catch {
    return null;
  }
}

function save(focus: Focus | null) {
  try {
    if (focus) localStorage.setItem(KEY, JSON.stringify(focus));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage unavailable: it holds for this run.
  }
}

interface FocusStore {
  focus: Focus | null;
  /** Tracks SoundCloud's search found for the genres asked for. */
  found: readonly Track[];
  set: (focus: Focus | null) => void;
}

export const useFocus = create<FocusStore>()((set) => ({
  focus: saved(Date.now()),
  found: [],
  set: (focus) => {
    save(focus);
    set({ focus, found: [] });
  },
}));

/** The focus in force now, or `null`. */
export function focusNow(now = Date.now()): Focus | null {
  const focus = useFocus.getState().focus;
  return focus && focus.until > now ? focus : null;
}

/** A focus for today from what was asked. `null` when nothing was said about the kind of music. */
export function focusFrom(
  said: {
    genres: readonly string[];
    tags: readonly string[];
    only: boolean;
    language: string | null;
    tempo: Tempo | null;
  },
  now = Date.now(),
): Focus | null {
  if (said.genres.length === 0 && said.tags.length === 0 && !said.language && !said.tempo) {
    return null;
  }
  return { ...said, until: endOfDay(now) };
}

const PER_GENRE = 40;

/** Fetches tracks for the genres asked for; resolves to how many came. */
export async function growFocus(focus: Focus): Promise<number> {
  const lists = await Promise.all(
    focus.genres.slice(0, 4).map((genre) =>
      searchTracks(genre, { genre })
        .then((page) => page.items.slice(0, PER_GENRE))
        .catch(() => [] as Track[]),
    ),
  );
  // The tags alone can find tracks too («rainy night drive»), when no genre was said.
  if (focus.genres.length === 0 && focus.tags.length > 0) {
    const page = await searchTracks(focus.tags.slice(0, 3).join(" ")).catch(() => null);
    if (page) lists.push(page.items.slice(0, PER_GENRE));
  }
  const seen = new Set<number>();
  const found: Track[] = [];
  for (const track of lists.flat()) {
    if (seen.has(track.id)) continue;
    seen.add(track.id);
    found.push(track);
  }
  // Only if the focus is still the one asked about.
  if (useFocus.getState().focus === focus) useFocus.setState({ found });
  return found.length;
}
