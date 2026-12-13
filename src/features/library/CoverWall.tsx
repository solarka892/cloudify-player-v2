import { useVirtualizer } from "@tanstack/react-virtual";
import {
  AudioLines,
  CircleArrowDown,
  Ellipsis,
  Heart,
  Pause,
  Play,
  TriangleAlert,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Track } from "@/api/types";
import { useScrollRoot } from "@/app/scrollRoot";
import { DownloadButton, Ring } from "@/features/downloads/DownloadButton";
import { useDownloadState } from "@/features/downloads/store";
import { leavesGroup, usePointing } from "@/features/library/light";
import { useLikedIds, useToggleLike } from "@/features/library/likes";
import { beat, keysOf, type Place, useCoverMotion } from "@/features/library/motion";
import { COVERED } from "@/features/library/Stage";
import { monthsOf, TimeHandle } from "@/features/library/TimeHandle";
import { TrackMenu } from "@/features/library/TrackMenu";
import { ROW_PITCH, RowsSkeleton, TrackRow } from "@/features/library/TrackRow";
import { ArtistName } from "@/features/names/ArtistName";
import { useShownName } from "@/features/names/store";
import { currentTrack, type QueueSource, usePlayer } from "@/features/player/store";
import { canPlay } from "@/features/selection/engine";
import { usePrefs } from "@/features/settings/prefs";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { usePhone } from "@/ui/phone";
import { Presence } from "@/ui/presence";
import { stateBadge } from "@/ui/trackState";

/** Narrowest tile on a wall: six across a 1440 px window, like soundcloud.com's grid. */
const MIN_TILE = 196;
const GAP_X = 24;
const GAP_Y = 28;
/** On a phone: two across, closer together. */
const PHONE_TILE = 140;
const PHONE_GAP_X = 12;
const PHONE_GAP_Y = 20;
/** Title and artist under each cover. */
export const CAPTION = 48;

