// The list logic of taking tracks out of your own playlist and moving them,
// kept pure so it can be tested. `arranged` is the same rule Rust applies to
// the list SoundCloud holds (`arrange` in `endpoints/my_playlists.rs`), so the
// page shows what will be sent.

/** `list` with the item at `from` moved to `to` (its index in the list that results). */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list];
  if (from < 0 || from >= out.length || from === to) return out;
  const [item] = out.splice(from, 1) as [T];
  out.splice(Math.max(0, Math.min(to, out.length)), 0, item);
  return out;
}

/**
 * `items` without those whose id is in `hidden`, the ones `order` names put
 * in that order, each in one of the places they held. An item `order` does
 * not name keeps its place; an id `order` names that no item has is ignored,
 * and so is an id named more often than items carry it.
 */
export function arranged<T extends { id: number }>(
  items: readonly T[],
  order: readonly number[] | null,
  hidden: ReadonlySet<number>,
): T[] {
  const kept = hidden.size === 0 ? [...items] : items.filter((item) => !hidden.has(item.id));
  if (!order) return kept;
  // Each item waits under its id, copies in the order they stood.
  const pool = new Map<number, T[]>();
  for (const item of kept) {
    const same = pool.get(item.id);
    if (same) same.push(item);
    else pool.set(item.id, [item]);
  }
  const named = new Map<number, number>();
  const next: T[] = [];
  for (const id of order) {
    const used = named.get(id) ?? 0;
    const item = pool.get(id)?.[used];
    if (!item) continue;
    named.set(id, used + 1);
    next.push(item);
  }
  // The named items' places take them in the new order; the rest stay put.
  let at = 0;
  return kept.map((item) => {
    const slots = named.get(item.id) ?? 0;
    if (slots === 0) return item;
    named.set(item.id, slots - 1);
    return next[at++] as T;
  });
}

/** The items for `ids`, in that order; an id no item carries is left out. */
export function inOrder<T extends { id: number }>(
  items: readonly T[],
  ids: readonly number[],
): T[] {
  const pool = new Map<number, T[]>();
  for (const item of items) {
    const same = pool.get(item.id);
    if (same) same.push(item);
    else pool.set(item.id, [item]);
  }
  return ids.flatMap((id) => {
    const item = pool.get(id)?.shift();
    return item ? [item] : [];
  });
}

/** Up to four different artworks of the first tracks: a playlist's mosaic. */
export function coversOf(tracks: readonly { artworkUrl: string | null }[]): string[] {
  const covers: string[] = [];
  for (const { artworkUrl } of tracks) {
    if (!artworkUrl || covers.includes(artworkUrl)) continue;
    covers.push(artworkUrl);
    if (covers.length === 4) break;
  }
  return covers;
}
