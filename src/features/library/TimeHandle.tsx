import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { Track } from "@/api/types";
import { usePageOverlay, useScrollRoot } from "@/app/scrollRoot";
import { tr, useT } from "@/i18n";

// A long wall's way through time, the way Telegram's fast scroller works:
// nothing at rest; scrolling wakes a slim handle at the window's right edge
// with the month you are in beside it («Март 2024»). Take the handle or the
// month and drag: the likes fly by, the month changing as they go. It rests
// again a few seconds after — never while the pointer is on it.

/** Where a month of the list begins. */
export interface Month {
  index: number;
  year: number;
  /** 0 for January. */
  month: number;
}

/** «Март 2024», in the language chosen at the moment it is shown. */
export function monthLabel({ month, year }: Pick<Month, "month" | "year">): string {
  return tr().library.handle.month(month, year);
}

/**
 * Each month the list runs through, where it begins. A track without a date
 * belongs to the month before it.
 */
export function monthsOf(
  tracks: readonly Track[],
  dateOf: (track: Track) => string | null,
): Month[] {
  const months: Month[] = [];
  let last = "";
  tracks.forEach((track, index) => {
    const iso = dateOf(track);
    const date = iso ? new Date(iso) : null;
    if (!date || Number.isNaN(date.getTime())) return;
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    if (key === last) return;
    last = key;
    months.push({ index, year: date.getFullYear(), month: date.getMonth() });
  });
  return months;
}

/** The month the `index`-th track is in (the first one for what comes before any date). */
export function monthAt(months: readonly Month[], index: number): Month | null {
  let low = 0;
  let high = months.length - 1;
  let found = 0;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if ((months[middle] as Month).index <= index) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return months[found] ?? null;
}

/**
 * Where a key on the handle goes: ↑ / ↓ a month (↑ first to the start of
 * this one), Page Up / Page Down a year, Home / End the ends of the page.
 */
export function stepTo(
  months: readonly Month[],
  index: number,
  key: string,
): number | "top" | "end" | null {
  const here = monthAt(months, index);
  if (!here) return null;
  const at = months.indexOf(here);
  switch (key) {
    case "ArrowDown":
      return months[at + 1]?.index ?? "end";
    case "ArrowUp":
      if (index > here.index) return here.index;
      return at > 0 ? (months[at - 1] as Month).index : "top";
    case "PageDown":
      return months.find((month) => month.year < here.year)?.index ?? "end";
    case "PageUp": {
      const newer = months.find((month) => month.year === here.year + 1);
      return newer && newer.index > 0 ? newer.index : "top";
    }
    case "Home":
      return "top";
    case "End":
      return "end";
    default:
      return null;
  }
}

const THUMB = 52;
/** After a scroll it stays this long; after the pointer leaves it, this long. */
const AWAKE_MS = 3000;
const LEAVE_MS = 1500;

