import { create } from "zustand";

// How the full-screen player lights itself, kept in the window's storage:
// the cover's glow or the cover itself blurred, each with its own strength,
// and whether the right side shows the lyrics or the visualizer.

const KEY = "cloudify.full";

export type FullLight = "glow" | "cover";
export type FullSide = "lyrics" | "visualizer";

interface FullSettings {
  light: FullLight;
  /** 0.2 … 1, for each light. */
  strength: Record<FullLight, number>;
  side: FullSide;
}

const DEFAULT: FullSettings = {
  light: "glow",
  strength: { glow: 0.8, cover: 0.6 },
  side: "lyrics",
};

function read(): FullSettings {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<FullSettings> | null;
    const clamp = (value: unknown, fallback: number) =>
      typeof value === "number" && Number.isFinite(value)
        ? Math.min(1, Math.max(0.2, value))
        : fallback;
    return {
      light: kept?.light === "cover" ? "cover" : "glow",
      strength: {
        glow: clamp(kept?.strength?.glow, DEFAULT.strength.glow),
        cover: clamp(kept?.strength?.cover, DEFAULT.strength.cover),
      },
      side: kept?.side === "visualizer" ? "visualizer" : "lyrics",
    };
  } catch {
    return DEFAULT;
  }
}

interface FullStore extends FullSettings {
  setLight: (light: FullLight) => void;
  setStrength: (strength: number) => void;
  setSide: (side: FullSide) => void;
  /** Back as it was at the first start. */
  reset: () => void;
}

export const useFull = create<FullStore>()((set, get) => {
  const save = () => {
    const { light, strength, side } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ light, strength, side }));
    } catch {
      // Storage unavailable: it holds for this run.
    }
  };
  return {
    ...read(),
    setLight: (light) => {
      set({ light });
      save();
    },
    setStrength: (value) => {
      set((s) => ({ strength: { ...s.strength, [s.light]: Math.min(1, Math.max(0.2, value)) } }));
      save();
    },
    setSide: (side) => {
      set({ side });
      save();
    },
    reset: () => {
      set(DEFAULT);
      save();
    },
  };
});
