import { create } from "zustand";
import { tr } from "@/i18n";

// How the sound is set: the equaliser, the balance, levelling, the night
// mode, the crossfade and whether the light dances to the music. Kept in the
// window's storage, like the volume.

const KEY = "cloudify.sound";

/** The equaliser's ten bands, in Hz. */
export const BANDS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;
/** How far a band or the preamp goes either way, in dB. */
export const EQ_RANGE = 12;
/** The longest crossfade, in seconds. */
export const MAX_CROSSFADE = 12;

/** A preset's id, kept in the settings; its name is in the dictionary (`t.sound.presets`). */
export type PresetId =
  | "flat"
  | "bass"
  | "less-bass"
  | "vocal"
  | "bright"
  | "electronic"
  | "rock"
  | "hiphop"
  | "acoustic"
  | "quiet";

export interface Preset {
  id: PresetId;
  /** The name in the chosen language, read at the moment it is asked for. */
  readonly name: string;
  gains: readonly number[];
}

const preset = (id: PresetId, gains: readonly number[]): Preset => ({
  id,
  get name() {
    return tr().sound.presets[id];
  },
  gains,
});

/** Starting points; moving any band makes it «Своё». */
export const PRESETS: readonly Preset[] = [
  preset("flat", [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  preset("bass", [6, 5, 4, 2, 0, 0, 0, 0, 0, 0]),
  preset("less-bass", [-6, -5, -3, -1, 0, 0, 0, 0, 0, 0]),
  preset("vocal", [-2, -2, -1, 1, 3, 4, 3, 1, 0, -1]),
  preset("bright", [0, 0, 0, 0, 0, 1, 2, 4, 5, 6]),
  preset("electronic", [5, 4, 1, 0, -2, 1, 0, 2, 4, 5]),
  preset("rock", [4, 3, 2, 0, -1, -1, 1, 3, 4, 4]),
  preset("hiphop", [5, 5, 2, 3, -1, -1, 1, 0, 2, 3]),
  preset("acoustic", [3, 3, 2, 1, 1, 1, 2, 2, 2, 1]),
  preset("quiet", [2, 1, 0, 0, 0, -1, -2, -3, -3, -4]),
];

export interface Equaliser {
  on: boolean;
  /** dB per band, −12…+12. */
  gains: number[];
  /** dB, −12…+12: the whole signal before the bands. */
  preamp: number;
  /** The preset the bands came from, `null` once moved by hand. */
  preset: string | null;
}

export interface SoundSettings {
  equaliser: Equaliser;
  /** −1 (left) … +1 (right). */
  balance: number;
  /** Every track equally loud, by its measured loudness. */
  level: boolean;
  /** Quiet parts louder, loud parts quieter: a soft compressor. */
  night: boolean;
  /** Seconds the end of a track and the start of the next overlap; 0 is off. */
  crossfade: number;
  /** The light moves with the sound itself rather than its outline. */
  dancing: boolean;
}

export const DEFAULT_SOUND: SoundSettings = {
  equaliser: { on: false, gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], preamp: 0, preset: "flat" },
  balance: 0,
  level: true,
  night: false,
  crossfade: 0,
  dancing: false,
};

const clamp = (value: unknown, low: number, high: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(high, Math.max(low, value))
    : fallback;

/** Whatever was stored, made safe to use. */
export function sane(value: unknown): SoundSettings {
  if (typeof value !== "object" || value === null) return DEFAULT_SOUND;
  const stored = value as Partial<SoundSettings> & { equaliser?: Partial<Equaliser> };
  const eq: Partial<Equaliser> = stored.equaliser ?? {};
  const gains = BANDS.map(
    (_, i) =>
      Math.round(clamp(Array.isArray(eq.gains) ? eq.gains[i] : 0, -EQ_RANGE, EQ_RANGE, 0) * 2) / 2,
  );
  const preset =
    typeof eq.preset === "string" && PRESETS.some((p) => p.id === eq.preset) ? eq.preset : null;
  return {
    equaliser: {
      on: typeof eq.on === "boolean" ? eq.on : false,
      gains,
      preamp: Math.round(clamp(eq.preamp, -EQ_RANGE, EQ_RANGE, 0) * 2) / 2,
      preset,
    },
    balance: Math.round(clamp(stored.balance, -1, 1, 0) * 20) / 20,
    level: typeof stored.level === "boolean" ? stored.level : DEFAULT_SOUND.level,
    night: typeof stored.night === "boolean" ? stored.night : false,
    crossfade: Math.round(clamp(stored.crossfade, 0, MAX_CROSSFADE, 0)),
    dancing: typeof stored.dancing === "boolean" ? stored.dancing : false,
  };
}

function saved(): SoundSettings {
  try {
    return sane(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return DEFAULT_SOUND;
  }
}

interface SoundStore {
  settings: SoundSettings;
  setEqualiserOn: (on: boolean) => void;
  setBand: (index: number, db: number) => void;
  setPreamp: (db: number) => void;
  pickPreset: (id: string) => void;
  setBalance: (balance: number) => void;
  setLevel: (on: boolean) => void;
  setNight: (on: boolean) => void;
  setCrossfade: (seconds: number) => void;
  setDancing: (on: boolean) => void;
  /** Everything back as it was at the first start. */
  reset: () => void;
}

export const useSound = create<SoundStore>()((set, get) => {
  const apply = (next: SoundSettings) => {
    const settings = sane(next);
    set({ settings });
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Storage unavailable: the settings hold for this run.
    }
  };
  const eq = (patch: Partial<Equaliser>) => {
    const { settings } = get();
    apply({ ...settings, equaliser: { ...settings.equaliser, ...patch } });
  };
  return {
    settings: saved(),
    setEqualiserOn: (on) => eq({ on }),
    setBand: (index, db) => {
      const gains = [...get().settings.equaliser.gains];
      gains[index] = db;
      eq({ gains, preset: null, on: true });
    },
    setPreamp: (preamp) => eq({ preamp, on: true }),
    pickPreset: (id) => {
      const preset = PRESETS.find((p) => p.id === id);
      if (preset) eq({ gains: [...preset.gains], preset: id, on: true });
    },
    setBalance: (balance) => apply({ ...get().settings, balance }),
    setLevel: (level) => apply({ ...get().settings, level }),
    setNight: (night) => apply({ ...get().settings, night }),
    setCrossfade: (crossfade) => apply({ ...get().settings, crossfade }),
    setDancing: (dancing) => apply({ ...get().settings, dancing }),
    reset: () => apply(DEFAULT_SOUND),
  };
});

/** Whether the equaliser changes anything at all. */
export function isFlat(eq: Equaliser): boolean {
  return !eq.on || (eq.preamp === 0 && eq.gains.every((gain) => gain === 0));
}
