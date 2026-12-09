import { useQueryClient } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { GripVertical, Play, X } from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { isAndroidApp } from "@/api/app";
import type { Playlist, Track } from "@/api/types";
import { useScrollRoot } from "@/app/scrollRoot";
import { keysOf } from "@/features/library/motion";
import { covered } from "@/features/library/Stage";
import { ArtistName } from "@/features/names/ArtistName";
import { uploaderName, useShownName } from "@/features/names/store";
import { currentTrack, usePlayer } from "@/features/player/store";
import { moveTrack, removeTrack } from "@/features/playlists/trackEdits";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatDuration } from "@/ui/format";
import { isPhone, phoneRoom } from "@/ui/phone";
import { stateBadge } from "@/ui/trackState";

// Your own playlist's tracks as rows, to put in order: drag a row by its grip
// (or Alt+↑/↓ on a chosen row), take one out with × (or Delete). The same
// hand as the queue sheet's, on the page instead of in a sheet.

const ROW = 56;
/** How close to the visible page's edge a dragged row has to come before the page scrolls. */
const EDGE = 48;
/** The player bar under the page. */
const BAR = 84;

interface Drag {
  key: string;
  from: number;
  to: number;
  /** Where the pointer is, and where it held the row. */
  y: number;
  grab: number;
  left: number;
  width: number;
}

/** The part of the window the page shows: under the top bar and the stuck actions, above the player. */
function visible(): { top: number; bottom: number } {
  if (isPhone()) return { top: covered(), bottom: phoneRoom().bottom };
  return { top: covered(), bottom: window.innerHeight - BAR };
}

