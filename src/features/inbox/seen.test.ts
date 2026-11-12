import { afterEach, describe, expect, it } from "vitest";
import type { Conversation } from "@/api/types";
import {
  isNewer,
  isUnread,
  type Keep,
  loadReadHere,
  loadSeenAt,
  loadSeenCount,
  lowerSeenCount,
  messagesDot,
  newestOf,
  type ReadHere,
  saveReadHere,
  saveSeenAt,
  saysUnread,
  seenUpTo,
  withRead,
} from "@/features/inbox/seen";
import { useInbox } from "@/features/inbox/store";
import { useConnection, useProblems } from "@/features/problems/store";

/** A `localStorage` in memory. */
function memory(): Keep & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
}

/** One that refuses everything, as a webview with storage switched off does. */
const refusing: Keep = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
};

const T = (iso: string) => Date.parse(iso);

function conversation(
  id: string,
  unread: boolean | null,
  updatedAt: string | null = "2026-11-12T10:00:00Z",
): Conversation {
  return { id, user: null, userId: 7, lastMessage: null, unread, updatedAt };
}

describe("what the notifications panel has seen", () => {
  it("is kept per account, and a broken store only forgets", () => {
    const store = memory();
    expect(loadSeenAt(store, 1)).toBeNull();
    saveSeenAt(store, 1, 1_800_000_000_000);
    expect(loadSeenAt(store, 1)).toBe(1_800_000_000_000);
    expect(loadSeenAt(store, 2)).toBeNull();
    store.items.set("cloudify.inbox.3.notifications-seen", "{oops");
    expect(loadSeenAt(store, 3)).toBeNull();
    store.items.set("cloudify.inbox.4.notifications-seen", '"yesterday"');
    expect(loadSeenAt(store, 4)).toBeNull();
    expect(loadSeenAt(refusing, 1)).toBeNull();
    expect(() => saveSeenAt(refusing, 1, 5)).not.toThrow();
    expect(loadSeenAt(null, 1)).toBeNull();
  });

  it("moves up to the newest one shown, by SoundCloud's time, never back", () => {
    expect(seenUpTo(null, null)).toBeNull();
    expect(seenUpTo(null, T("2026-11-12T15:02:00Z"))).toBe(T("2026-11-12T15:02:00Z"));
    expect(seenUpTo(T("2026-11-12T16:00:00Z"), T("2026-11-12T15:00:00Z"))).toBe(
      T("2026-11-12T16:00:00Z"),
    );
    // Nothing shown (still loading, or failed): nothing more is seen.
    expect(seenUpTo(T("2026-11-12T16:00:00Z"), null)).toBe(T("2026-11-12T16:00:00Z"));
  });

  it("tells what came after the last look", () => {
    const seen = T("2026-11-12T12:00:00Z");
    expect(isNewer("2026-11-12T12:30:00Z", seen)).toBe(true);
    expect(isNewer("2026-11-12T11:30:00Z", seen)).toBe(false);
    expect(isNewer("2026-11-12T11:30:00Z", null)).toBe(true);
    expect(isNewer(null, null)).toBe(false);
    expect(newestOf(["2026-11-01T00:00:00Z", null, "2026-11-03T00:00:00Z"], (x) => x)).toBe(
      T("2026-11-03T00:00:00Z"),
    );
    expect(newestOf([null], (x) => x)).toBeNull();
  });
});

