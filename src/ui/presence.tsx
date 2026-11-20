import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";

// Leaving the way it came. A panel that is closed stays on screen a moment
// longer, marked as leaving, so the stylesheet can play its way out (see
// «Exits» in styles/index.css); then it goes. Under reduced motion it goes at
// once.

/** How long the longest exit plays (the sheets'). */
export const EXIT_MS = 200;

const still = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Whether to draw something that is `shown`, and whether it is on its way
 * out. Opened again while leaving, it simply stays.
 */
export function usePresence(shown: boolean, ms = EXIT_MS): { render: boolean; leaving: boolean } {
  const [render, setRender] = useState(shown);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (shown) {
      setRender(true);
      return;
    }
    if (still()) {
      setRender(false);
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      setRender(false);
    }, ms);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [shown, ms]);

  return { render: render || shown, leaving: render && !shown };
}

const Leaving = createContext(false);

/**
 * Whether the panel this is drawn in is on its way out: for what draws itself
 * elsewhere (a portal) and so is not a child of `Presence`'s wrapper — it
 * marks its own root `data-leaving`.
 */
export function useLeaving(): boolean {
  return useContext(Leaving);
}

/**
 * Draws `children` while `show` is on, and a moment after, marked as leaving:
 * `[data-presence="leaving"] > .drop-in` and its kin play the exits. The
 * wrapper has no box of its own (`display: contents`), so fixed and absolute
 * panels stay where they were.
 */
export function Presence({
  show,
  ms = EXIT_MS,
  children,
}: {
  show: boolean;
  ms?: number;
  children: ReactNode;
}) {
  const { render, leaving } = usePresence(show, ms);
  if (!render) return null;
  return (
    <div className="contents" data-presence={leaving ? "leaving" : "shown"}>
      <Leaving value={leaving}>{children}</Leaving>
    </div>
  );
}

/**
 * The last value that was there: a panel that closes by its data going away
 * (a menu's track set to null) keeps drawing what it showed while it leaves.
 */
export function useLast<T>(value: T | null | undefined): T | null {
  const kept = useRef<T | null>(value ?? null);
  if (value !== null && value !== undefined) kept.current = value;
  return kept.current;
}
