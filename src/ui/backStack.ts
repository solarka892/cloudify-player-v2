import { useEffect, useRef } from "react";

// Android's «back» (the gesture or the button) closes what is open on top —
// a menu, a sheet, the full player — before it steps back between pages.
// Whatever opens over the page says so with `useCloseOnBack`; the last one
// opened is the first one closed. On the desktop nobody asks, and this does
// nothing.

const open: { close: () => void }[] = [];

/** While `shown`, Android's «back» calls `close` (the newest one first). */
export function useCloseOnBack(shown: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!shown) return;
    const entry = { close: () => latest.current() };
    open.push(entry);
    return () => {
      const at = open.lastIndexOf(entry);
      if (at >= 0) open.splice(at, 1);
    };
  }, [shown]);
}

/**
 * Closes the newest open thing; false when nothing was open. It leaves the
 * list when it is no longer shown, so a menu that only steps back inside
 * itself (a submenu closing) stays for the next «back».
 */
export function closeTopmost(): boolean {
  const top = open.at(-1);
  if (!top) return false;
  top.close();
  return true;
}