describe("conversations read here", () => {
  it("are unread while SoundCloud says so and they were not opened since", () => {
    let read: ReadHere = {};
    const talk = conversation("42:7", true, "2026-11-12T10:00:00Z");
    expect(isUnread(talk, read)).toBe(true);
    read = withRead(read, talk);
    expect(read["42:7"]).toBe(T("2026-11-12T10:00:00Z"));
    expect(isUnread(talk, read)).toBe(false);
    // A message after what was shown makes it unread again…
    expect(isUnread({ ...talk, updatedAt: "2026-11-12T10:05:00Z" }, read)).toBe(true);
    // …unless the thread itself showed it, newer than the inbox knew.
    read = withRead(read, talk, T("2026-11-12T10:05:00Z"));
    expect(isUnread({ ...talk, updatedAt: "2026-11-12T10:05:00Z" }, read)).toBe(false);
    // Reading an older list again never moves it back.
    expect(withRead(read, talk)["42:7"]).toBe(T("2026-11-12T10:05:00Z"));
    // SoundCloud saying it is read, or saying nothing, is never unread.
    expect(isUnread(conversation("x", false), {})).toBe(false);
    expect(isUnread(conversation("y", null), {})).toBe(false);
    // Opened with no time to compare with: read, until a dated message comes.
    const timeless = conversation("z", true, null);
    const opened = withRead({}, timeless);
    expect(isUnread(timeless, opened)).toBe(false);
    expect(isUnread({ ...timeless, updatedAt: "2026-11-12T11:00:00Z" }, opened)).toBe(true);
  });

  it("are kept for the latest few hundred, and survive a broken store", () => {
    const store = memory();
    let read: ReadHere = {};
    const now = T("2026-11-12T15:00:00Z");
    for (let i = 0; i < 205; i++) read = withRead(read, conversation(`c${i}`, true), now + i);
    expect(Object.keys(read)).toHaveLength(200);
    expect(read.c0).toBeUndefined();
    expect(read.c204).toBe(now + 204);
    // Older than everything kept, the one just read still stays.
    const same = withRead(read, conversation("new", true));
    expect(same.new).toBe(T("2026-11-12T10:00:00Z"));
    saveReadHere(store, 1, read);
    expect(loadReadHere(store, 1)).toEqual(read);
    store.items.set("cloudify.inbox.2.conversations-read", '{"a":1,"b":"x","c":null}');
    expect(loadReadHere(store, 2)).toEqual({ a: 1 });
    store.items.set("cloudify.inbox.3.conversations-read", "[1,2]");
    expect(loadReadHere(store, 3)).toEqual({});
    expect(loadReadHere(refusing, 1)).toEqual({});
    expect(loadSeenCount(memory(), 1)).toBeNull();
  });
});

describe("the speech bubble's dot", () => {
  it("follows the conversations when they say what is read", () => {
    const latest = [conversation("a", false), conversation("b", true)];
    expect(saysUnread(latest)).toBe(true);
    expect(messagesDot(latest, {}, undefined, null)).toBe(true);
    const read = withRead({}, latest[1] as Conversation, T("2026-11-12T15:00:00Z"));
    expect(messagesDot(latest, read, 5, null)).toBe(false);
  });

  it("falls back to SoundCloud's count when they say nothing", () => {
    const latest = [conversation("a", null)];
    expect(saysUnread(latest)).toBe(false);
    expect(saysUnread(undefined)).toBe(false);
    expect(messagesDot(latest, {}, 2, null)).toBe(true);
    expect(messagesDot(latest, {}, null, null)).toBe(false);
    // Opened at two unread: only more than that shows the dot.
    expect(messagesDot(latest, {}, 2, 2)).toBe(false);
    expect(messagesDot(latest, {}, 3, 2)).toBe(true);
    // Read on the website meanwhile: the next new one shows again.
    expect(lowerSeenCount(2, 1)).toBe(1);
    expect(lowerSeenCount(2, 3)).toBe(2);
    expect(lowerSeenCount(null, 3)).toBeNull();
    expect(lowerSeenCount(2, null)).toBe(2);
  });
});

describe("the inbox panels", () => {
  afterEach(() => {
    useInbox.getState().hide();
    useProblems.getState().hide();
    useConnection.getState().ask(false);
  });

  it("take turns with «Что не так» and «Вход устарел»", () => {
    useProblems.getState().show();
    useInbox.getState().show("notifications");
    expect(useProblems.getState().open).toBe(false);
    expect(useInbox.getState().open).toBe("notifications");

    useInbox.getState().toggle("messages");
    expect(useInbox.getState().open).toBe("messages");

    useProblems.getState().show();
    expect(useInbox.getState().open).toBeNull();

    useInbox.getState().show("messages");
    useConnection.getState().ask(true);
    expect(useInbox.getState().open).toBeNull();

    useInbox.getState().toggle("notifications");
    useInbox.getState().toggle("notifications");
    expect(useInbox.getState().open).toBeNull();
  });

  it("mark what is new this time, and count as seen only what was shown", () => {
    useInbox.setState({ seenAt: 1000, seenBefore: null });
    // Opened while the list is still on its way: nothing seen yet.
    useInbox.getState().show("notifications");
    expect(useInbox.getState().seenBefore).toBe(1000);
    useInbox.getState().sawNotifications(null);
    expect(useInbox.getState().seenAt).toBe(1000);
    useInbox.getState().sawNotifications(5000);
    // What was new when it opened stays marked while it is open.
    expect(useInbox.getState().seenBefore).toBe(1000);
    expect(useInbox.getState().seenAt).toBe(5000);
    // Closing adds nothing: what came after the list was fetched is still new.
    useInbox.getState().hide();
    expect(useInbox.getState().seenAt).toBe(5000);
    useInbox.getState().sawNotifications(3000);
    expect(useInbox.getState().seenAt).toBe(5000);
  });
});
