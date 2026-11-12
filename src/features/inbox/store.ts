import { create } from "zustand";
import type { Conversation } from "@/api/types";
import {
  keep,
  loadReadHere,
  loadSeenAt,
  loadSeenCount,
  lowerSeenCount,
  type ReadHere,
  saveReadHere,
  saveSeenAt,
  saveSeenCount,
  seenUpTo,
  withRead,
} from "@/features/inbox/seen";
import { useConnection, useProblems } from "@/features/problems/store";

/**
 * The two panels that drop from the top bar beside «Что не так». One panel
 * there at a time: opening one closes the others, «Что не так» and «Вход
 * устарел» included.
 */
export type InboxPanel = "notifications" | "messages";

interface InboxState {
  /** The account whose inbox this is: what is remembered is kept per account. */
  userId: number | null;
  open: InboxPanel | null;
  /** Up to when the notifications have been seen here (ms); `null` before the first look. */
  seenAt: number | null;
  /** …and as it was when the panel opened, so what is new this time is marked. */
  seenBefore: number | null;
  /** Conversations opened here, and up to when. */
  readHere: ReadHere;
  /** SoundCloud's unread count when the messages were last opened, for when the conversations do not say. */
  seenCount: number | null;
  /** Reads what this computer remembers for the account. */
  attach: (userId: number) => void;
  show: (panel: InboxPanel) => void;
  hide: () => void;
  toggle: (panel: InboxPanel) => void;
  /** The panel showed notifications up to `newest` (ms, SoundCloud's time). */
  sawNotifications: (newest: number | null) => void;
  /** The thread was shown, up to its newest message (ms) when it is known. */
  readConversation: (conversation: Conversation, newestShown?: number | null) => void;
  /** SoundCloud's unread count as it is now (`null` while unknown). */
  noteCount: (count: number | null, opened?: boolean) => void;
}

export const useInbox = create<InboxState>()((set, get) => ({
  userId: null,
  open: null,
  seenAt: null,
  seenBefore: null,
  readHere: {},
  seenCount: null,
  attach: (userId) => {
    if (get().userId === userId) return;
    const store = keep();
    set({
      userId,
      open: null,
      seenAt: loadSeenAt(store, userId),
      seenBefore: null,
      readHere: loadReadHere(store, userId),
      seenCount: loadSeenCount(store, userId),
    });
  },
  show: (panel) => {
    // The spot under the top bar holds one panel.
    useProblems.getState().hide();
    useConnection.getState().ask(false);
    if (get().open === panel) return;
    // What is new this time is what came after the last look.
    set((s) => ({ open: panel, seenBefore: panel === "notifications" ? s.seenAt : s.seenBefore }));
  },
  hide: () => {
    if (get().open !== null) set({ open: null });
  },
  toggle: (panel) => {
    if (get().open === panel) get().hide();
    else get().show(panel);
  },
  sawNotifications: (newest) => {
    const { userId, seenAt } = get();
    const upTo = seenUpTo(seenAt, newest);
    if (upTo === seenAt || upTo === null) return;
    set({ seenAt: upTo });
    if (userId !== null) saveSeenAt(keep(), userId, upTo);
  },
  readConversation: (conversation, newestShown = null) => {
    const { userId, readHere } = get();
    const next = withRead(readHere, conversation, newestShown);
    if (readHere[conversation.id] === next[conversation.id]) return;
    set({ readHere: next });
    if (userId !== null) saveReadHere(keep(), userId, next);
  },
  noteCount: (count, opened = false) => {
    const { userId, seenCount } = get();
    const next = opened ? count : lowerSeenCount(seenCount, count);
    if (next === seenCount || next === null) return;
    set({ seenCount: next });
    if (userId !== null) saveSeenCount(keep(), userId, next);
  },
}));

// «Что не так» or «Вход устарел» opening takes the spot: the inbox steps aside.
useProblems.subscribe((now, before) => {
  if (now.open && !before.open) useInbox.getState().hide();
});
useConnection.subscribe((now, before) => {
  if (now.asking && !before.asking) useInbox.getState().hide();
});
