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

  it("moves up to now, or to the newest if SoundCloud's clock runs ahead", () => {
    const now = T("2026-11-12T15:00:00Z");
    expect(seenUpTo(null, null, now)).toBe(now);
    expect(seenUpTo(null, T("2026-11-12T15:02:00Z"), now)).toBe(T("2026-11-12T15:02:00Z"));
    // Never back in time.
    expect(seenUpTo(T("2026-11-12T16:00:00Z"), null, now)).toBe(T("2026-11-12T16:00:00Z"));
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
    const now = T("2026-11-12T15:00:00Z");
    let read: ReadHere = {};
    const talk = conversation("42:7", true, "2026-11-12T10:00:00Z");
    expect(isUnread(talk, read)).toBe(true);
    read = withRead(read, talk, now);
    expect(isUnread(talk, read)).toBe(false);
    // A newer message makes it unread again.
    expect(isUnread({ ...talk, updatedAt: "2026-11-12T16:00:00Z" }, read)).toBe(true);
    // SoundCloud saying it is read, or saying nothing, is never unread.
    expect(isUnread(conversation("x", false), {})).toBe(false);
    expect(isUnread(conversation("y", null), {})).toBe(false);
    // Opened, and no time to compare with: read.
    const timeless = conversation("z", true, null);
    expect(isUnread(timeless, withRead({}, timeless, now))).toBe(false);
  });

  it("are kept for the latest few hundred, and survive a broken store", () => {
    const store = memory();
    let read: ReadHere = {};
    const now = T("2026-11-12T15:00:00Z");
    for (let i = 0; i < 205; i++) read = withRead(read, conversation(`c${i}`, true), now + i);
    expect(Object.keys(read)).toHaveLength(200);
    expect(read.c0).toBeUndefined();
    expect(read.c204).toBe(now + 204);
    // Read at the same moment as everything else, the latest one still stays.
    const same = withRead(read, conversation("new", true), 0);
    expect(same.new).toBeDefined();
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

  it("mark what is new this time, and count it seen once closed", () => {
    useInbox.setState({ seenAt: 1000, seenBefore: null });
    useInbox.getState().show("notifications");
    expect(useInbox.getState().seenBefore).toBe(1000);
    useInbox.getState().sawNotifications(Date.now() + 60_000);
    // What was new when it opened stays marked while it is open.
    expect(useInbox.getState().seenBefore).toBe(1000);
    useInbox.getState().hide();
    expect(useInbox.getState().seenAt).toBeGreaterThan(Date.now());
  });
});
