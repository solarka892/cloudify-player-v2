import { create } from "zustand";

// Likes you chose to keep in «Чистка лайков»: the same track is not offered
// again for a while. Kept on this computer only, per account — SoundCloud has
// nothing like it — as `[track id, when]` pairs. Losing it costs a card
// offered again, nothing more.

/** When each kept track was kept, ms, by its id. */
export type Kept = ReadonlyMap<number, number>;

/** How long a kept like rests before it may be offered again: about three months. */
export const KEPT_RESTS_MS = 90 * 24 * 60 * 60 * 1000;
/** The most it remembers; the oldest go first. */
const LIMIT = 5000;

const NOTHING: Kept = new Map();

/** What was saved, read with care: anything odd is as good as nothing kept. */
export function parseKept(text: string | null): Kept {
  if (!text) return NOTHING;
  try {
    const value: unknown = JSON.parse(text);
    if (!Array.isArray(value)) return NOTHING;
    const kept = new Map<number, number>();
    for (const pair of value) {
      if (!Array.isArray(pair)) continue;
      const [id, at] = pair as unknown[];
      if (typeof id === "number" && typeof at === "number" && Number.isFinite(at)) kept.set(id, at);
    }
    return kept;
  } catch {
    return NOTHING;
  }
}

/** Kept not long ago: not offered now. */
export function resting(kept: Kept, id: number, now: number): boolean {
  const at = kept.get(id);
  return at !== undefined && now - at < KEPT_RESTS_MS;
}

/** Keeps `id` from `now`; what has rested long enough is forgotten on the way. */
export function remember(kept: Kept, id: number, now: number): Kept {
  const next = new Map<number, number>();
  for (const [other, at] of kept) if (other !== id && now - at < KEPT_RESTS_MS) next.set(other, at);
  next.set(id, now);
  if (next.size <= LIMIT) return next;
  const newest = [...next].sort((a, b) => b[1] - a[1]).slice(0, LIMIT);
  return new Map(newest);
}

/** «Вернуть» on a keep: the track may be offered again. */
export function forget(kept: Kept, id: number): Kept {
  if (!kept.has(id)) return kept;
  const next = new Map(kept);
  next.delete(id);
  return next;
}

const keyOf = (userId: number) => `cloudify.cleanup.${userId}.kept`;

function load(userId: number): Kept {
  try {
    return parseKept(localStorage.getItem(keyOf(userId)));
  } catch {
    return NOTHING;
  }
}

function save(userId: number, kept: Kept) {
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify([...kept]));
  } catch {
    // Full or switched off: it is remembered for this run only.
  }
}

/** Each account's kept likes, read from storage the first time they are asked for. */
const useKeptStore = create<{ byUser: ReadonlyMap<number, Kept> }>()(() => ({
  byUser: new Map(),
}));

function keptOf(userId: number): Kept {
  const known = useKeptStore.getState().byUser.get(userId);
  if (known) return known;
  const loaded = load(userId);
  // Set outside of drawing: the first ask reads storage, the next ones the store.
  queueMicrotask(() => put(userId, loaded, false));
  return loaded;
}

function put(userId: number, kept: Kept, write = true) {
  const byUser = new Map(useKeptStore.getState().byUser);
  if (!write && byUser.has(userId)) return;
  byUser.set(userId, kept);
  useKeptStore.setState({ byUser });
  if (write) save(userId, kept);
}

/** The account's kept likes; the component draws again when they change. */
export function useKept(userId: number): Kept {
  const kept = useKeptStore((s) => s.byUser.get(userId));
  return kept ?? keptOf(userId);
}

/** «Оставить»: not offered again for a while. */
export function keepLike(userId: number, id: number, now = Date.now()) {
  put(userId, remember(keptOf(userId), id, now));
}

/** A keep taken back: offered again like any other. */
export function unkeepLike(userId: number, id: number) {
  const kept = keptOf(userId);
  const next = forget(kept, id);
  if (next !== kept) put(userId, next);
}
