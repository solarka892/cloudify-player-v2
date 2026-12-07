import { create } from "zustand";
import { keep, loadSeenAt, saveSeenAt, seenUpTo } from "@/features/inbox/seen";
import { useConnection, useProblems } from "@/features/problems/store";

/**
 * The panel that drops from the top bar beside «Что не так». One panel there
 * at a time: opening it closes «Что не так» and «Вход устарел».
 */
export type InboxPanel = "notifications";

interface InboxState {
  /** The account whose inbox this is: what is remembered is kept per account. */
  userId: number | null;
  open: InboxPanel | null;
  /** Up to when the notifications have been seen here (ms); `null` before the first look. */
  seenAt: number | null;
  /** …and as it was when the panel opened, so what is new this time is marked. */
  seenBefore: number | null;
  /** Reads what this computer remembers for the account. */
  attach: (userId: number) => void;
  show: (panel: InboxPanel) => void;
  hide: () => void;
  toggle: (panel: InboxPanel) => void;
  /** The panel showed notifications up to `newest` (ms, SoundCloud's time). */
  sawNotifications: (newest: number | null) => void;
}

export const useInbox = create<InboxState>()((set, get) => ({
  userId: null,
  open: null,
  seenAt: null,
  seenBefore: null,
  attach: (userId) => {
    if (get().userId === userId) return;
    const store = keep();
    set({
      userId,
      open: null,
      seenAt: loadSeenAt(store, userId),
      seenBefore: null,
    });
  },
  show: (panel) => {
    // The spot under the top bar holds one panel.
    useProblems.getState().hide();
    useConnection.getState().ask(false);
    if (get().open === panel) return;
    // What is new this time is what came after the last look.
    set((s) => ({ open: panel, seenBefore: s.seenAt }));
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
}));

// «Что не так» or «Вход устарел» opening takes the spot: the inbox steps aside.
useProblems.subscribe((now, before) => {
  if (now.open && !before.open) useInbox.getState().hide();
});
useConnection.subscribe((now, before) => {
  if (now.asking && !before.asking) useInbox.getState().hide();
});
