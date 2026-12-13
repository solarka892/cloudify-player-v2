// Whether motion is turned down: by the system («Уменьшить движение» in its
// accessibility settings), or in Cloudify's own settings, which mark <html>
// with `data-motion="reduce"` (see `features/settings/prefs.ts`; the
// stylesheet reads the same mark), or by light drawing (`ui/drawing.ts`). Asked at the moment motion would start, so
// a change takes effect at once.

const SYSTEM = "(prefers-reduced-motion: reduce)";

/** Whether the system itself asks for less motion. */
export function systemStill(): boolean {
  return typeof matchMedia !== "undefined" && matchMedia(SYSTEM).matches;
}

/** Whether anything should move now. `true` means: show the end at once. */
export function stillMotion(): boolean {
  if (typeof document !== "undefined") {
    const { motion, lite } = document.documentElement.dataset;
    // Light drawing keeps the moving light and the covers' flights still too.
    if (motion === "reduce" || lite === "1") return true;
    // «Всегда полное»: moves even when the system asks for less (Windows with its
    // animation effects off asks every page to stand still).
    if (motion === "full") return false;
  }
  return systemStill();
}
