import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import type { Track } from "@/api/types";

// How a wall or a shelf of covers answers a like: the cover that goes loses
// its colour and shrinks away while the rest slide into the gap; a cover that
// comes (a new like, «Вернуть», a refused unlike) opens a gap and grows into
// it, grey first, then in its colours. Only what is on screen moves, and only
// for a small change: a filter, a page that arrived or another section is a
// new list, drawn at once.

/** Keys for a list where a track may repeat: its id, then «id~2», «id~3»… */
export function keysOf(tracks: readonly { id: number }[]): string[] {
  const times = new Map<number, number>();
  return tracks.map(({ id }) => {
    const n = (times.get(id) ?? 0) + 1;
    times.set(id, n);
    return n === 1 ? String(id) : `${id}~${n}`;
  });
}

export interface Change {
  removed: string[];
  added: string[];
}

/**
 * What changed between two lists of keys, if it is small: at most `limit` keys
 * out and in together, the rest in the same order. Nothing changed: both lists
 * empty. Anything bigger (a filter, a page, a new order): `null`.
 */
export function smallChange(
  before: readonly string[],
  after: readonly string[],
  limit = 3,
): Change | null {
  const was = new Set(before);
  const is = new Set(after);
  const removed: string[] = [];
  for (const key of before) {
    if (is.has(key)) continue;
    removed.push(key);
    if (removed.length > limit) return null;
  }
  const added: string[] = [];
  for (const key of after) {
    if (was.has(key)) continue;
    added.push(key);
    if (removed.length + added.length > limit) return null;
  }
  // What stayed must still be in the same order.
  let i = 0;
  let j = 0;
  for (;;) {
    while (i < before.length && !is.has(before[i] as string)) i++;
    while (j < after.length && !was.has(after[j] as string)) j++;
    if (i >= before.length || j >= after.length) break;
    if (before[i] !== after[j]) return null;
    i++;
    j++;
  }
  return { removed, added };
}

/** Where the cover at an index sits, from the list's top left corner. */
export type Place = (index: number) => readonly [x: number, y: number];

/** A cover drawn a moment longer where it was, on its way out. */
export interface Ghost {
  key: string;
  track: Track;
  index: number;
  /** Taken out of the list, or (a shelf) pushed past its end by a new one. */
  kind: "gone" | "pushed";
  id: number;
}

interface Shift {
  before: Map<string, number>;
  after: Map<string, number>;
  added: Set<string>;
  leaving: Map<string, Ghost>;
  /** A shelf's end before the change: what was past it slides in rather than moving. */
  shownBefore: number;
  place: Place;
}

const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const ARRIVE_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
/** The colour drains from a leaving cover first; the others start moving a moment later. */
const DELAY = 140;
const MOVE_MS = 420;
const LEAVE_MS = 420;
const ARRIVE_MS = 520;

const at = ([x, y]: readonly [number, number], extra = "") => `translate(${x}px, ${y}px)${extra}`;
let ghostIds = 0;

/**
 * Moves a list's covers when one leaves or arrives. The list's `<li>`s carry
 * `data-key`; the returned ghosts are drawn by the caller as extra `<li>`s
 * (same key, `inert`) at `place(ghost.index)` until they are gone. `shown` is
 * how much of the list a shelf shows; a wall shows all of it. `list` is the
 * `<ul>`, when the caller already holds it.
 */
export function useCoverMotion(
  tracks: readonly Track[],
  keys: readonly string[],
  place: Place,
  {
    shown = Number.POSITIVE_INFINITY,
    list: given,
  }: {
    shown?: number;
    list?: RefObject<HTMLUListElement | null>;
  } = {},
): { list: RefObject<HTMLUListElement | null>; ghosts: Ghost[] } {
  const own = useRef<HTMLUListElement>(null);
  const list = given ?? own;
  const [seen, setSeen] = useState({ keys, tracks, shown });
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [shift, setShift] = useState<Shift | null>(null);

  // Worked out while rendering, from the list as it was, so a leaving cover is
  // still drawn in the very frame its track leaves the list.
  if (seen.keys !== keys || seen.shown !== shown) {
    const change = seen.keys === keys ? { removed: [], added: [] } : smallChange(seen.keys, keys);
    setSeen({ keys, tracks, shown });
    if (change === null) {
      setShift(null);
      setGhosts([]);
    } else if (change.removed.length + change.added.length > 0) {
      const before = new Map(seen.keys.map((key, i) => [key, i]));
      const after = new Map(keys.map((key, i) => [key, i]));
      const leaving = new Map<string, Ghost>();
      const leave = (key: string, index: number, kind: Ghost["kind"]) => {
        const track = seen.tracks[index];
        if (track) leaving.set(key, { key, track, index, kind, id: ++ghostIds });
      };
      for (const key of change.removed) {
        const index = before.get(key) ?? Number.POSITIVE_INFINITY;
        if (index < seen.shown) leave(key, index, "gone");
      }
      // A shelf: what a new cover pushes past the end slides out of it.
      for (let i = 0; i < Math.min(seen.shown, seen.keys.length); i++) {
        const key = seen.keys[i] as string;
        if ((after.get(key) ?? -1) >= shown) leave(key, i, "pushed");
      }
      setGhosts((now) => [...now.filter((ghost) => !after.has(ghost.key)), ...leaving.values()]);
      setShift({
        before,
        after,
        added: new Set(change.added),
        leaving,
        shownBefore: seen.shown,
        place,
      });
    }
  }

  useLayoutEffect(() => {
    const node = list.current;
    if (!shift || !node) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { place } = shift;
    let focusTo: number | null = null;
    const unseen = new Set([...shift.leaving.values()].map((ghost) => ghost.id));
    for (const li of node.querySelectorAll<HTMLElement>(":scope > li[data-key]")) {
      const key = li.dataset.key as string;
      const ghost = shift.leaving.get(key);
      if (ghost && li.dataset.ghost !== undefined) {
        unseen.delete(ghost.id);
        if (li.contains(document.activeElement)) focusTo = ghost.index;
        leaveAnimation(li, place(ghost.index), ghost.kind, still).then(
          () => setGhosts((now) => now.filter((other) => other.id !== ghost.id)),
          // Cancelled: the same cover came back before it was gone.
          () => {},
        );
        continue;
      }
      const to = shift.after.get(key);
      if (to === undefined) continue;
      if (shift.added.has(key)) {
        // Taken back before it finished leaving: the same cover turns round.
        for (const running of li.getAnimations()) running.cancel();
        arrive(li, place(to), still);
        continue;
      }
      const from = shift.before.get(key);
      if (from === undefined || from === to) continue;
      if (from >= shift.shownBefore) slideIn(li, place(to), still);
      else move(li, place(from), place(to), still);
    }
    // Ghosts far off screen were never drawn: nothing to wait for.
    if (unseen.size > 0) setGhosts((now) => now.filter((ghost) => !unseen.has(ghost.id)));
    // A cover that had the focus hands it to the one that takes its place.
    if (focusTo !== null) {
      let best: HTMLElement | null = null;
      let distance = Number.POSITIVE_INFINITY;
      for (const li of node.querySelectorAll<HTMLElement>(":scope > li:not([data-ghost])")) {
        const index = shift.after.get(li.dataset.key as string);
        if (index === undefined || Math.abs(index - focusTo) >= distance) continue;
        distance = Math.abs(index - focusTo);
        best = li;
      }
      best?.querySelector<HTMLElement>("[data-cover]")?.focus({ preventScroll: true });
    }
  }, [shift, list]);

  return { list, ghosts };
}

