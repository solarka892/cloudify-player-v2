import { flushSync } from "react-dom";
import { stillMotion } from "@/ui/motion";

// Going somewhere else in the window — another tab, a page opened from a
// tile, a library section, a new theme or language — is a short cross-fade
// rather than a cut: the webview's View Transitions draw the old window
// fading into the new (styles/index.css sets how long). Where the webview
// has none (WebKitGTK), or motion is turned down, the change is simply made.

interface ViewTransitionLike {
  ready?: Promise<unknown>;
  finished?: Promise<unknown>;
  updateCallbackDone?: Promise<unknown>;
}

type Transitioning = Document & {
  startViewTransition?: (change: () => void) => ViewTransitionLike;
};

/** Makes `change` (state updates that redraw the window) with a cross-fade where it can. */
export function crossFade(change: () => void) {
  const doc = document as Transitioning;
  if (typeof doc.startViewTransition !== "function" || stillMotion()) {
    change();
    return;
  }
  // The new state must be on screen before the callback returns: React draws it now.
  const transition = doc.startViewTransition(() => flushSync(change));
  // A second change made while this one fades skips it: its promises then reject,
  // which is no failure — the newer change is what the window shows.
  for (const promise of [transition.ready, transition.finished, transition.updateCallbackDone])
    promise?.catch(() => {});
}
