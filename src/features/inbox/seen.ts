import { timeOf } from "@/features/inbox/days";

// What has been looked at, kept on this computer and only as a convenience.
// SoundCloud has no "mark as seen" for notifications, so the bell's dot answers
// to what was opened here. Losing all of it costs a dot, nothing more.

/** The part of `localStorage` this needs; it can be missing or refuse. */
export type Keep = Pick<Storage, "getItem" | "setItem">;

/** `localStorage`, or nothing where the webview keeps none. */
export function keep(): Keep | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function read(store: Keep | null, key: string): unknown {
  try {
    const text = store?.getItem(key);
    return text ? JSON.parse(text) : null;
  } catch {
    // Unreadable is as good as nothing kept.
    return null;
  }
}

function write(store: Keep | null, key: string, value: unknown) {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    // Full or switched off: the dot just forgets.
  }
}

/** Kept per account: another account on this computer has other notifications. */
const seenKey = (userId: number) => `cloudify.inbox.${userId}.notifications-seen`;

// --- notifications ----------------------------------------------------------------

/** When the notifications were last opened here, in ms; `null` before the first time. */
export function loadSeenAt(store: Keep | null, userId: number): number | null {
  const value = read(store, seenKey(userId));
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function saveSeenAt(store: Keep | null, userId: number, at: number) {
  write(store, seenKey(userId), at);
}

/** The newest time among things, in ms; `null` when none says when. */
export function newestOf<T>(items: readonly T[], at: (item: T) => string | null): number | null {
  let newest: number | null = null;
  for (const item of items) {
    const time = timeOf(at(item));
    if (time !== null && (newest === null || time > newest)) newest = time;
  }
  return newest;
}

/**
 * Seen up to the newest notification the panel showed, by SoundCloud's own
 * time — not this computer's clock, which can run ahead, and not "now": what
 * arrived after the list was fetched has not been seen. Never earlier than
 * before; nothing shown changes nothing.
 */
export function seenUpTo(before: number | null, newestShown: number | null): number | null {
  if (newestShown === null) return before;
  return before === null ? newestShown : Math.max(before, newestShown);
}

/** A notification newer than the last look. Before the first look, everything dated is. */
export function isNewer(iso: string | null, seenAt: number | null): boolean {
  const at = timeOf(iso);
  return at !== null && (seenAt === null || at > seenAt);
}
