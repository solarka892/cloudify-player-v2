// Whether motion is turned down: by the system («Уменьшить движение» in its
// accessibility settings), or in Cloudify's own settings, which mark <html>
// with `data-motion="reduce"` (see `features/settings/prefs.ts`; the
// stylesheet reads the same mark). Asked at the moment motion would start, so
// a change takes effect at once.

const SYSTEM = "(prefers-reduced-motion: reduce)";

/** Whether the system itself asks for less motion. */
export function systemStill(): boolean {
  return typeof matchMedia !== "undefined" && matchMedia(SYSTEM).matches;
}

/** Whether anything should move now. `true` means: show the end at once. */
export function stillMotion(): boolean {
  if (typeof document !== "undefined" && document.documentElement.dataset.motion === "reduce")
    return true;
  return systemStill();
}
