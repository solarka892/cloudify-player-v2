import { create } from "zustand";

/**
 * What floats over the window from the player: the queue sheet, the key help,
 * the selection's desk and the sound desk. The queue and the two desks take
 * turns (opening one closes the others); the key help covers them while it
 * is open, and they come back after.
 */
interface Panels {
  queue: boolean;
  keys: boolean;
  desk: boolean;
  sound: boolean;
  /** Opens or closes the queue; without an argument, flips it. */
  showQueue: (open?: boolean) => void;
  /** Opens or closes the key help; without an argument, flips it. */
  showKeys: (open?: boolean) => void;
  /** Opens or closes «Настроить подборку»; without an argument, flips it. */
  showDesk: (open?: boolean) => void;
  /** Opens or closes «Звук»; without an argument, flips it. */
  showSound: (open?: boolean) => void;
}

export const usePanels = create<Panels>()((set) => ({
  queue: false,
  keys: false,
  desk: false,
  sound: false,
  showQueue: (open) =>
    set((s) => {
      const queue = open ?? !s.queue;
      return queue ? { queue, desk: false, sound: false } : { queue };
    }),
  showKeys: (open) => set((s) => ({ keys: open ?? !s.keys })),
  showDesk: (open) =>
    set((s) => {
      const desk = open ?? !s.desk;
      return desk ? { desk, queue: false, sound: false } : { desk };
    }),
  showSound: (open) =>
    set((s) => {
      const sound = open ?? !s.sound;
      return sound ? { sound, queue: false, desk: false } : { sound };
    }),
}));
