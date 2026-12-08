import { afterEach, describe, expect, it } from "vitest";
import {
  isNewer,
  type Keep,
  loadSeenAt,
  newestOf,
  saveSeenAt,
  seenUpTo,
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

describe("the notifications panel", () => {
  afterEach(() => {
    useInbox.getState().hide();
    useProblems.getState().hide();
    useConnection.getState().ask(false);
  });

  it("takes turns with «Что не так» and «Вход устарел»", () => {
    useProblems.getState().show();
    useInbox.getState().show("notifications");
    expect(useProblems.getState().open).toBe(false);
    expect(useInbox.getState().open).toBe("notifications");

    useProblems.getState().show();
    expect(useInbox.getState().open).toBeNull();

    useInbox.getState().show("notifications");
    useConnection.getState().ask(true);
    expect(useInbox.getState().open).toBeNull();

    useInbox.getState().toggle("notifications");
    useInbox.getState().toggle("notifications");
    expect(useInbox.getState().open).toBeNull();
  });

  it("marks what is new this time, and counts as seen only what was shown", () => {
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
