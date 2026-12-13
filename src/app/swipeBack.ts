import { create } from "zustand";
import { closeTopmost } from "@/ui/backStack";

// «Назад» и «Вперёд» by a two-finger swipe on a touchpad, as in a browser.
// A touchpad's sideways swipe reaches the page as wheel events with `deltaX`;
// they are added up while the fingers move, and once they pass `THRESHOLD`
// the window steps back (fingers to the right) or forward (to the left). One
// swipe is one step: the swipe ends when the events stop for `QUIET_MS`, the
// coasting after the fingers lift included. A swipe that starts over a row
// that can still scroll that way (the home's ribbons) scrolls the row instead,
// and keeps doing so to its end. A phone has its own gestures and never gets here.

/** How far the fingers go, in the page's pixels, before the step is taken. */
export const THRESHOLD = 150;
/** This long without wheel events ends a swipe. */
const QUIET_MS = 220;
/** A swipe is sideways when it goes this many times further across than down. */
const SIDEWAYS = 1.5;

export type SwipeSide = "back" | "forward";

/** What the hint at the window's edge shows: which way, how far (0–1), and whether it was taken. */
export const useSwipeHint = create<{
  side: SwipeSide | null;
  progress: number;
  taken: boolean;
}>()(() => ({ side: null, progress: 0, taken: false }));

export interface SwipeSteps {
  canBack: () => boolean;
  canForward: () => boolean;
  back: () => void;
  forward: () => void;
}

/** Whether `from` or one of its parents can still scroll sideways the way `delta` points. */
export function scrollsSideways(from: EventTarget | null, delta: number): boolean {
  let node = typeof Element !== "undefined" && from instanceof Element ? from : null;
  while (node && node !== document.documentElement) {
    if (node instanceof HTMLElement && node.scrollWidth > node.clientWidth + 1) {
      const overflow = getComputedStyle(node).overflowX;
      if (overflow === "auto" || overflow === "scroll") {
        const left = node.scrollLeft;
        // A right-to-left page counts its scroll from the right edge, as negative numbers.
        const room = node.scrollWidth - node.clientWidth;
        const atStart = Math.abs(left) < 1;
        const atEnd = Math.abs(left) >= room - 1;
        if (delta < 0 ? !atStart : !atEnd) return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

/** Listens for sideways swipes on `target`; returns the function that stops it. */
export function watchSwipes(target: Window | HTMLElement, steps: SwipeSteps): () => void {
  let total = 0;
  // Decided at a swipe's start: a step to take, a row to scroll, or nothing more to do.
  let mode: "step" | "scroll" | "done" | null = null;
  let quiet: ReturnType<typeof setTimeout> | null = null;

  const end = () => {
    quiet = null;
    total = 0;
    mode = null;
    const hint = useSwipeHint.getState();
    // A taken step's hint stays a moment, so the eye catches it.
    if (hint.taken)
      setTimeout(() => useSwipeHint.setState({ side: null, progress: 0, taken: false }), 160);
    else useSwipeHint.setState({ side: null, progress: 0, taken: false });
  };

  const onWheel = (event: Event) => {
    if (!(event instanceof WheelEvent)) return;
    // A pinch comes as a wheel with Ctrl; a mouse wheel counts in lines or pages.
    if (event.ctrlKey || event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) return;
    if (quiet) clearTimeout(quiet);
    quiet = setTimeout(end, QUIET_MS);
    if (mode === "scroll" || mode === "done") return;
    const across = Math.abs(event.deltaX);
    const down = Math.abs(event.deltaY);
    if (mode === null) {
      // The first events of a swipe can be tiny: wait for one that says which way it goes.
      if (across < 2 && down < 2) return;
      if (across < down * SIDEWAYS || scrollsSideways(event.target, event.deltaX)) {
        mode = "scroll";
        return;
      }
      mode = "step";
    }
    total += event.deltaX;
    // Fingers to the right scroll the page's content to the left: a negative delta.
    const side: SwipeSide = total < 0 ? "back" : "forward";
    const can = side === "back" ? steps.canBack() : steps.canForward();
    if (!can) {
      useSwipeHint.setState({ side: null, progress: 0, taken: false });
      return;
    }
    const progress = Math.min(1, Math.abs(total) / THRESHOLD);
    if (progress < 1) {
      useSwipeHint.setState({ side, progress, taken: false });
      return;
    }
    mode = "done";
    useSwipeHint.setState({ side, progress: 1, taken: true });
    if (side === "back") steps.back();
    else steps.forward();
  };

  target.addEventListener("wheel", onWheel, { passive: true });
  return () => {
    target.removeEventListener("wheel", onWheel);
    if (quiet) clearTimeout(quiet);
    useSwipeHint.setState({ side: null, progress: 0, taken: false });
  };
}

/** «Назад» from a swipe: what is open on top closes first, as Android's back does. */
export function swipeBack(stepBack: () => void) {
  if (!closeTopmost()) stepBack();
}
