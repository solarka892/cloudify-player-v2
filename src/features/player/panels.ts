import { create } from "zustand";
import { isAndroidApp } from "@/api/app";
import { useCloseOnBack } from "@/ui/backStack";
import { isPhone } from "@/ui/phone";

/**
 * What floats over the window from the player: the queue sheet, the lyrics,
 * the key help, the selection's desk and the sound desk. The queue, the
 * lyrics and the two desks take turns (opening one closes the others); the key help covers them while it
 * is open, and they come back after.
 */
interface Panels {
  queue: boolean;
  keys: boolean;
  desk: boolean;
  sound: boolean;
  lyrics: boolean;
  /** «Сейчас играет» across the whole window. */
  full: boolean;
  /** Opens or closes the queue; without an argument, flips it. */
  showQueue: (open?: boolean) => void;
  /** Opens or closes the key help; without an argument, flips it. */
  showKeys: (open?: boolean) => void;
  /** Opens or closes «Настроить подборку»; without an argument, flips it. */
  showDesk: (open?: boolean) => void;
  /** Opens or closes «Звук»; without an argument, flips it. */
  showSound: (open?: boolean) => void;
  /** Opens or closes «Текст»; without an argument, flips it. */
  showLyrics: (open?: boolean) => void;
  /** Opens or closes «Сейчас играет»; without an argument, flips it. */
  showFull: (open?: boolean) => void;
}

export const usePanels = create<Panels>()((set) => ({
  queue: false,
  keys: false,
  desk: false,
  sound: false,
  lyrics: false,
  full: false,
  showQueue: (open) =>
    set((s) => {
      const queue = open ?? !s.queue;
      return queue ? { queue, desk: false, sound: false, lyrics: false } : { queue };
    }),
  // A phone has no keyboard to learn: the key help never opens there.
  showKeys: (open) =>
    set((s) => ({ keys: isPhone() || isAndroidApp() ? false : (open ?? !s.keys) })),
  showDesk: (open) =>
    set((s) => {
      const desk = open ?? !s.desk;
      return desk ? { desk, queue: false, sound: false, lyrics: false } : { desk };
    }),
  showSound: (open) =>
    set((s) => {
      const sound = open ?? !s.sound;
      return sound ? { sound, queue: false, desk: false, lyrics: false } : { sound };
    }),
  showLyrics: (open) =>
    set((s) => {
      const lyrics = open ?? !s.lyrics;
      return lyrics ? { lyrics, queue: false, desk: false, sound: false } : { lyrics };
    }),
  showFull: (open) =>
    set((s) => {
      const full = open ?? !s.full;
      return full ? { full, queue: false, desk: false, sound: false, lyrics: false } : { full };
    }),
}));

/**
 * Android's «back» closes the open sheet or desk, and «Сейчас играет» (the
 * full player is under a sheet opened from it, so it is registered first).
 * Mounted once by the shell.
 */
export function usePanelsCloseOnBack() {
  const { full, queue, desk, sound, lyrics } = usePanels();
  useCloseOnBack(full, () => usePanels.getState().showFull(false));
  useCloseOnBack(queue, () => usePanels.getState().showQueue(false));
  useCloseOnBack(desk, () => usePanels.getState().showDesk(false));
  useCloseOnBack(sound, () => usePanels.getState().showSound(false));
  useCloseOnBack(lyrics, () => usePanels.getState().showLyrics(false));
}