function leaveAnimation(
  li: HTMLElement,
  spot: readonly [number, number],
  kind: Ghost["kind"],
  still: boolean,
): Promise<unknown> {
  const from = at(spot);
  if (still) return li.animate([{ opacity: 1 }, { opacity: 0 }], fade(200, "forwards")).finished;
  if (kind === "pushed") {
    return li.animate(
      [
        { transform: from, opacity: 1 },
        { transform: at([spot[0] + 40, spot[1]]), opacity: 0 },
      ],
      { duration: 260, easing: "ease-in", fill: "forwards" },
    ).finished;
  }
  return li.animate(
    [
      { transform: from, opacity: 1, filter: "grayscale(0) brightness(1)" },
      { transform: from, opacity: 1, filter: "grayscale(1) brightness(0.55)", offset: 0.38 },
      { transform: at(spot, " scale(0.82)"), opacity: 0, filter: "grayscale(1) brightness(0.45)" },
    ],
    { duration: LEAVE_MS, easing: "ease-in-out", fill: "forwards" },
  ).finished;
}

function arrive(li: HTMLElement, spot: readonly [number, number], still: boolean) {
  if (still) {
    li.animate([{ opacity: 0 }, { opacity: 1 }], fade(240));
    return;
  }
  li.animate(
    [
      { transform: at(spot, " scale(0.84)"), opacity: 0, filter: "grayscale(1) brightness(0.5)" },
      {
        transform: at(spot, " scale(1)"),
        opacity: 1,
        filter: "grayscale(1) brightness(0.6)",
        offset: 0.55,
      },
      { transform: at(spot), opacity: 1, filter: "grayscale(0) brightness(1)" },
    ],
    { duration: ARRIVE_MS, delay: DELAY, easing: ARRIVE_EASE, fill: "backwards" },
  );
}

function move(
  li: HTMLElement,
  from: readonly [number, number],
  to: readonly [number, number],
  still: boolean,
) {
  if (still) {
    // No travel: the cover is simply in its new place, and shows that it changed.
    li.animate([{ opacity: 0.35 }, { opacity: 1 }], fade(240));
    return;
  }
  li.animate([{ transform: at(from) }, { transform: at(to) }], {
    duration: MOVE_MS,
    delay: DELAY,
    easing: EASE,
    fill: "backwards",
  });
}

function slideIn(li: HTMLElement, to: readonly [number, number], still: boolean) {
  if (still) {
    li.animate([{ opacity: 0 }, { opacity: 1 }], fade(240));
    return;
  }
  li.animate(
    [
      { transform: at([to[0] + 40, to[1]]), opacity: 0 },
      { transform: at(to), opacity: 1 },
    ],
    { duration: 340, delay: DELAY, easing: ARRIVE_EASE, fill: "backwards" },
  );
}

const fade = (duration: number, fill: FillMode = "none"): KeyframeAnimationOptions => ({
  duration,
  easing: "ease",
  fill,
});

/** The heart answers its press: it swells as it fills, and gives a little as it empties. */
export function beat(icon: Element | null, liking: boolean) {
  if (!icon || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  icon.animate(
    liking
      ? [
          { transform: "scale(1)" },
          { transform: "scale(1.28)", offset: 0.35 },
          { transform: "scale(1)" },
        ]
      : [
          { transform: "scale(1)" },
          { transform: "scale(0.78)", offset: 0.4 },
          { transform: "scale(1)" },
        ],
    { duration: liking ? 420 : 300, easing: EASE },
  );
}
