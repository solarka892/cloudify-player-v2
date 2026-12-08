import { useEffect } from "react";
import { hasMini, isMinimized } from "@/api/mini";
import { openMini, useMini } from "@/features/mini/link";
import { currentTrack, usePlayer } from "@/features/player/store";
import { usePrefs } from "@/features/settings/prefs";

// «Сворачивать в мини-плеер»: the big window minimized while a track is on
// opens the mini player in its place. The window has no event for being
// minimized, so it looks when the page stops being seen (a minimized window
// is hidden) and, where a system does not say that, a moment after the window
// loses the focus; then it asks the window itself whether it is minimized —
// a window merely covered by another, or hidden with ⌘H, is not.

/** How long after the focus goes the window asks again (the minimize animation takes a moment). */
const AFTER_BLUR_MS = 600;

/** Mounted once by the shell. Nothing happens on a phone or in a plain browser tab. */
export function useMiniOnMinimize() {
  useEffect(() => {
    if (!hasMini()) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const look = () => {
      if (!usePrefs.getState().miniOnMinimize || useMini.getState().open) return;
      if (!currentTrack(usePlayer.getState())) return;
      void isMinimized().then(
        (minimized) => {
          // Opened meanwhile (⌃⌥M minimizes the window too): nothing more to do.
          if (minimized && !useMini.getState().open) openMini();
        },
        () => {},
      );
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") look();
    };
    const onBlur = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(look, AFTER_BLUR_MS);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
}
