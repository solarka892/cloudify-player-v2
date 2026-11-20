import { flushSync } from "react-dom";

// Going somewhere else in the window — another tab, a page opened from a
// tile, a library section, a new theme or language — is a short cross-fade
// rather than a cut: the webview's View Transitions draw the old window
// fading into the new (styles/index.css sets how long). Where the webview
// has none (WebKitGTK), or motion is turned down, the change is simply made.

type Transitioning = Document & { startViewTransition?: (change: () => void) => unknown };

/** Makes `change` (state updates that redraw the window) with a cross-fade where it can. */
export function crossFade(change: () => void) {
  const doc = document as Transitioning;
  if (
    typeof doc.startViewTransition !== "function" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    change();
    return;
  }
  // The new state must be on screen before the callback returns: React draws it now.
  doc.startViewTransition(() => flushSync(change));
}
