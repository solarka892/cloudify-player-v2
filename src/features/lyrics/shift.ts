import { create } from "zustand";

// A hand-made nudge of a track's lyrics: «a little earlier», «a little later».
// Kept in the window's storage per track (the last few hundred), because the
// same «slowed» upload is wrong by the same amount every time it plays.

const KEY = "cloudify.lyricsShift";
const KEEP = 300;
/** The most the lines can be moved either way, in seconds. */
export const MAX_SHIFT = 30;
/** One press of a button, in seconds. */
export const STEP = 0.5;

type Shifts = Record<number, number>;

function saved(): Shifts {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!raw || typeof raw !== "object") return {};
    const shifts: Shifts = {};
    for (const [id, seconds] of Object.entries(raw)) {
      if (typeof seconds === "number" && Number.isFinite(seconds) && seconds !== 0) {
        shifts[Number(id)] = clamp(seconds);
      }
    }
    return shifts;
  } catch {
    return {};
  }
}

const clamp = (seconds: number) =>
  Math.round(Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, seconds)) * 10) / 10;

interface LyricsShift {
  /** Track id → seconds the lines are moved by (positive: later). */
  shifts: Shifts;
  /** Moves the track's lines by `seconds` more; 0 as `to` is «as found». */
  nudge: (id: number, seconds: number) => void;
  reset: (id: number) => void;
}

export const useLyricsShift = create<LyricsShift>()((set, get) => ({
  shifts: saved(),
  nudge: (id, seconds) => write(set, get().shifts, id, (get().shifts[id] ?? 0) + seconds),
  reset: (id) => write(set, get().shifts, id, 0),
}));

function write(
  set: (partial: { shifts: Shifts }) => void,
  before: Shifts,
  id: number,
  seconds: number,
) {
  const shifts: Shifts = { ...before };
  delete shifts[id];
  const value = clamp(seconds);
  // Newest last: when there are too many, the oldest go.
  if (value !== 0) shifts[id] = value;
  const ids = Object.keys(shifts);
  for (const old of ids.slice(0, Math.max(0, ids.length - KEEP))) delete shifts[Number(old)];
  set({ shifts });
  try {
    localStorage.setItem(KEY, JSON.stringify(shifts));
  } catch {
    // Storage may be shut; the nudge then lasts until the window closes.
  }
}