export function ArrangeList({
  playlist,
  tracks,
  onPlay,
}: {
  playlist: Playlist;
  /** Every track as the page shows it, in its order. */
  tracks: readonly Track[];
  onPlay: (track: Track) => void;
}) {
  const t = useT();
  const words = t.playlists.tracks;
  const client = useQueryClient();
  const scroller = useScrollRoot();
  const list = useRef<HTMLUListElement>(null);
  const [offset, setOffset] = useState(0);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const nowId = usePlayer((s) => currentTrack(s)?.id ?? null);
  const keys = useMemo(() => keysOf(tracks), [tracks]);

  // Where the list starts on the page, for the windowing.
  useLayoutEffect(() => {
    const node = list.current;
    const above = node?.parentElement;
    if (!node || !above || !scroller) return;
    const measure = () => {
      const top =
        node.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop;
      setOffset((old) => (Math.abs(old - top) < 1 ? old : top));
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(above);
    return () => resize.disconnect();
  }, [scroller]);

  const rows = useVirtualizer({
    count: tracks.length,
    getScrollElement: () => scroller,
    estimateSize: () => ROW,
    getItemKey: (i) => keys[i] ?? i,
    overscan: 8,
    scrollMargin: offset,
  });

  const move = useCallback(
    (from: number, to: number) => moveTrack(client, playlist, tracks, from, to),
    [client, playlist, tracks],
  );
  const remove = (track: Track) => removeTrack(client, playlist, track);

  // A row the keyboard went to (or moved) gets the focus once it is on screen.
  useLayoutEffect(() => {
    if (focusKey === null) return;
    const at = keys.indexOf(focusKey);
    if (at < 0) {
      setFocusKey(null);
      return;
    }
    const button = list.current?.querySelector<HTMLElement>(`[data-key="${focusKey}"]`);
    if (button) {
      button.focus({ preventScroll: true });
      const r = button.getBoundingClientRect();
      const room = visible();
      if (r.top < room.top || r.bottom > room.bottom) rows.scrollToIndex(at, { align: "center" });
      setFocusKey(null);
    } else rows.scrollToIndex(at, { align: "center" });
  });

  const rowKeys = (event: KeyboardEvent, at: number) => {
    const track = tracks[at];
    if (!track) return;
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step !== 0) {
      event.preventDefault();
      const target = at + step;
      if (target < 0 || target >= tracks.length) return;
      if (event.altKey) {
        move(at, target);
        // The moved row keeps its key while it is the only copy of its track.
        setFocusKey(keys[at] ?? null);
        return;
      }
      setFocusKey(keys[target] ?? null);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setFocusKey((event.key === "Home" ? keys[0] : keys[keys.length - 1]) ?? null);
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      setFocusKey(keys[at + 1] ?? keys[at - 1] ?? null);
      remove(track);
    }
  };

  // --- dragging by the grip ----------------------------------------------------
  const dragRef = useRef<Drag | null>(null);
  dragRef.current = drag;

  /** Which place the pointer at `y` (window coordinates) points to, among the other rows. */
  const slotAt = useCallback(
    (y: number, from: number) => {
      const node = list.current;
      if (!node) return from;
      const inside = y - node.getBoundingClientRect().top;
      const above = Math.max(0, Math.min(tracks.length, Math.floor((inside - ROW / 2) / ROW) + 1));
      return above - (from < above ? 1 : 0);
    },
    [tracks.length],
  );

  const startDrag = (event: PointerEvent, at: number) => {
    if (event.button !== 0) return;
    const key = keys[at];
    const row = (event.currentTarget as HTMLElement).closest<HTMLElement>("[data-row]");
    if (key === undefined || !row) return;
    event.preventDefault();
    const rect = row.getBoundingClientRect();
    setDrag({
      key,
      from: at,
      to: at,
      y: event.clientY,
      grab: event.clientY - rect.top,
      left: rect.left,
      width: rect.width,
    });
  };

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    let frame = 0;
    const follow = (y: number) => setDrag((d) => (d ? { ...d, y, to: slotAt(y, d.from) } : d));
    const onMove = (event: globalThis.PointerEvent) => follow(event.clientY);
    const finish = (commit: boolean) => {
      const d = dragRef.current;
      setDrag(null);
      if (commit && d && d.to !== d.from) {
        move(d.from, d.to);
        setFocusKey(d.key);
      }
    };
    const onUp = () => finish(true);
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      finish(false);
    };
    // Near the visible page's top or bottom edge the page scrolls on its own.
    const edge = () => {
      const d = dragRef.current;
      if (d && scroller) {
        const room = visible();
        const speed =
          d.y < room.top + EDGE
            ? -Math.ceil((room.top + EDGE - d.y) / 4)
            : d.y > room.bottom - EDGE
              ? Math.ceil((d.y - room.bottom + EDGE) / 4)
              : 0;
        if (speed !== 0) {
          scroller.scrollTop += speed;
          follow(d.y);
        }
      }
      frame = requestAnimationFrame(edge);
    };
    frame = requestAnimationFrame(edge);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey, true);
    document.body.style.cursor = "grabbing";
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey, true);
      document.body.style.cursor = "";
    };
  }, [dragging, move, slotAt, scroller]);

  /** While a row is dragged, the rows between its place and the gap slide over by one. */
  const shiftOf = (at: number) => {
    if (!drag || at === drag.from) return 0;
    if (drag.from < drag.to && at > drag.from && at <= drag.to) return -ROW;
    if (drag.to < drag.from && at >= drag.to && at < drag.from) return ROW;
    return 0;
  };

  const tabbable = activeKey !== null && keys.includes(activeKey) ? activeKey : (keys[0] ?? null);
  const dragged = drag ? tracks[drag.from] : undefined;

  return (
    <div className="max-w-[860px]">
      {/* It speaks of Alt + ↑ / ↓: the Android app has no keyboard, and the handle says the rest. */}
      {!isAndroidApp() && (
        <p className="mb-3 font-bold text-[13px] text-fg-faint leading-normal">{words.hint}</p>
      )}
      <ul
        ref={list}
        aria-label={words.list(playlist.title)}
        className="relative"
        style={{ height: rows.getTotalSize() }}
      >
        {rows.getVirtualItems().map((v) => {
          const track = tracks[v.index];
          const key = keys[v.index];
          if (!track || key === undefined) return null;
          return (
            <li
              key={key}
              data-row
              className={`group/row absolute inset-x-0 top-0 h-14 rounded-xl transition-colors duration-150 focus-within:bg-tint/5 hover:bg-tint/5 ${drag?.key === key ? "opacity-0" : ""}`}
              style={{
                transform: `translateY(${v.start - offset + shiftOf(v.index)}px)`,
                transition: dragging ? "transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1)" : undefined,
              }}
            >
              {/* The whole row plays; the grip, the artist and × sit above it. */}
              <button
                type="button"
                data-key={key}
                tabIndex={tabbable === key ? 0 : -1}
                onClick={() => onPlay(track)}
                onKeyDown={(event) => rowKeys(event, v.index)}
                onFocus={() => setActiveKey(key)}
                aria-label={`${track.title}${track.user ? ` — ${uploaderName(track.user)}` : ""}`}
                aria-keyshortcuts="Enter Delete Alt+ArrowUp Alt+ArrowDown"
                className="absolute inset-0 rounded-xl outline-offset-[-2px]"
              />
              <RowBody
                track={track}
                isNow={track.id === nowId}
                onGrip={(event) => startDrag(event, v.index)}
                onRemove={() => remove(track)}
              />
            </li>
          );
        })}
      </ul>
      {drag &&
        dragged &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed z-[60] rounded-xl bg-panel-hover shadow-[0_18px_40px_-12px_var(--color-shadow),inset_0_0_0_1px_var(--color-rim)]"
            style={{ left: drag.left, top: drag.y - drag.grab, width: drag.width, height: ROW }}
          >
            <RowBody track={dragged} isNow={dragged.id === nowId} />
          </div>,
          document.body,
        )}
    </div>
  );
}

