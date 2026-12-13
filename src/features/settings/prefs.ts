import { create } from "zustand";
import { hasMini, setGlobalKeys } from "@/api/mini";
import { foundSlow, watchDrawing } from "@/ui/drawing";

// The settings no other part of the app owns: less motion, how strong the
// pages' light is, what happens when a queue runs out, the mini player
// instead of minimizing, and the keys that work from anywhere. Kept in the
// window's storage, like the volume; the settings page shows them next to the
// ones each part keeps itself (the theme, the sound, the names…).

const KEY = "cloudify.prefs";

/** «Как в системе», or less or full motion in this app whatever the system says. */
export type Motion = "system" | "reduce" | "full";
/**
 * How the window draws: «Сама решает» (full, until the window is caught drawing
 * too slowly — see `ui/drawing.ts`), always full, or always light.
 */
export type Drawing = "auto" | "full" | "light";
/** How strong the light behind the pages' big word is. */
export type PageLight = "soft" | "medium" | "full";

/** How a phone shows a list of tracks: a wall of covers, or rows as in SoundCloud's app. */
export type TrackView = "covers" | "list";

export const MOTIONS: readonly Motion[] = ["system", "reduce", "full"];
export const DRAWINGS: readonly Drawing[] = ["auto", "full", "light"];
export const TRACK_VIEWS: readonly TrackView[] = ["covers", "list"];
export const PAGE_LIGHTS: readonly PageLight[] = ["soft", "medium", "full"];

/** The light's opacity for each strength. */
const LIGHT_OPACITY: Record<PageLight, number> = { soft: 0.4, medium: 0.7, full: 1 };

export interface Prefs {
  motion: Motion;
  drawing: Drawing;
  pageLight: PageLight;
  /** A queue that runs out (repeat off) goes on as «Подборка», from what was just heard. */
  intoSelection: boolean;
  /** Minimizing the big window opens the mini player in its place. */
  miniOnMinimize: boolean;
  /** Play, pause, next, previous and the mini player from anywhere. */
  globalKeys: boolean;
  /** A light tap under the finger on a phone (buttons, swipes, likes). */
  haptics: boolean;
  /** On a phone: covers or rows (`CoverWall`). */
  trackView: TrackView;
  /** On a computer: headphones pulled out pause the music (`outputWatch.ts`). */
  pauseOnUnplug: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  motion: "system",
  drawing: "auto",
  pageLight: "full",
  intoSelection: true,
  miniOnMinimize: false,
  globalKeys: true,
  haptics: true,
  trackView: "covers",
  pauseOnUnplug: true,
};

/** Whatever was stored, made safe to use. */
export function sanePrefs(value: unknown): Prefs {
  if (typeof value !== "object" || value === null) return DEFAULT_PREFS;
  const kept = value as Partial<Record<keyof Prefs, unknown>>;
  const flag = (
    key: "intoSelection" | "miniOnMinimize" | "globalKeys" | "haptics" | "pauseOnUnplug",
  ) => (typeof kept[key] === "boolean" ? (kept[key] as boolean) : DEFAULT_PREFS[key]);
  return {
    motion: MOTIONS.find((one) => one === kept.motion) ?? DEFAULT_PREFS.motion,
    drawing: DRAWINGS.find((one) => one === kept.drawing) ?? DEFAULT_PREFS.drawing,
    pageLight: PAGE_LIGHTS.find((one) => one === kept.pageLight) ?? DEFAULT_PREFS.pageLight,
    intoSelection: flag("intoSelection"),
    miniOnMinimize: flag("miniOnMinimize"),
    globalKeys: flag("globalKeys"),
    haptics: flag("haptics"),
    trackView: TRACK_VIEWS.find((one) => one === kept.trackView) ?? DEFAULT_PREFS.trackView,
    pauseOnUnplug: flag("pauseOnUnplug"),
  };
}

function read(): Prefs {
  try {
    return sanePrefs(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return DEFAULT_PREFS;
  }
}

interface PrefsStore extends Prefs {
  set: <K extends keyof Prefs>(key: K, value: Prefs[K]) => void;
  reset: () => void;
}

export const usePrefs = create<PrefsStore>()((set, get) => {
  const save = () => {
    const {
      motion,
      drawing,
      pageLight,
      intoSelection,
      miniOnMinimize,
      globalKeys,
      haptics,
      trackView,
      pauseOnUnplug,
    } = get();
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          motion,
          drawing,
          pageLight,
          intoSelection,
          miniOnMinimize,
          globalKeys,
          haptics,
          trackView,
          pauseOnUnplug,
        }),
      );
    } catch {
      // Storage unavailable: it holds for this run.
    }
  };
  return {
    ...read(),
    set: (key, value) => {
      set({ [key]: value } as Partial<Prefs>);
      save();
    },
    reset: () => {
      set(DEFAULT_PREFS);
      save();
    },
  };
});

/**
 * Puts what the page draws from on <html>: `data-motion="reduce"` (read by
 * `ui/motion.ts` and the stylesheet), `data-lite` (`ui/drawing.ts`) and
 * `--page-light`. Both windows call it.
 */
export function applyLook(
  prefs: Pick<Prefs, "motion" | "drawing" | "pageLight"> = usePrefs.getState(),
) {
  const html = document.documentElement;
  if (prefs.motion !== "system") html.dataset.motion = prefs.motion;
  else delete html.dataset.motion;
  const light = prefs.drawing === "light" || (prefs.drawing === "auto" && foundSlow());
  if (light) html.dataset.lite = "1";
  else delete html.dataset.lite;
  html.style.setProperty("--page-light", String(LIGHT_OPACITY[prefs.pageLight]));
}

/** Called once in the main window before the first render; follows every change from then on. */
export function startPrefs() {
  applyLook();
  // «Сама решает»: the window watches how fast it draws, and goes light if it cannot keep up.
  let stopWatch = () => {};
  const watch = () => {
    stopWatch();
    stopWatch = () => {};
    if (usePrefs.getState().drawing === "auto" && !foundSlow()) {
      stopWatch = watchDrawing(() => applyLook());
    }
  };
  watch();
  // The keys are taken at every start; turned off, they are given straight back.
  if (hasMini() && !usePrefs.getState().globalKeys) void setGlobalKeys(false).catch(() => {});
  usePrefs.subscribe((now, before) => {
    if (
      now.motion !== before.motion ||
      now.drawing !== before.drawing ||
      now.pageLight !== before.pageLight
    )
      applyLook(now);
    if (now.drawing !== before.drawing) watch();
    if (now.globalKeys !== before.globalKeys && hasMini()) {
      void setGlobalKeys(now.globalKeys).catch(() => {});
    }
  });
}
