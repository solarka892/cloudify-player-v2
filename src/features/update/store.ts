import { create } from "zustand";
import { isMobileApp, isTauri } from "@/api/app";
import { ApiError } from "@/api/invoke";
import { onUpdateProgress, type UpdateInfo, updateCheck, updateInstall } from "@/api/update";
import { usePlayer } from "@/features/player/store";
import { tr } from "@/i18n";

// «Обновить»: a newer Cloudify, found on GitHub a little after start and then
// every few hours, offered by a round in the top bar, a line from the player
// (once per version a run) and «О приложении», and installed in place with
// one press (the app restarts into it).

/** The first look, after the window has settled. */
const FIRST_MS = 15_000;
/** Then this often. */
const EVERY_MS = 6 * 60 * 60 * 1000;

export type UpdatePhase = "idle" | "checking" | "downloading" | "installing" | "failed";

interface UpdateState {
  available: UpdateInfo | null;
  phase: UpdatePhase;
  /** 0–1 while downloading, when the size is known. */
  progress: number | null;
  /** What went wrong last, in the error's own words. */
  error: string | null;
  /** When it was last asked; `null`: not yet. */
  checkedAt: number | null;
  check: (opts?: { loud?: boolean }) => Promise<void>;
  install: () => Promise<void>;
}

export const useUpdate = create<UpdateState>()((set, get) => ({
  available: null,
  phase: "idle",
  progress: null,
  error: null,
  checkedAt: null,

  check: async ({ loud = false } = {}) => {
    const { phase } = get();
    if (phase === "checking" || phase === "downloading" || phase === "installing") return;
    set({ phase: "checking", error: null });
    try {
      const found = await updateCheck();
      const before = get().available?.version;
      set({ available: found, phase: "idle", checkedAt: Date.now() });
      const words = tr().settings.about.update;
      if (found && found.version !== before) {
        usePlayer.getState().say(words.found(found.version), {
          label: words.install,
          run: () => void get().install(),
        });
      } else if (!found && loud) {
        usePlayer.getState().say(words.newest);
      }
    } catch (error) {
      set({ phase: "failed", error: ApiError.from(error).message, checkedAt: Date.now() });
    }
  },

  install: async () => {
    if (!get().available || get().phase === "downloading" || get().phase === "installing") return;
    set({ phase: "downloading", progress: null, error: null });
    const stop = onUpdateProgress(({ downloaded, total }) => {
      if (total && downloaded >= total) set({ phase: "installing", progress: 1 });
      else set({ progress: total ? downloaded / total : null });
    });
    try {
      // The app restarts at the end: nothing after this runs, unless it failed.
      await updateInstall();
    } catch (error) {
      set({ phase: "failed", error: ApiError.from(error).message });
      usePlayer.getState().say(tr().settings.about.update.failed);
      // The update has to be found again before another try.
      void get().check();
    } finally {
      stop();
    }
  },
}));

/** Whether this build can update itself (a computer's app, not a phone or a browser tab). */
export const canUpdate = isTauri() && !isMobileApp();

let started = false;

/** Looks for updates for the window's life. */
export function startUpdateChecks() {
  if (started || !canUpdate) return;
  started = true;
  setTimeout(() => void useUpdate.getState().check(), FIRST_MS);
  setInterval(() => void useUpdate.getState().check(), EVERY_MS);
}