function RowBody({
  track,
  isNow,
  onGrip,
  onRemove,
}: {
  track: Track;
  isNow: boolean;
  onGrip?: (event: PointerEvent) => void;
  onRemove?: () => void;
}) {
  const t = useT();
  const words = t.playlists.tracks;
  const name = useShownName(track);
  const badge = stateBadge(track);
  return (
    <div className="pointer-events-none relative grid h-full grid-cols-[16px_44px_minmax(0,1fr)_auto] items-center gap-2.5 pr-2 pl-1">
      <span
        aria-hidden="true"
        onPointerDown={onGrip}
        title={onGrip ? words.drag : undefined}
        className={`grid h-full touch-none place-content-center text-fg-faint transition-colors duration-150 ${onGrip ? "pointer-events-auto cursor-grab group-focus-within/row:text-fg group-hover/row:text-fg" : "text-fg"}`}
      >
        <GripVertical className="size-4" />
      </span>
      <span className="relative size-11">
        <Artwork url={track.artworkUrl} size={100} className="size-11 rounded-[9px]" />
        <span
          aria-hidden="true"
          className="absolute inset-0 grid place-content-center rounded-[9px] bg-black/45 text-white opacity-0 transition-opacity duration-150 group-focus-within/row:opacity-100 group-hover/row:opacity-100"
        >
          <Play className="size-[18px] translate-x-px fill-current stroke-none" />
        </span>
      </span>
      <span className="min-w-0">
        <b
          title={name.title}
          className={`block truncate font-extrabold text-[14.5px] leading-tight ${isNow ? "text-glow-1" : ""}`}
        >
          {name.title}
        </b>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
          {badge && (
            <span className="shrink-0 whitespace-nowrap rounded-lg bg-tint/[0.07] px-2 py-1 font-extrabold text-[11px] text-fg-muted leading-none">
              {badge}
            </span>
          )}
          {track.user && (
            <ArtistName
              track={track}
              name={name}
              className="pointer-events-auto min-w-0 truncate rounded text-left font-semibold text-[13px] text-fg-muted transition-colors hover:text-fg"
            />
          )}
        </span>
      </span>
      <span className="flex items-center gap-0.5">
        <span className="min-w-10 text-right font-bold text-[12.5px] text-fg-faint tabular-nums">
          {formatDuration(track.durationMs)}
        </span>
        {onRemove ? (
          <button
            type="button"
            tabIndex={-1}
            onClick={onRemove}
            aria-label={words.removeOne(track.title)}
            title={words.remove}
            className="pointer-events-auto grid size-8 place-content-center rounded-full text-fg-muted opacity-0 transition-[opacity,background-color,color] duration-150 hover:bg-tint/[0.08] hover:text-fg group-focus-within/row:opacity-100 group-hover/row:opacity-100 touch:opacity-100"
          >
            <X className="size-[17px]" aria-hidden="true" />
          </button>
        ) : (
          <span className="w-8" />
        )}
      </span>
    </div>
  );
}
