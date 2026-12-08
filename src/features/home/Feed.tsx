import { useVirtualizer } from "@tanstack/react-virtual";
import { Repeat2 } from "lucide-react";
import {
  Fragment,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Playlist, Track, User } from "@/api/types";
import { useScrollRoot } from "@/app/scrollRoot";
import { FEED, type FeedRow, feedTracks, repostNames } from "@/features/home/feedRows";
import { useFeed } from "@/features/home/queries";
import { SectionHeader, SectionProblem } from "@/features/home/SectionHeader";
import { useLikedIds, useToggleLike } from "@/features/library/likes";
import { useOpener } from "@/features/library/nav";
import { playInOrder } from "@/features/library/play";
import { currentTrack, type QueueSource, usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { RowsSkeleton, TrackRow } from "@/features/search/TrackRows";
import { useLoadMore } from "@/features/search/useLoadMore";
import { canPlay } from "@/features/selection/engine";
import { useT } from "@/i18n";
import { formatAgo } from "@/ui/format";
import { Mosaic } from "@/ui/Mosaic";

// «Лента»: what the people you follow posted and reposted, as rows to read
// (The Read First Rule). A track plays the feed from itself; a playlist opens.

const ROW = 56;
const cell = "font-bold text-[12.5px] text-fg-faint tabular-nums";
/** The «when» column, as the found rows' date column. */
const WHEN = "hidden w-[104px] shrink-0 text-right @xl:block";

const noPointing = () => {};

/**
 * The queue a press on the feed started in this run, and every track it has
 * been given: what scrolls in later joins that queue (and no other), and a
 * track taken out of it is not put back.
 */
let started: { source: QueueSource; given: Set<number> } | null = null;

/** Plays the feed's tracks in its order from `track`, as a queue of its own. */
function playFeed(tracks: readonly Track[], track: Track) {
  const source: QueueSource = { kind: "feed" };
  if (playInOrder(tracks, source, track)) {
    started = { source, given: new Set(tracks.map((t) => t.id)) };
  }
}

/** «Лента» on the home page: the newest first, paged in as the page scrolls. */
export function Feed() {
  const t = useT();
  const feed = useFeed();
  const end = useRef<HTMLDivElement>(null);
  useLoadMore(end, feed);
  const tracks = useMemo(() => feedTracks(feed.rows), [feed.rows]);

  // The feed that is playing takes in what came in after it was started.
  useEffect(() => {
    const now = started;
    if (!now || usePlayer.getState().source !== now.source) return;
    const fresh = tracks.filter((track) => !now.given.has(track.id));
    if (fresh.length === 0) return;
    for (const track of fresh) now.given.add(track.id);
    usePlayer.getState().extendSource(fresh.filter(canPlay));
  }, [tracks]);

  const failed = feed.error && feed.rows.length === 0;
  return (
    <section aria-labelledby="feed-title" className="@container">
      <SectionHeader id="feed-title" title={t.home.feed.title} />
      {feed.pending ? (
        <div className="mt-3">
          <RowsSkeleton count={8} />
        </div>
      ) : failed ? (
        <Held error={feed.error} frames={<RowsSkeleton count={8} />} className="mt-3" />
      ) : feed.rows.length === 0 ? (
        <SectionProblem text={t.home.feed.empty} />
      ) : (
        <div className="fade-in">
          <FeedList rows={feed.rows} tracks={tracks} />
        </div>
      )}
      {feed.error && feed.rows.length > 0 ? <Held error={feed.error} rest /> : null}
      <div ref={end} />
      {feed.loadingMore && <RowsSkeleton count={3} />}
    </section>
  );
}

/**
 * The rows, windowed like every long list: only those near the screen exist,
 * so a feed scrolled hundreds deep stays as light as its first page.
 */
function FeedList({ rows, tracks }: { rows: readonly FeedRow[]; tracks: readonly Track[] }) {
  const t = useT();
  const scroller = useScrollRoot();
  const list = useRef<HTMLUListElement>(null);
  const [offset, setOffset] = useState(0);
  const nowId = usePlayer((s) => currentTrack(s)?.id ?? null);
  const playing = usePlayer((s) => s.playing);
  const likedIds = useLikedIds();
  const toggleLike = useToggleLike();
  const open = useOpener();

  // Where the list starts in the page sets the windowing. Everything above it
  // can change height (the likes arrive, a shelf unfolds), so every block of
  // the page is watched, not only the list's own parent.
  useLayoutEffect(() => {
    const node = list.current;
    if (!node || !scroller) return;
    const measure = () => {
      const top =
        node.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop;
      setOffset((old) => (Math.abs(old - top) < 1 ? old : top));
    };
    measure();
    const resize = new ResizeObserver(measure);
    for (const block of scroller.children) resize.observe(block);
    return () => resize.disconnect();
  }, [scroller]);

  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller,
    estimateSize: () => ROW,
    overscan: 8,
    scrollMargin: offset,
    // Mounting under a scrolled page must not jump it back to the top.
    initialOffset: () => scroller?.scrollTop ?? 0,
  });

  return (
    <ul
      ref={list}
      aria-label={t.home.feed.title}
      className="relative -mx-2.5 mt-3"
      style={{ height: virtual.getTotalSize() }}
    >
      {virtual.getVirtualItems().map((at) => {
        const row = rows[at.index];
        if (!row) return null;
        const when = row.at ? formatAgo(row.at) : null;
        const byline = row.reposters.length > 0 ? <Reposted reposters={row.reposters} /> : null;
        const item = row.item;
        let shown: ReactNode;
        if (item.kind === "playlist") {
          shown = (
            <FeedPlaylistRow
              playlist={item}
              byline={byline}
              when={when}
              onOpen={() => open.playlist(item)}
            />
          );
        } else {
          const isNow = item.id === nowId;
          const liked = likedIds.has(item.id);
          shown = (
            <TrackRow
              track={item}
              isNow={isNow}
              playing={isNow && playing}
              liked={liked}
              source={FEED}
              byline={byline}
              when={when}
              onPoint={noPointing}
              onLike={() => toggleLike(item, liked)}
              onPlay={() => (isNow ? usePlayer.getState().toggle() : playFeed(tracks, item))}
            />
          );
        }
        return (
          <li
            key={row.key}
            aria-posinset={at.index + 1}
            aria-setsize={rows.length}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${at.start - offset}px)` }}
          >
            {shown}
          </li>
        );
      })}
    </ul>
  );
}

/** «репост от Маши», «репост от Маши и Пети», «репост от Маши и ещё 2»: each name opens them. */
function Reposted({ reposters }: { reposters: readonly User[] }) {
  const words = useT().home.feed;
  const open = useOpener();
  const said = repostNames(reposters);
  if (!said) return null;
  return (
    <span className="flex min-w-0 items-center gap-1 font-bold text-[13px] text-fg-faint">
      <span aria-hidden="true">·</span>
      <Repeat2 className="size-3.5 shrink-0" aria-hidden="true" />
      {/* A phone's line is short: the repost sign says it, the words are left for the screen reader. */}
      <span className="shrink-0 whitespace-nowrap phone:sr-only">{words.repostedBy}</span>
      {said.shown.map((user, i) => (
        <Fragment key={user.id}>
          {i > 0 && <span className="shrink-0">{words.and}</span>}
          <button
            type="button"
            onClick={() => open.artist(user)}
            className="pointer-events-auto min-w-0 truncate rounded text-left text-fg-muted transition-colors hover:text-fg"
          >
            {user.username}
          </button>
        </Fragment>
      ))}
      {said.more > 0 && (
        <span className="shrink-0 whitespace-nowrap">{words.andMore(said.more)}</span>
      )}
    </span>
  );
}

/**
 * A playlist or album in the feed: the row opens it. Its mosaic, its title,
 * «Плейлист» or «Альбом» with its owner (who opens), who reposted it, when, and
 * how many tracks it holds where a track's heart and length would be.
 */
function FeedPlaylistRow({
  playlist,
  byline,
  when,
  onOpen,
}: {
  playlist: Playlist;
  byline: ReactNode;
  when: string | null;
  onOpen: () => void;
}) {
  const t = useT();
  const words = t.home.feed;
  const open = useOpener();
  const owner = playlist.user;
  const count = playlist.trackCount;
  const kind = playlist.isAlbum ? words.album : words.playlist;
  return (
    <div className="group/row relative flex h-14 items-center gap-3 rounded-xl px-2.5 transition-colors duration-150 focus-within:bg-tint/5 hover:bg-tint/5">
      {/* The whole row opens; the names on it sit above this one. */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={
          playlist.isAlbum ? words.openAlbum(playlist.title) : words.openPlaylist(playlist.title)
        }
        className="absolute inset-0 rounded-xl"
      />
      <Mosaic
        playlist={playlist}
        coverSize={100}
        className="pointer-events-none relative size-11 shrink-0 rounded-[9px]"
      />
      <span className="pointer-events-none relative min-w-0 flex-1">
        <b
          title={playlist.title}
          className="block truncate font-extrabold text-[14.5px] leading-tight"
        >
          {playlist.title}
        </b>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 font-bold text-[13px] text-fg-faint">
          <span className="shrink-0">{kind}</span>
          {owner && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => open.artist(owner)}
                className={`pointer-events-auto min-w-0 truncate rounded text-left text-fg-muted transition-colors hover:text-fg ${byline ? "max-w-[45%] shrink-0" : ""}`}
              >
                {owner.username}
              </button>
            </>
          )}
          {byline}
        </span>
      </span>
      <span className={`pointer-events-none relative ${WHEN} ${cell}`}>{when}</span>
      <span
        className={`pointer-events-none relative w-[110px] shrink-0 text-right phone:w-auto ${cell}`}
      >
        {count > 0 ? t.common.tracks(count) : ""}
      </span>
    </div>
  );
}
