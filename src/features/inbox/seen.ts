import type { Conversation } from "@/api/types";
import { timeOf } from "@/features/inbox/days";

// What has been looked at, kept on this computer and only as a convenience.
// SoundCloud has no "mark as seen" for notifications, and Cloudify never marks
// a message read there (that would be a write), so the dots answer to what was
// opened here. Losing all of it costs a dot, nothing more.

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
    // Full or switched off: the dots just forget.
  }
}

/** Kept per account: another account on this computer has other notifications. */
const seenKey = (userId: number) => `cloudify.inbox.${userId}.notifications-seen`;
const readKey = (userId: number) => `cloudify.inbox.${userId}.conversations-read`;
const countKey = (userId: number) => `cloudify.inbox.${userId}.unread-seen`;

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

// --- conversations ------------------------------------------------------------------

/** Conversations opened here: id → up to when (ms) they were read. */
export type ReadHere = Readonly<Record<string, number>>;

/** Only the latest conversations are worth remembering. */
const KEEP_READ = 200;

export function loadReadHere(store: Keep | null, userId: number): ReadHere {
  const value = read(store, readKey(userId));
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [id, at] of Object.entries(value)) {
    if (typeof at === "number" && Number.isFinite(at)) out[id] = at;
  }
  return out;
}

export function saveReadHere(store: Keep | null, userId: number, readHere: ReadHere) {
  write(store, readKey(userId), readHere);
}

/**
 * `readHere` with `conversation` read up to what was shown of it: its last
 * message as the inbox listed it, or a newer one the thread showed — by
 * SoundCloud's own times, so a message that came after them stays unread.
 * The oldest are let go past a few hundred.
 */
export function withRead(
  readHere: ReadHere,
  conversation: Conversation,
  newestShown: number | null = null,
): ReadHere {
  const upTo = Math.max(
    readHere[conversation.id] ?? 0,
    timeOf(conversation.updatedAt) ?? 0,
    newestShown ?? 0,
  );
  const others = Object.entries(readHere)
    .filter(([id]) => id !== conversation.id)
    .sort((a, b) => b[1] - a[1]);
  // The one just read is never the one let go.
  return Object.fromEntries([[conversation.id, upTo] as const, ...others].slice(0, KEEP_READ));
}

/**
 * Unread for this app: SoundCloud counts it unread, and it has not been
 * opened here since its last message.
 */
export function isUnread(conversation: Conversation, readHere: ReadHere): boolean {
  if (conversation.unread !== true) return false;
  const opened = readHere[conversation.id];
  if (opened === undefined) return true;
  const last = timeOf(conversation.updatedAt);
  return last !== null && last > opened;
}

// --- SoundCloud's own count, when the conversations do not say ----------------------

/** The unread count as it was when the messages were last opened here. */
export function loadSeenCount(store: Keep | null, userId: number): number | null {
  const value = read(store, countKey(userId));
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

export function saveSeenCount(store: Keep | null, userId: number, count: number) {
  write(store, countKey(userId), count);
}

/** Whether the conversations carry a read state; without one, SoundCloud's count is asked. */
export function saysUnread(latest: readonly Conversation[] | undefined): boolean {
  return latest?.some((conversation) => conversation.unread !== null) ?? false;
}

/**
 * Whether the bubble's dot shows, from the latest conversations. When they
 * carry no read state at all, SoundCloud's own count stands in: the dot
 * shows when more are unread than when the messages were last opened here.
 */
export function messagesDot(
  latest: readonly Conversation[] | undefined,
  readHere: ReadHere,
  count: number | null | undefined,
  seenCount: number | null,
): boolean {
  if (latest && saysUnread(latest)) {
    return latest.some((conversation) => isUnread(conversation, readHere));
  }
  return (count ?? 0) > (seenCount ?? 0);
}

/**
 * The count to compare with next time: what was seen, or less once fewer
 * are unread (read on the website), so the next new one shows again.
 */
export function lowerSeenCount(seenCount: number | null, count: number | null): number | null {
  if (count === null || seenCount === null) return seenCount;
  return Math.min(seenCount, count);
}
