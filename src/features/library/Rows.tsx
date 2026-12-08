import { ChevronRight } from "lucide-react";
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Track } from "@/api/types";
import { CAPTION, TrackTile } from "@/features/library/CoverWall";
import { leavesGroup, usePointing } from "@/features/library/light";
import { useLikedIds, useToggleLike } from "@/features/library/likes";
import { keysOf, type Place, useCoverMotion } from "@/features/library/motion";
import { currentTrack, type QueueSource, usePlayer } from "@/features/player/store";
import { Part } from "@/features/problems/Part";
import { usePhone } from "@/ui/phone";

// «Всё» as shelves: each section shows exactly one row, as much as fits the
// window, and its title opens the whole section.

/** How many items at least `min` px wide fit side by side in the element, and how wide each is. */
function useRowFit(row: RefObject<HTMLUListElement | null>, min: number, gap: number) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = row.current;
    if (!node) return;
    const measure = () => setWidth(node.clientWidth);
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    return () => resize.disconnect();
  }, [row]);
  const count = Math.max(1, Math.floor((width + gap) / (min + gap)));
  return { count, cell: width > 0 ? (width - gap * (count - 1)) / count : min };
}

/**
 * A shelf: its title is the way to the whole section. A shelf whose rest has
 * no page of its own (SoundCloud's rows on the home page) says `unfolded`: its
 * title then shows the rest in place, and folds it back.
 */
export function Shelf({
  id,
  title,
  count,
  onOpen,
  one = false,
  unfolded,
  children,
}: {
  id: string;
  title: string;
  count: string | null;
  onOpen: () => void;
  /** The title names one thing («История»), so «сломалась», not «сломались». */
  one?: boolean;
  /** Whether the whole row shows in place, for a shelf that unfolds instead of opening. */
  unfolded?: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="fade-in mb-10">
      <h2 id={id} className="mb-[18px]">
        <button
          type="button"
          onClick={onOpen}
          aria-expanded={unfolded}
          className="group inline-flex items-center gap-2.5 rounded-lg pr-1 phone:text-left"
        >
          {/* A long name may take two lines on a phone. */}
          <span className="font-bold font-display text-[19px] leading-none tracking-[-0.02em] phone:leading-[1.1]">
            {title}
          </span>
          {count && (
            <span className="font-bold text-[14px] text-fg-faint tabular-nums leading-none">
              {count}
            </span>
          )}
          <ChevronRight
            className={`-ml-1 size-5 text-fg-muted transition-[translate,rotate,color] duration-150 group-hover:text-fg ${unfolded ? "rotate-90 group-hover:translate-y-0.5" : "group-hover:translate-x-0.5"}`}
            aria-hidden="true"
          />
        </button>
      </h2>
      {/* A shelf that breaks is only that shelf: the others keep working. */}
      <Part name={{ name: title, form: one ? "f" : "pl" }} frames={<RowSkeleton />}>
        {children}
      </Part>
    </section>
  );
}

const ROW_GAP = 18;
/** On a phone the cells are narrower and closer, so a row still holds two. */
const PHONE_MIN = 140;
const PHONE_GAP = 12;

/**
 * One row of track tiles, as many as fit; pointing at one lends the light its
 * colours. A cover that leaves greys and shrinks away while the rest slide
 * over and the next one comes in from the end; a new like comes in first and
 * pushes the last one out.
 */
export function CoverRow({
  tracks,
  label,
  source,
  onPlay,
}: {
  tracks: readonly Track[];
  label: string;
  source: QueueSource;
  onPlay: (track: Track) => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  const phone = usePhone();
  const gap = phone ? PHONE_GAP : ROW_GAP;
  const { count, cell } = useRowFit(list, phone ? PHONE_MIN : 168, gap);
  const keys = useMemo(() => keysOf(tracks), [tracks]);
  const place = useCallback<Place>((index) => [index * (cell + gap), 0], [cell, gap]);
  const { ghosts } = useCoverMotion(tracks, keys, place, { shown: count, list });
  const nowId = usePlayer((s) => currentTrack(s)?.id ?? null);
  const playing = usePlayer((s) => s.playing);
  const pointAt = usePointing();
  const likedIds = useLikedIds();
  const toggleLike = useToggleLike();
  const tile = (track: Track) => {
    const isNow = track.id === nowId;
    const liked = likedIds.has(track.id);
    return (
      <TrackTile
        track={track}
        isNow={isNow}
        playing={isNow && playing}
        liked={liked}
        source={source}
        onPoint={() => pointAt(track.artworkUrl)}
        onLike={() => toggleLike(track, liked)}
        onPlay={() => (isNow ? usePlayer.getState().toggle() : onPlay(track))}
      />
    );
  };
  return (
    <ul
      ref={list}
      aria-label={label}
      onMouseLeave={() => pointAt(null)}
      onBlur={(event) => leavesGroup(event) && pointAt(null)}
      className="relative"
      style={{ height: cell + CAPTION }}
    >
      {tracks.slice(0, count).map((track, index) => {
        const key = keys[index] as string;
        const [x] = place(index);
        return (
          <li
            key={key}
            data-key={key}
            className="absolute top-0 left-0 focus-within:z-10 hover:z-10"
            style={{ width: cell, transform: `translate(${x}px, 0px)` }}
          >
            {tile(track)}
          </li>
        );
      })}
      {ghosts.map((ghost) => {
        const [x] = place(ghost.index);
        return (
          <li
            key={ghost.key}
            data-key={ghost.key}
            data-ghost=""
            inert
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0"
            style={{ width: cell, transform: `translate(${x}px, 0px)` }}
          >
            {tile(ghost.track)}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * One row of tiles (playlists, people, stations), as many as fit. With `all`,
 * every item in the same columns: the first row stays where it was and the
 * rest comes in under it.
 */
export function TileRow<T>({
  items,
  label,
  min = 168,
  all = false,
  render,
}: {
  items: readonly T[];
  label: string;
  min?: number;
  all?: boolean;
  render: (item: T) => ReactNode;
}) {
  const row = useRef<HTMLUListElement>(null);
  const phone = usePhone();
  const { count } = useRowFit(row, phone ? Math.min(min, PHONE_MIN) : min, phone ? PHONE_GAP : 18);
  return (
    <ul
      ref={row}
      aria-label={label}
      className="grid gap-x-[18px] gap-y-5 phone:gap-x-3 phone:gap-y-4"
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {(all ? items : items.slice(0, count)).map(render)}
    </ul>
  );
}

/** A row-high quiet strip while a shelf loads. */
export function RowSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="grid h-[232px] auto-rows-[232px] grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-[18px] overflow-hidden phone:grid-cols-[repeat(auto-fill,minmax(140px,1fr))] phone:gap-3"
    >
      {["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l"].map((key) => (
        <span key={key} className="rounded-xl bg-panel" />
      ))}
    </div>
  );
}
