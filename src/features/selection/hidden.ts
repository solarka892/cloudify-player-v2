import { create } from "zustand";
import { nameKey } from "@/features/selection/engine";

// «Без этого артиста на сегодня», «без драм-н-бейса на сегодня»: an artist or
// a genre the selection leaves out until the end of the day. Asked for in
// words (see `features/ai/words.ts`), shown on the desk with a cross to take
// it back. Kept in the window's storage, so a restart the same day keeps it;
// the next day it is gone by itself.

const KEY = "cloudify.selection.hidden";

export type Hidden =
  | { kind: "artist"; id: number; name: string; until: number }
  | { kind: "genre"; genre: string; until: number };

/** The first moment of the next day, here. */
export function endOfDay(now: number): number {
  const day = new Date(now);
  day.setHours(24, 0, 0, 0);
  return day.getTime();
}

/** A genre as the engine compares it. */
export const genreKey = (genre: string) => genre.trim().toLowerCase();

const isHidden = (value: unknown): value is Hidden => {
  if (typeof value !== "object" || value === null) return false;
  const one = value as Record<string, unknown>;
  if (typeof one.until !== "number") return false;
  if (one.kind === "artist") return typeof one.id === "number" && typeof one.name === "string";
  return one.kind === "genre" && typeof one.genre === "string";
};

function saved(now: number): Hidden[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter(isHidden).filter((one) => one.until > now) : [];
  } catch {
    return [];
  }
}

function save(items: readonly Hidden[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // Storage unavailable: it holds for this run.
  }
}

const same = (a: Hidden, b: Hidden) =>
  a.kind === "artist"
    ? b.kind === "artist" && a.id === b.id
    : b.kind === "genre" && a.genre === b.genre;

interface HiddenStore {
  items: readonly Hidden[];
  hide: (one: Hidden) => void;
  show: (one: Hidden) => void;
  /** Puts a whole list back, as it was before a change («Вернуть»). */
  set: (items: readonly Hidden[]) => void;
}

export const useHidden = create<HiddenStore>()((set, get) => {
  const apply = (items: readonly Hidden[]) => {
    set({ items });
    save(items);
  };
  return {
    items: saved(Date.now()),
    hide: (one) => apply([...get().items.filter((other) => !same(other, one)), one]),
    show: (one) => apply(get().items.filter((other) => !same(other, one))),
    set: (items) => apply(items),
  };
});

/** What is left out now, as the engine reads it. */
export function hiddenNow(now = Date.now()): {
  artists: ReadonlySet<number>;
  names: ReadonlySet<string>;
  genres: ReadonlySet<string>;
} {
  const artists = new Set<number>();
  const names = new Set<string>();
  const genres = new Set<string>();
  for (const one of useHidden.getState().items) {
    if (one.until <= now) continue;
    if (one.kind === "artist") {
      artists.add(one.id);
      // Re-uploads that name the artist in the title go too.
      const key = nameKey(one.name);
      if (key) names.add(key);
    } else genres.add(genreKey(one.genre));
  }
  return { artists, names, genres };
}
