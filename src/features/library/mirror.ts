import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query";
import { keepMirror, readMirror } from "@/api/mirror";
import type { Page } from "@/api/types";

// The library's mirror: likes, playlists, albums, reposts and followings as
// they last came from SoundCloud, kept on this computer for the account that
// fetched them. Opened without a network, the library shows them — and its
// filter and the command line search them — instead of empty frames; with a
// network SoundCloud's fresh answer replaces them as soon as it comes.

const MIRRORED: readonly QueryKey[] = [
  ["library", "likes", "all"],
  ["library", "playlists", "all"],
  ["library", "albums", "all"],
  ["library", "liked-playlists", "all"],
  ["library", "reposts", "all"],
  ["library", "followings", "all"],
];

/** A list is kept a little after it last changed, not on every page. */
const SETTLE_MS = 3000;

const nameOf = (userId: number, key: QueryKey) => `${userId}:${key.join("/")}`;

type Pages = InfiniteData<Page<unknown>, string | null>;

/** Whether a whole list is in: its last page names no next one. */
function complete(data: Pages | undefined): boolean {
  const last = data?.pages.at(-1);
  return Boolean(last) && !last?.next;
}

/**
 * Puts the kept lists in place of lists SoundCloud has not answered yet,
 * marked old so they are asked for again; then keeps every whole list as it
 * changes. Returns what stops the keeping.
 */
export function mirrorLibrary(client: QueryClient, userId: number): () => void {
  let alive = true;
  void readMirror(MIRRORED.map((key) => nameOf(userId, key)))
    .then((found) => {
      if (!alive) return;
      for (const key of MIRRORED) {
        const kept = found.find((one) => one.key === nameOf(userId, key));
        if (!kept) continue;
        const now = client.getQueryData<Pages>(key);
        // SoundCloud already answered: its list wins.
        if (now && now.pages.length > 0) continue;
        client.setQueryData(key, kept.value as Pages, { updatedAt: kept.savedAt });
      }
    })
    .catch(() => {
      // No mirror this time: the library loads from SoundCloud as before.
    });

  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const stop = client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    const key = event.query.queryKey;
    const name = nameOf(userId, key);
    if (!MIRRORED.some((one) => nameOf(userId, one) === name)) return;
    const data = event.query.state.data as Pages | undefined;
    if (!complete(data)) return;
    clearTimeout(timers.get(name));
    timers.set(
      name,
      setTimeout(() => {
        timers.delete(name);
        void keepMirror(name, data).catch(() => {});
      }, SETTLE_MS),
    );
  });
  return () => {
    alive = false;
    stop();
    for (const timer of timers.values()) clearTimeout(timer);
  };
}
