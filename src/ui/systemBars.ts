/**
 * The Android app draws under the status bar and the gesture bar. Its WebView
 * does not always tell CSS how tall they are (`env(safe-area-inset-*)` is zero
 * on many versions), and the bars' icons do not know the page's theme. The
 * native side offers `window.CloudifyBars` for both; it also sends every later
 * change of the sizes itself. Elsewhere there is no bridge: nothing happens.
 */
interface BarsBridge {
  /** `"<top>,<bottom>"` in CSS pixels. */
  get(): string;
  /** Dark icons over a light page, light ones over a dark page. */
  lightPage(light: boolean): void;
}

function bridge(): BarsBridge | undefined {
  return typeof window === "undefined"
    ? undefined
    : (window as { CloudifyBars?: BarsBridge }).CloudifyBars;
}

/** The sizes the page was born without. Called once, before anything is drawn. */
export function takeAndroidInsets(): void {
  const bars = bridge();
  if (!bars) return;
  const [top, bottom] = bars.get().split(",").map(Number);
  if (!Number.isFinite(top) || !Number.isFinite(bottom)) return;
  const style = document.documentElement.style;
  style.setProperty("--safe-top", `${top}px`);
  style.setProperty("--safe-bottom", `${bottom}px`);
}

/** The bars' icons follow the theme the page is drawn in. */
export function paintSystemBars(theme: "dark" | "light"): void {
  bridge()?.lightPage(theme === "light");
}
