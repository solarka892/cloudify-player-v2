import { isIosApp } from "@/api/app";

// The iPhone's keyboard. Android shortens the window when its keyboard comes
// up, so what sits at the bottom (the sheets, a panel with a field) rises above
// it by itself; its Kotlin side sets `data-keyboard` alone, which hides the mini
// player and the tab bar there too (`sendInsets` in `MobilePlugin.kt`). The iPhone's webview keeps its height and lays the
// keyboard over the page instead. Here the page does it itself: the keyboard's
// height goes to `--keyboard` on <html>, the app's root shortens by it (and the
// sheets sit on it, `--phone-dock`), and `KEYBOARD_EVENT` tells a panel to find
// its place again.

/** Sent on `window` whenever the keyboard's height changes. */
export const KEYBOARD_EVENT = "cloudify:keyboard";

/** Less than this is the webview's bars changing, not a keyboard. */
const LEAST = 80;

export function startKeyboard() {
  const view = window.visualViewport;
  if (!isIosApp() || !view) return;
  let shown = 0;
  const measure = () => {
    const covered = Math.max(0, window.innerHeight - view.height);
    const height = covered >= LEAST ? Math.round(covered) : 0;
    // The webview pushes the whole page up to show the field; the page has made room instead.
    if (view.offsetTop > 0 || window.scrollY > 0) window.scrollTo(0, 0);
    if (height === shown) return;
    shown = height;
    const html = document.documentElement;
    if (height > 0) {
      html.style.setProperty("--keyboard", `${height}px`);
      html.dataset.keyboard = "";
    } else {
      html.style.removeProperty("--keyboard");
      delete html.dataset.keyboard;
    }
    window.dispatchEvent(new Event(KEYBOARD_EVENT));
    // The field being typed in stays in sight, now that the page is shorter.
    if (height > 0 && document.activeElement instanceof HTMLElement) {
      const field = document.activeElement;
      requestAnimationFrame(() => field.scrollIntoView({ block: "nearest" }));
    }
  };
  view.addEventListener("resize", measure);
  view.addEventListener("scroll", measure);
}