export function TimeHandle({
  months,
  indexAtTop,
  toIndex,
  label,
}: {
  months: readonly Month[];
  /** The track at the top of the screen. */
  indexAtTop: () => number;
  /** Brings a track to the top of the screen. */
  toIndex: (index: number) => void;
  /** The list's name: «Лайки». */
  label: string;
}) {
  const t = useT();
  const scroller = useScrollRoot();
  const overlay = usePageOverlay();
  const root = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  // The listeners are set up once; they read the list as it is now.
  const live = useRef({ months, indexAtTop, toIndex });
  useLayoutEffect(() => {
    live.current = { months, indexAtTop, toIndex };
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: the handle's elements exist only once the overlay does
  useEffect(() => {
    const box = root.current;
    const edge = strip.current;
    const thumb = handle.current;
    const tip = bubble.current;
    if (!scroller || !box || !edge || !thumb || !tip) return;
    // The window's own scrollbar steps aside: this handle is the one to take.
    scroller.dataset.handle = "";
    let sleep = 0;
    let frame = 0;
    let hover = false;
    let grab: number | null = null;

    const paint = () => {
      const room = scroller.scrollHeight - scroller.clientHeight;
      const share = room > 0 ? scroller.scrollTop / room : 0;
      const y = share * Math.max(0, edge.clientHeight - THUMB);
      thumb.style.transform = `translateY(${y}px)`;
      tip.style.top = `${y + THUMB / 2}px`;
      const here = monthAt(live.current.months, live.current.indexAtTop());
      const month = here ? monthLabel(here) : "";
      if (tip.textContent !== month) tip.textContent = month;
      thumb.setAttribute("aria-valuenow", String(Math.round(share * 100)));
      thumb.setAttribute("aria-valuetext", month);
    };
    const rest = () => {
      if (grab !== null || hover || document.activeElement === thumb) {
        sleep = window.setTimeout(rest, 400);
        return;
      }
      delete box.dataset.awake;
    };
    const wake = (ms = AWAKE_MS) => {
      box.dataset.awake = "";
      window.clearTimeout(sleep);
      sleep = window.setTimeout(rest, ms);
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint();
        wake();
      });
    };
    const follow = (event: PointerEvent) => {
      const rect = edge.getBoundingClientRect();
      const share = (event.clientY - rect.top - (grab ?? THUMB / 2)) / (rect.height - THUMB);
      const room = scroller.scrollHeight - scroller.clientHeight;
      scroller.scrollTo({ top: Math.max(0, Math.min(1, share)) * room, behavior: "instant" });
      paint();
      wake();
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      // Asleep, the edge only wakes: a tap there does not throw the page somewhere.
      if (box.dataset.awake === undefined) {
        enter();
        return;
      }
      // On the handle or the month: held where it was taken. Beside them: the handle comes to the pointer.
      const onGrip = event.target instanceof Element && event.target.closest("[data-grip]");
      grab = onGrip ? event.clientY - thumb.getBoundingClientRect().top : THUMB / 2;
      box.dataset.grab = "";
      edge.setPointerCapture(event.pointerId);
      follow(event);
    };
    const move = (event: PointerEvent) => {
      if (grab !== null) follow(event);
    };
    const up = () => {
      if (grab === null) return;
      grab = null;
      delete box.dataset.grab;
      wake(hover ? AWAKE_MS : LEAVE_MS);
    };
    const enter = () => {
      hover = true;
      paint();
      wake();
    };
    const leave = () => {
      hover = false;
      wake(LEAVE_MS);
    };
    const focus = () => {
      paint();
      wake();
    };
    const blur = () => wake(LEAVE_MS);
    const key = (event: KeyboardEvent) => {
      const { months, indexAtTop, toIndex } = live.current;
      const to = stepTo(months, indexAtTop(), event.key);
      if (to === null) return;
      // The handle's keys are its own: the window's hotkeys leave them alone.
      event.preventDefault();
      event.stopPropagation();
      if (to === "top") scroller.scrollTo({ top: 0, behavior: "instant" });
      else if (to === "end") scroller.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
      else toIndex(to);
      paint();
      wake();
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    edge.addEventListener("pointerdown", down);
    edge.addEventListener("pointermove", move);
    edge.addEventListener("pointerup", up);
    edge.addEventListener("pointercancel", up);
    edge.addEventListener("pointerenter", enter);
    edge.addEventListener("pointerleave", leave);
    thumb.addEventListener("focus", focus);
    thumb.addEventListener("blur", blur);
    thumb.addEventListener("keydown", key);
    paint();
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      edge.removeEventListener("pointerdown", down);
      edge.removeEventListener("pointermove", move);
      edge.removeEventListener("pointerup", up);
      edge.removeEventListener("pointercancel", up);
      edge.removeEventListener("pointerenter", enter);
      edge.removeEventListener("pointerleave", leave);
      thumb.removeEventListener("focus", focus);
      thumb.removeEventListener("blur", blur);
      thumb.removeEventListener("keydown", key);
      window.clearTimeout(sleep);
      cancelAnimationFrame(frame);
      delete scroller.dataset.handle;
    };
  }, [scroller, overlay]);

  if (!overlay) return null;
  return createPortal(
    // A phone has no room for it at the edge, and a finger scrolls the page there.
    <div ref={root} className="group/handle phone:hidden">
      <div
        ref={strip}
        className="pointer-events-auto absolute top-[76px] right-0 bottom-[84px] w-[30px] touch-none"
      >
        <div
          ref={handle}
          data-grip=""
          role="slider"
          tabIndex={0}
          aria-label={t.library.handle.label(label)}
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          className="group/thumb absolute top-0 right-0 grid h-[52px] w-[22px] cursor-grab place-items-center justify-items-end rounded-[11px] opacity-0 transition-opacity duration-200 focus-visible:opacity-100 group-data-[awake]/handle:opacity-100 group-data-[grab]/handle:cursor-grabbing motion-reduce:transition-none"
        >
          <span className="mr-[7px] h-11 w-[5px] rounded-[3px] bg-tint/[0.42] shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ground)_35%,transparent)] transition-[width,height,background-color] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover/thumb:h-[52px] group-hover/thumb:w-2 group-hover/thumb:bg-tint/90 group-focus-visible/thumb:h-[52px] group-focus-visible/thumb:w-2 group-focus-visible/thumb:bg-tint/90 group-data-[grab]/handle:h-[52px] group-data-[grab]/handle:w-2 group-data-[grab]/handle:bg-glow-1" />
        </div>
        <span
          ref={bubble}
          data-grip=""
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-[30px] flex h-[38px] translate-x-1.5 -translate-y-1/2 cursor-grab items-center whitespace-nowrap rounded-[19px] bg-[var(--color-glass)] px-[17px] font-extrabold text-[15px] text-fg opacity-0 shadow-[inset_0_0_0_1px_var(--color-rim),0_12px_30px_-12px_var(--color-shadow)] backdrop-blur-[20px] backdrop-saturate-[1.4] transition-[opacity,translate,background-color] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-[var(--color-glass-hover)] group-data-[awake]/handle:pointer-events-auto group-data-[awake]/handle:translate-x-0 group-data-[awake]/handle:opacity-100 group-data-[grab]/handle:cursor-grabbing group-data-[grab]/handle:bg-[var(--color-glass-hover)] motion-reduce:translate-x-0 motion-reduce:transition-none"
        />
      </div>
    </div>,
    overlay,
  );
}
