import { create } from "zustand";

/**
 * Likes taken off in the window that SoundCloud has not confirmed yet: while
 * «Вернуть» is offered, and while SoundCloud is being asked. Every list of
 * likes leaves them out, so the cover goes at once; taken back or refused, it
 * is simply shown again — in its own place, since it never left the list.
 */
export const useUnliked = create<{ ids: ReadonlySet<number> }>()(() => ({ ids: new Set() }));

export function hideLike(id: number) {
  const now = useUnliked.getState().ids;
  if (now.has(id)) return;
  useUnliked.setState({ ids: new Set(now).add(id) });
}

export function showLike(id: number) {
  const now = useUnliked.getState().ids;
  if (!now.has(id)) return;
  const ids = new Set(now);
  ids.delete(id);
  useUnliked.setState({ ids });
}

/** `items` without the likes being taken off; the same array when there are none. */
export function withoutUnliked<T extends { track: { id: number } }>(
  items: T[],
  ids: ReadonlySet<number>,
): T[] {
  return ids.size === 0 ? items : items.filter((item) => !ids.has(item.track.id));
}
