import { create } from "zustand";

// How fast the music plays. The pitch stays where it is (the webview keeps
// it by default), so a faster track sounds faster, not higher. Kept across
// restarts, like the volume.

export const SPEEDS = [0.75, 1, 1.25, 1.5] as const;
export type Speed = (typeof SPEEDS)[number];

const KEY = "cloudify.speed";

function savedSpeed(): Speed {
  try {
    const value = Number(localStorage.getItem(KEY));
    return SPEEDS.find((speed) => speed === value) ?? 1;
  } catch {
    return 1;
  }
}

interface SpeedState {
  speed: Speed;
  setSpeed: (speed: Speed) => void;
}

export const useSpeed = create<SpeedState>()((set) => ({
  speed: savedSpeed(),
  setSpeed: (speed) => {
    set({ speed });
    try {
      localStorage.setItem(KEY, String(speed));
    } catch {
      // Private storage unavailable: the speed just won't survive a restart.
    }
  },
}));

/** «1.25×»; the dot or comma as the language writes it is not worth it here. */
export function speedLabel(speed: number): string {
  return `${speed}×`;
}
