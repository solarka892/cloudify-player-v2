import { createContext, useContext } from "react";
import { create } from "zustand";

/**
 * The element the page scrolls in (the shell's `<main>`, not the window): long
 * lists window their rows against it, and sticky parts stick inside it.
 */
export const ScrollRoot = createContext<HTMLElement | null>(null);

export function useScrollRoot(): HTMLElement | null {
  return useContext(ScrollRoot);
}

/**
 * A layer over the page that does not scroll with it: what a long list puts at
 * the window's edge (the month handle, the round to the far end) is drawn
 * here, above the page and under the sheets that rise from the player.
 */
export const PageOverlay = createContext<HTMLElement | null>(null);

export function usePageOverlay(): HTMLElement | null {
  return useContext(PageOverlay);
}

/**
 * A page's row of actions stuck under the top bar: then that row draws one
 * glass under both, so the bar drops its own and no seam shows where two
 * blurs of different backgrounds would meet.
 */
export const useStuckRow = create<{ stuck: boolean }>()(() => ({ stuck: false }));
