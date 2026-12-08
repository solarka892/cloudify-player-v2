import { create } from "zustand";
import type { Track } from "@/api/types";
import { usePlayer } from "@/features/player/store";
import { tr } from "@/i18n";

// «Слушать позже», like YouTube's «Смотреть позже»: tracks put aside from the
// «…» menu, newest first. Kept on this computer only (SoundCloud has no such
// list), per account, with each track whole, so the list shows without a
// network too. With «Синхронизация» on, the list goes to the other computers
// (`features/sync`), and what they changed comes back through `adopt`.

export interface Later {
  track: Track;
  /** When it was put aside, ms. */
  addedAt: number;
}

interface LaterState {
  /** The account whose list this is. */
  userId: number | null;
  items: Later[];
  attach: (userId: number) => void;
  add: (track: Track) => void;
  /** Takes a track off, with «Вернуть» in the player's line. */
  remove: (trackId: number) => void;
  has: (trackId: number) => boolean;
  /** Takes the list as another computer left it (from sync), newest first. */
  adopt: (items: unknown) => void;
}

const keyOf = (userId: number) => `cloudify.later.${userId}`;

/** Whatever was stored or sent, made safe to use. */
function sane(value: unknown): Later[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Later =>
      typeof item === "object" &&
      item !== null &&
      typeof item.addedAt === "number" &&
      typeof item.track?.id === "number" &&
      typeof item.track?.title === "string",
  );
}

function load(userId: number): Later[] {
  try {
    return sane(JSON.parse(localStorage.getItem(keyOf(userId)) ?? "[]"));
  } catch {
    return [];
  }
}

function save(userId: number | null, items: Later[]) {
  if (userId === null) return;
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(items));
  } catch {
    usePlayer.getState().say(tr().later.notSaved);
  }
}

export const useLater = create<LaterState>()((set, get) => ({
  userId: null,
  items: [],
  attach: (userId) => {
    if (get().userId === userId) return;
    set({ userId, items: load(userId) });
  },
  add: (track) => {
    const { items, userId } = get();
    const words = tr().later;
    if (items.some((item) => item.track.id === track.id)) {
      usePlayer.getState().say(words.already(track.title));
      return;
    }
    const next = [{ track, addedAt: Date.now() }, ...items];
    set({ items: next });
    save(userId, next);
    usePlayer.getState().say(words.added(track.title), {
      label: words.undo,
      run: () => get().remove(track.id),
    });
  },
  remove: (trackId) => {
    const { items, userId } = get();
    const at = items.findIndex((item) => item.track.id === trackId);
    const gone = items[at];
    if (!gone) return;
    const next = items.filter((_, i) => i !== at);
    set({ items: next });
    save(userId, next);
    const words = tr().later;
    usePlayer.getState().say(words.removed(gone.track.title), {
      label: words.undo,
      run: () => {
        const now = get();
        if (now.items.some((item) => item.track.id === trackId)) return;
        const back = [...now.items];
        back.splice(Math.min(at, back.length), 0, gone);
        set({ items: back });
        save(now.userId, back);
      },
    });
  },
  has: (trackId) => get().items.some((item) => item.track.id === trackId),
  adopt: (items) => {
    const next = sane(items).sort((a, b) => b.addedAt - a.addedAt);
    set({ items: next });
    save(get().userId, next);
  },
}));