/** One track: its cover to play, its name and artist always shown, its actions on hover. */
export function TrackTile({
  track,
  isNow,
  playing,
  liked,
  source,
  onPlay,
  onPoint,
  onLike,
}: {
  track: Track;
  isNow: boolean;
  playing: boolean;
  liked: boolean;
  /** Where «Играть следующим» says the track came from when nothing plays. */
  source: QueueSource;
  onPlay: () => void;
  onPoint: () => void;
  onLike: () => void;
}) {
  const t = useT();
  const more = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState(false);
  const badge = stateBadge(track);
  const off = !canPlay(track);
  const artist = track.user;
  const round =
    "grid size-9 place-content-center rounded-full bg-[var(--color-smoke-deep)] text-fg shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 hover:bg-[var(--color-smoke-hover)]";
  const download = useDownloadState(track.id);
  const name = useShownName(track);

  return (
    <div className="group/tile">
      <div
        className={`relative aspect-square overflow-hidden rounded-xl bg-panel-hover ${isNow ? "shadow-[0_0_0_3px_var(--glow-1)]" : ""}`}
      >
        <button
          type="button"
          data-cover
          disabled={off}
          onClick={onPlay}
          onMouseEnter={onPoint}
          onFocus={onPoint}
          aria-label={t.library.tile.play(track.title, isNow && playing, badge)}
          className="absolute inset-0 rounded-xl"
        >
          <Artwork
            url={track.artworkUrl}
            size={500}
            className={`size-full transition-transform duration-300 ease-out group-hover/tile:scale-[1.04] ${off ? "opacity-35" : ""}`}
          />
        </button>
        {/* A dim veil and the big play round: pointer-transparent, the cover button underneath takes the click. */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-black/35 transition-opacity duration-150 group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 ${menu ? "opacity-100" : "opacity-0"}`}
        />
        {!off && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 scale-90 place-content-center rounded-full bg-pill text-ink opacity-0 shadow-[0_10px_30px_-10px_var(--color-shadow)] transition-[opacity,scale] duration-150 group-focus-within/tile:scale-100 group-focus-within/tile:opacity-100 group-hover/tile:scale-100 group-hover/tile:opacity-100"
          >
            {isNow && playing ? (
              <Pause className="size-6 fill-current stroke-none" />
            ) : (
              <Play className="size-6 translate-x-px fill-current stroke-none" />
            )}
          </span>
        )}
        {track.access.preview && !off && (
          <span className="pointer-events-none absolute top-2 left-2 rounded-md bg-black/65 px-1.5 py-1 font-extrabold text-[10.5px] text-white/90 leading-none">
            {t.library.tile.preview}
          </span>
        )}
        {/* Saved or on its way: a small mark in the corner, always in sight (Go+, which owns that corner, is never saved).
            Not on a touch screen: there the download round below is always in sight and says the same. */}
        {download.kind !== "none" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-2 grid size-7 touch:hidden place-content-center rounded-full bg-black/60 text-white"
          >
            {download.kind === "saved" ? (
              <CircleArrowDown className="size-4 fill-glow-1 text-on-glow" />
            ) : download.kind === "failed" ? (
              <TriangleAlert className="size-3.5 text-glow-1" />
            ) : (
              <Ring progress={download.progress} size={20} quiet={download.kind !== "running"} />
            )}
          </span>
        )}
        {isNow && (
          <span className="pointer-events-none absolute top-2 right-2 grid size-7 place-content-center rounded-full bg-black/60 text-glow-1">
            <AudioLines className={`size-4 ${playing ? "" : "opacity-60"}`} aria-hidden="true" />
          </span>
        )}
        <div
          // A touch screen has no hover: there the heart and «…» are always in sight.
          className={`absolute right-2 bottom-2 flex gap-1.5 transition-[opacity,translate] duration-150 group-focus-within/tile:translate-y-0 group-focus-within/tile:opacity-100 group-hover/tile:translate-y-0 group-hover/tile:opacity-100 touch:translate-y-0 touch:opacity-100 ${menu ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}
        >
          <DownloadButton track={track} look="tile" />
          <button
            type="button"
            onClick={(event) => {
              beat(event.currentTarget.querySelector("svg"), !liked);
              onLike();
            }}
            aria-pressed={liked}
            aria-label={
              liked
                ? t.library.tile.unlikeTrack(track.title)
                : t.library.tile.likeTrack(track.title)
            }
            title={liked ? t.library.tile.unlike : t.library.tile.like}
            className={round}
          >
            <Heart
              className={`size-[18px] ${liked ? "fill-glow-1 text-glow-1" : ""}`}
              aria-hidden="true"
            />
          </button>
          <button
            ref={more}
            type="button"
            onClick={() => setMenu((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={menu}
            aria-label={t.library.tile.moreFor(track.title)}
            title={t.library.tile.more}
            className={round}
          >
            <Ellipsis className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className={`pt-2.5 leading-tight ${off ? "opacity-45" : ""}`}>
        <b
          title={
            name.fixed ? t.library.tile.uploadedAs(name.title, name.uploaded.title) : name.title
          }
          className={`block truncate font-extrabold text-[14.5px] ${isNow ? "text-glow-1" : ""}`}
        >
          {name.title}
        </b>
        {off && badge ? (
          <span className="mt-0.5 block truncate font-bold text-[13px] text-fg-faint">{badge}</span>
        ) : artist ? (
          <ArtistName
            track={track}
            name={name}
            className="mt-0.5 block max-w-full truncate rounded text-left font-bold text-[13px] text-fg-muted transition-colors hover:text-fg"
          />
        ) : null}
      </div>
      <Presence show={menu}>
        {more.current && (
          <TrackMenu
            track={track}
            anchor={more.current}
            source={source}
            onClose={() => setMenu(false)}
          />
        )}
      </Presence>
    </div>
  );
}

interface CoverWallProps {
  tracks: readonly Track[];
  /** Names the wall for screen readers: «Лайки». */
  label: string;
  /** Where the tracks play from: the queue's name in the player bar. */
  source: QueueSource;
  onPlay: (track: Track) => void;
  /**
   * When each track was added (a like's date): a long wall then gets the
   * handle at the window's edge that says which month you are in.
   */
  dateOf?: ((track: Track) => string | null) | undefined;
}

/**
 * Tracks as a wall of big covers with their names under them, like
 * soundcloud.com's grid. Only the rows near the screen exist, so thousands of
 * likes scroll as lightly as a page; pointing at a cover lends its colours to
 * the light at the top. A cover that leaves the list greys and shrinks away
 * while the rest slide into its place; one that arrives opens its own gap.
 */
export function CoverWall({ tracks, label, source, onPlay, dateOf }: CoverWallProps) {
  const scroller = useScrollRoot();
  const [width, setWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const nowId = usePlayer((s) => currentTrack(s)?.id ?? null);
  const playing = usePlayer((s) => s.playing);
  const pointAt = usePointing();
  const likedIds = useLikedIds();
  const toggleLike = useToggleLike();
  const phone = usePhone();
  // On a phone the tracks may be rows instead (Settings → Look → «Треки»): one column, short rows.
  const asRows = useRowsLook();
  const minTile = phone ? PHONE_TILE : MIN_TILE;
  const gapX = phone ? PHONE_GAP_X : GAP_X;
  const gapY = asRows ? ROW_PITCH - 64 : phone ? PHONE_GAP_Y : GAP_Y;

  const columns = asRows ? 1 : Math.max(1, Math.floor((width + gapX) / (minTile + gapX)));
  const tile = asRows ? width : width > 0 ? (width - gapX * (columns - 1)) / columns : minTile;
  const rowHeight = asRows ? ROW_PITCH : tile + CAPTION + gapY;
  const keys = useMemo(() => keysOf(tracks), [tracks]);
  const place = useCallback<Place>(
    (index) => [(index % columns) * (tile + gapX), Math.floor(index / columns) * rowHeight],
    [columns, tile, rowHeight, gapX],
  );
  const { list: wall, ghosts } = useCoverMotion(tracks, keys, place);

  // The wall's width sets its columns; where it starts sets the windowing.
  useLayoutEffect(() => {
    const node = wall.current;
    const above = node?.parentElement;
    if (!node || !above || !scroller) return;
    const measure = () => {
      setWidth(node.clientWidth);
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
  }, [scroller, wall]);

  const rows = useVirtualizer({
    count: Math.ceil(tracks.length / columns),
    getScrollElement: () => scroller,
    estimateSize: () => rowHeight,
    overscan: 2,
    scrollMargin: offset,
  });
  // Every row is the same height; when that changes (a resize), re-lay them all.
  useEffect(() => {
    if (rowHeight > 0) rows.measure();
  }, [rowHeight, rows]);

  const months = useMemo(() => (dateOf ? monthsOf(tracks, dateOf) : []), [tracks, dateOf]);
  /** The track at the top of the screen, under the top bar and the stuck actions. */
  const indexAtTop = useCallback(() => {
    if (!scroller) return 0;
    const past = scroller.scrollTop + COVERED - offset;
    return past <= 0 ? 0 : Math.min(tracks.length - 1, Math.floor(past / rowHeight) * columns);
  }, [scroller, offset, rowHeight, columns, tracks.length]);
  /** Brings the `index`-th track up to the top of the screen; the first one, the whole page. */
  const toIndex = useCallback(
    (index: number) =>
      scroller?.scrollTo({
        top: index <= 0 ? 0 : offset + Math.floor(index / columns) * rowHeight - COVERED + 8,
        behavior: "instant",
      }),
    [scroller, offset, rowHeight, columns],
  );

  const virtual = rows.getVirtualItems();
  const firstRow = virtual[0]?.index ?? 0;
  const lastRow = virtual[virtual.length - 1]?.index ?? -1;
  const tileOf = (track: Track) => {
    const isNow = track.id === nowId;
    const liked = likedIds.has(track.id);
    if (asRows) {
      return (
        <TrackRow
          track={track}
          isNow={isNow}
          playing={isNow && playing}
          liked={liked}
          source={source}
          onLike={() => toggleLike(track, liked)}
          onPlay={() => (isNow ? usePlayer.getState().toggle() : onPlay(track))}
        />
      );
    }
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
    <>
      <ul
        ref={wall}
        aria-label={label}
        onMouseLeave={() => pointAt(null)}
        onBlur={(event) => leavesGroup(event) && pointAt(null)}
        className="relative"
        style={{ height: Math.max(0, rows.getTotalSize() - gapY) }}
      >
        {virtual.flatMap((row) =>
          tracks.slice(row.index * columns, row.index * columns + columns).map((track, column) => {
            const index = row.index * columns + column;
            const key = keys[index] as string;
            const [x, y] = place(index);
            return (
              <li
                key={key}
                data-key={key}
                aria-posinset={index + 1}
                aria-setsize={tracks.length}
                className="absolute top-0 left-0 focus-within:z-10 hover:z-10"
                style={{ width: tile, transform: `translate(${x}px, ${y}px)` }}
              >
                {tileOf(track)}
              </li>
            );
          }),
        )}
        {/* Covers on their way out, a moment longer where they were. */}
        {ghosts
          .filter((ghost) => {
            const row = Math.floor(ghost.index / columns);
            return row >= firstRow && row <= lastRow;
          })
          .map((ghost) => {
            const [x, y] = place(ghost.index);
            return (
              <li
                key={ghost.key}
                data-key={ghost.key}
                data-ghost=""
                inert
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0"
                style={{ width: tile, transform: `translate(${x}px, ${y}px)` }}
              >
                {tileOf(ghost.track)}
              </li>
            );
          })}
      </ul>
      {dateOf && months.length > 0 && (
        <TimeHandle months={months} indexAtTop={indexAtTop} toIndex={toIndex} label={label} />
      )}
    </>
  );
}

/** Whether this phone shows its tracks as rows (`TrackRow`) rather than covers. */
export function useRowsLook(): boolean {
  const phone = usePhone();
  const view = usePrefs((s) => s.trackView);
  return phone && view === "list";
}

/** Quiet tiles in the wall's own rhythm while it loads. */
export function WallSkeleton({ count = 12 }: { count?: number }) {
  const asRows = useRowsLook();
  if (asRows) return <RowsSkeleton count={Math.min(count, 10)} />;
  return (
    <ul
      aria-hidden="true"
      className="grid grid-cols-[repeat(auto-fill,minmax(196px,1fr))] gap-x-6 gap-y-7 phone:grid-cols-[repeat(auto-fill,minmax(140px,1fr))] phone:gap-x-3 phone:gap-y-5"
    >
      {Array.from({ length: count }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: placeholders with no identity
        <li key={i}>
          <span className="block aspect-square rounded-xl bg-panel" />
          <span className="mt-3 block h-3 w-3/4 rounded bg-panel" />
          <span className="mt-2 block h-2.5 w-1/2 rounded bg-panel/70" />
        </li>
      ))}
    </ul>
  );
}
