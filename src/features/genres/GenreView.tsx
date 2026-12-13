import { useQuery } from "@tanstack/react-query";
import { Play, Shuffle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { systemPlaylist } from "@/api/home";
import type { Playlist, Track } from "@/api/types";
import { ListDownloadButton } from "@/features/downloads/DownloadButton";
import {
  type GenreRef,
  type GenreTab,
  genreKey,
  genreName,
  genreOf,
  genreTabs,
  searchable,
  trendingIn,
} from "@/features/genres/catalog";
import { type GenreList, useGenrePopular, useGenreRecent } from "@/features/genres/queries";
import { useSelections } from "@/features/home/queries";
import { CoverWall, WallSkeleton } from "@/features/library/CoverWall";
import { playInOrder, playShuffled } from "@/features/library/play";
import {
  asideCover,
  primaryButton,
  roundButton,
  StageActions,
  StageHeader,
  StageNote,
} from "@/features/library/Stage";
import { type QueueSource, usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { Part } from "@/features/problems/Part";
import { useLoadMore } from "@/features/search/useLoadMore";
import { canPlay } from "@/features/selection/engine";
import { useT } from "@/i18n";
import { Mosaic } from "@/ui/Mosaic";

// A genre's or a tag's own page: its name big on the light, «Слушать» and
// «Перемешать», then what is trending in it (a genre SoundCloud keeps a
// trending playlist for), its newest tracks and its most played, as tabs of
// covers paged in as the page scrolls.

/**
 * The queue a press on this page started, and every track it has been given:
 * what scrolls in later joins that queue (and no other).
 */
let started: { source: QueueSource; list: string; given: Set<number> } | null = null;

function start(list: string, tracks: readonly Track[], source: QueueSource, played: boolean) {
  if (played) started = { source, list, given: new Set(tracks.map((track) => track.id)) };
}

/** The trending playlist with every track, filled in; shared with the playlist's own page. */
function useTrending(playlist: Playlist | null, waiting: boolean, enabled: boolean): GenreList {
  const query = useQuery({
    queryKey: ["system-playlist", playlist?.urn ?? ""],
    queryFn: () => systemPlaylist(playlist?.urn ?? ""),
    enabled: enabled && playlist !== null,
  });
  return {
    tracks: query.data?.tracks ?? [],
    total: null,
    pending: waiting || (playlist !== null && query.isPending),
    error: query.isError ? query.error : null,
    hasMore: false,
    loadingMore: false,
    loadMore: () => {},
  };
}

export function GenreView({
  genre: ref,
  back,
}: {
  genre: GenreRef;
  /** The way back to where it was opened from. */
  back: { label: string; onClick: () => void };
}) {
  const t = useT();
  const known = genreOf(ref.tag);
  const key = genreKey(ref);
  const name = genreName(ref, t);
  const latin = searchable(key);

  // The trending playlist is the one SoundCloud's home rows list for this genre.
  const rows = useSelections();
  const trending = trendingIn(rows.data ?? [], known);
  const waiting = known?.trending !== undefined && rows.isPending;
  const { tabs, first } = genreTabs(trending !== null || waiting, latin);
  const [chosen, setChosen] = useState<GenreTab | null>(null);
  const tab = chosen && tabs.includes(chosen) ? chosen : first;

  const lists: Record<GenreTab, GenreList> = {
    trending: useTrending(trending, waiting, tab === "trending"),
    recent: useGenreRecent(key, tab === "recent"),
    popular: useGenrePopular(key, tab === "popular" && latin),
  };
  const list = lists[tab];
  const source: QueueSource = { kind: "playlist", title: t.genres.source[tab](name) };
  const listId = `${key}|${tab}`;

  // The queue this page started takes in what is paged in after it.
  useEffect(() => {
    const now = started;
    if (!now || now.list !== listId || usePlayer.getState().source !== now.source) return;
    const fresh = list.tracks.filter((track) => !now.given.has(track.id));
    if (fresh.length === 0) return;
    for (const track of fresh) now.given.add(track.id);
    usePlayer.getState().extendSource(fresh.filter(canPlay));
  }, [list.tracks, listId]);

  const play = (track?: Track) =>
    start(listId, list.tracks, source, playInOrder(list.tracks, source, track));
  const shuffle = () => start(listId, list.tracks, source, playShuffled(list.tracks, source));

  const total = lists.popular.total;
  const lead = [known ? t.genres.genre : t.genres.tag, total ? t.common.tracks(total) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <StageHeader
        title={name}
        lead={lead}
        back={back}
        aside={
          trending ? (
            <Mosaic playlist={trending} coverSize={500} className={asideCover} />
          ) : undefined
        }
      />
      <StageActions>
        <button
          type="button"
          disabled={list.tracks.length === 0}
          onClick={() => play()}
          className={primaryButton}
        >
          <Play className="size-5 fill-current stroke-none" aria-hidden="true" />
          {t.genres.play}
        </button>
        <button
          type="button"
          disabled={list.tracks.length === 0}
          onClick={shuffle}
          aria-label={t.genres.shuffle}
          title={t.genres.shuffle}
          className={roundButton}
        >
          <Shuffle className="size-5" aria-hidden="true" />
        </button>
        <ListDownloadButton
          tracks={list.tracks}
          what={t.library.playlist.from(source.title)}
          ready={list.tracks.length > 0}
        />
      </StageActions>

      {/* On a phone the tabs are one row that scrolls sideways, like the artist's. */}
      <nav
        aria-label={t.genres.sections}
        className="mb-6 flex flex-wrap gap-2 phone:-mx-4 phone:flex-nowrap phone:overflow-x-auto phone:whitespace-nowrap phone:px-4 phone:py-1 phone:scrollbar-none"
      >
        {tabs.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setChosen(id)}
            aria-current={tab === id ? "page" : undefined}
            className="flex h-9 items-center rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 hover:text-fg aria-[current=page]:bg-pill aria-[current=page]:text-ink aria-[current=page]:shadow-none"
          >
            {t.genres.tabs[id]}
          </button>
        ))}
      </nav>
      <Part key={tab} name={{ name: t.genres.part, form: "pl" }} frames={<WallSkeleton />}>
        <div className="min-h-[240px]">
          {tab === "popular" && !latin ? (
            <StageNote text={t.genres.empty.latinOnly} />
          ) : (
            <GenreWall
              list={list}
              label={source.kind === "playlist" ? source.title : name}
              source={source}
              empty={t.genres.empty[tab](name)}
              onPlay={play}
            />
          )}
        </div>
      </Part>
    </>
  );
}

/** One tab's tracks as a wall of covers, the next page coming in before the end is reached. */
function GenreWall({
  list,
  label,
  source,
  empty,
  onPlay,
}: {
  list: GenreList;
  label: string;
  source: QueueSource;
  empty: string;
  onPlay: (track: Track) => void;
}) {
  const end = useRef<HTMLDivElement>(null);
  useLoadMore(end, list);
  if (list.error && list.tracks.length === 0)
    return <Held error={list.error} frames={<WallSkeleton count={12} />} />;
  if (list.pending) return <WallSkeleton count={12} />;
  if (list.tracks.length === 0) return <StageNote text={empty} />;
  return (
    <>
      <CoverWall tracks={list.tracks} label={label} source={source} onPlay={onPlay} />
      {list.error ? <Held error={list.error} rest /> : null}
      <div ref={end} />
      {list.loadingMore && <WallSkeleton count={6} />}
    </>
  );
}
