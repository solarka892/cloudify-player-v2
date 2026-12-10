import { create } from "zustand";

// How fast the music plays. On a computer the pitch stays where it is, so a
// faster track sounds faster, not higher; on an iPhone the pitch goes with it,
// like a record played faster (see `engine.ts`). Kept across restarts, like the volume.

/** The chips the menus offer; the iPhone's stepper goes anywhere between the two ends. */
export const SPEEDS = [0.75, 1, 1.25, 1.5] as const;
export const SPEED_MIN = 0.5;
export const SPEED_MAX = 2;
export const SPEED_STEP = 0.05;
export type Speed = number;

/** Within the ends, on a step, without float dust (1.1500000002 → 1.15). */
export function saneSpeed(value: number): Speed {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.min(SPEED_MAX, Math.max(SPEED_MIN, value));
  return Number((Math.round(clamped / SPEED_STEP) * SPEED_STEP).toFixed(2));
}

const KEY = "cloudify.speed";

function savedSpeed(): Speed {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === null ? 1 : saneSpeed(Number(stored));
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
  setSpeed: (value) => {
    const speed = saneSpeed(value);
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
