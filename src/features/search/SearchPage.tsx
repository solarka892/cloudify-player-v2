import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  ChevronDown,
  LoaderCircle,
  Play,
  Radio,
  SlidersHorizontal,
} from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { artistTopTracks } from "@/api/people";
import type { Me, Playlist, Track, User } from "@/api/types";
import { useScrollRoot } from "@/app/scrollRoot";
import { ArtistView } from "@/features/artist/ArtistView";
import { genreKey } from "@/features/genres/catalog";
import { GenreView } from "@/features/genres/GenreView";
import { useOpener } from "@/features/library/nav";
import { PageLight } from "@/features/library/PageLight";
import { playInOrder } from "@/features/library/play";
import { Shelf, TileRow } from "@/features/library/Rows";
import {
  covered,
  primaryButton,
  roundButton,
  StageActions,
  StageHeader,
  StageNote,
} from "@/features/library/Stage";
import { PersonTile, PlaylistTile, TileGrid, TileSkeleton } from "@/features/library/Tiles";
import { SectionTitle } from "@/features/library/views/actions";
import { tileLine, usePlayPlaylist } from "@/features/library/views/CollectionViews";
import { useArtistRadio } from "@/features/library/views/PeopleViews";
import { PlaylistView } from "@/features/library/views/PlaylistView";
import { Held } from "@/features/problems/Held";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { bestArtist } from "@/features/search/best";
import { FilterColumn } from "@/features/search/FilterColumn";
import { cleanFilters, hasFilters } from "@/features/search/filters";
import {
  type SearchList,
  useAlbumResults,
  usePlaylistResults,
  useTrackResults,
  useUserResults,
} from "@/features/search/queries";
import { type Category, useSearch } from "@/features/search/store";
import {
  RowsSkeleton,
  TrackListHead,
  TrackRowColumns,
  TrackRowList,
} from "@/features/search/TrackRows";
import { useLoadMore } from "@/features/search/useLoadMore";
import { TrackView } from "@/features/track/TrackView";
import { tr, useT, type Words } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatCount } from "@/ui/format";
import { usePhone } from "@/ui/phone";

/** The chips over the results, in order; their names are `search.categories`. */
const CATEGORIES: readonly Category[] = ["all", "tracks", "users", "playlists", "albums"];

/** How many found tracks «Всё» shows before «Треки» opens them all. */
const BEST_TRACKS = 10;

function followersLine(t: Words, user: User): string {
  return user.followersCount != null ? t.common.followers(user.followersCount) : "";
}

/** Plays an artist's most played tracks, fetched the moment it is asked; one at a time. */
function usePlayTop() {
  const client = useQueryClient();
  const play = useMutation({
    mutationFn: (user: User) =>
      client.fetchQuery({
        queryKey: ["artist", user.id, "top"],
        queryFn: () => artistTopTracks(user.id, { limit: 50 }),
      }),
    onSuccess: (page, user) => playInOrder(page.items, { kind: "artist", title: user.username }),
    onError: (error, user) => {
      const words = tr().search;
      actionFailed(
        "artist-top",
        actionWords(words.topFailed, words.topFailedWhy(user.username), error),
        error,
      );
    },
  });
  return {
    play: (user: User) => play.mutate(user),
    busyId: play.isPending ? (play.variables?.id ?? null) : null,
  };
}

/**
 * «Поиск»: the answer first — when the query names an artist, the artist with
 * their face and radio — then the tracks found as rows, then one shelf of
 * each other kind. Each kind opens in full, paged in as you scroll; tracks in
 * full come with a column of filters.
 */
export function SearchPage({ me }: { me: Me }) {
  const t = useT();
  const query = useSearch((s) => s.query) ?? "";
  const opened = useSearch((s) => s.opened);
  const users = useUserResults(query);
  const best = users.pending ? null : bestArtist(users.items, query);
  const scroller = useScrollRoot();
  // Where the results were scrolled to when something was opened from them.
  const resultsAt = useRef(0);
  const comingBack = useRef(false);

  // Whatever opens an artist or playlist here (a row, a tile, the player's
  // artist name), the results remember where they were and the page starts at the top.
  useEffect(() => {
    if (!scroller) return;
    return useSearch.subscribe((now, before) => {
      if (now.query !== before.query) {
        resultsAt.current = 0;
      } else if (now.opened && now.opened !== before.opened) {
        if (!before.opened) resultsAt.current = scroller.scrollTop;
        scroller.scrollTo({ top: 0 });
      }
    });
  }, [scroller]);

  const back = useMemo(
    () => ({
      label: t.search.back,
      onClick: () => {
        comingBack.current = true;
        useSearch.getState().back();
      },
    }),
    [t],
  );

  // A new search opens at its top; coming back lands where the results were left.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs for each new query
  useEffect(() => {
    scroller?.scrollTo({ top: 0 });
  }, [query, scroller]);
  useLayoutEffect(() => {
    if (opened || !comingBack.current || !scroller) return;
    const top = resultsAt.current;
    scroller.scrollTo({ top });
    // A windowed list mounting under the page sets its own scroll first; land after it.
    const frame = requestAnimationFrame(() => {
      comingBack.current = false;
      scroller.scrollTo({ top });
    });
    return () => cancelAnimationFrame(frame);
  }, [opened, scroller]);

  const cover = opened
    ? opened.kind === "artist"
      ? opened.user.avatarUrl
      : opened.kind === "track"
        ? opened.track.artworkUrl
        : opened.kind === "genre"
          ? null
          : (opened.playlist.artworkUrl ?? opened.playlist.covers[0] ?? null)
    : (best?.avatarUrl ?? null);

  return (
    // The ground behind the light is what its grain blends into; without it the grain shows as haze.
    <div className="relative isolate min-h-full bg-ground">
      <PageLight cover={cover} />
      <div className="@container relative z-10 px-14 pb-12 phone:px-4 phone:pb-10">
        {opened?.kind === "artist" ? (
          <ArtistView key={opened.user.id} me={me} user={opened.user} back={back} />
        ) : opened?.kind === "playlist" ? (
          <PlaylistView key={opened.playlist.id} me={me} playlist={opened.playlist} back={back} />
        ) : opened?.kind === "track" ? (
          <TrackView key={opened.track.id} me={me} track={opened.track} back={back} />
        ) : opened?.kind === "genre" ? (
          <GenreView key={genreKey(opened.genre)} genre={opened.genre} back={back} />
        ) : (
          <Results key={query} me={me} query={query} best={best} users={users} />
        )}
      </div>
    </div>
  );
}

function Results({
  me,
  query,
  best,
  users,
}: {
  me: Me;
  query: string;
  best: User | null;
  users: SearchList<User>;
}) {
  const t = useT();
  const category = useSearch((s) => s.category);
  const tracks = useTrackResults(query);
  const albums = useAlbumResults(query);
  const playlists = usePlaylistResults(query);
  const scroller = useScrollRoot();
  const start = useRef<HTMLDivElement>(null);
  const source = useMemo(() => ({ kind: "search", title: query }) as const, [query]);

  const show = (next: Category) => {
    useSearch.getState().show(next);
    // Back up to where the results start, if the page has scrolled past it.
    const node = start.current;
    if (!node || !scroller) return;
    const top =
      node.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    // The top bar and the stuck chips (what covers the top of the page), plus a breath.
    const above = covered(60);
    if (scroller.scrollTop > top - above) scroller.scrollTo({ top: top - above });
  };

  const counts: Partial<Record<Category, number | null>> = {
    tracks: tracks.total,
    users: users.total,
    playlists: playlists.total,
    albums: albums.total,
  };

  return (
    <>
      {best ? (
        <ArtistHeader user={best} />
      ) : (
        <StageHeader
          title={query}
          lead={foundLine(t, tracks, users, playlists)}
          actions={
            <button
              type="button"
              disabled={tracks.items.length === 0}
              onClick={() => playInOrder(tracks.items, source)}
              className={primaryButton}
            >
              <Play className="size-5 fill-current stroke-none" aria-hidden="true" />
              {t.search.playTracks}
            </button>
          }
        />
      )}
      <StageActions>
        {/* On a phone the kinds are one row that scrolls sideways with the stuck row. */}
        <nav
          aria-label={t.search.show}
          className="flex flex-wrap gap-2 phone:flex-nowrap phone:whitespace-nowrap"
        >
          {CATEGORIES.map((id) => {
            const count = counts[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => show(id)}
                aria-current={category === id ? "page" : undefined}
                className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] backdrop-blur-[6px] transition-colors duration-150 hover:text-fg aria-[current=page]:bg-pill aria-[current=page]:text-ink aria-[current=page]:shadow-none"
              >
                {t.search.categories[id]}
                {count != null && (
                  <span className="font-bold text-[12.5px] tabular-nums opacity-55">
                    {formatCount(count)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </StageActions>
      <div ref={start} className="mt-5" />
      {category === "all" ? (
        <Everything
          me={me}
          query={query}
          best={best}
          tracks={tracks}
          users={users}
          albums={albums}
          playlists={playlists}
          onShow={show}
        />
      ) : category === "tracks" ? (
        <AllTracks query={query} />
      ) : category === "users" ? (
        <AllPeople users={users} />
      ) : (
        <AllCollections
          me={me}
          list={category === "albums" ? albums : playlists}
          albums={category === "albums"}
        />
      )}
    </>
  );
}

/** «2 265 треков, 44 человека и 1 206 плейлистов» — SoundCloud's own estimates. */
function foundLine(
  t: Words,
  tracks: SearchList<Track>,
  users: SearchList<User>,
  playlists: SearchList<Playlist>,
): string {
  if (tracks.pending || users.pending || playlists.pending) return t.search.searching;
  return t.search.found(tracks.total, users.total, playlists.total);
}

/** The artist the query names, as the page's hero: their name, face and radio. */
function ArtistHeader({ user }: { user: User }) {
  const t = useT();
  const radio = useArtistRadio();
  const top = usePlayTop();
  const open = useOpener();
  const lead = [
    followersLine(t, user),
    user.trackCount != null ? t.common.tracks(user.trackCount) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const busy = (spinning: boolean, icon: ReactNode) =>
    spinning ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : icon;

  return (
    <StageHeader
      title={user.username}
      open={{ label: t.search.open(user.username), run: () => open.artist(user) }}
      lead={
        <>
          <span className="inline-flex items-center gap-1.5 align-[-3px]">
            {t.search.artist}
            {user.verified && (
              <BadgeCheck className="size-[18px] text-glow-1" aria-label={t.search.verified} />
            )}
          </span>
          {lead ? ` · ${lead}` : ""}
        </>
      }
      aside={
        <Artwork
          url={user.avatarUrl}
          size={500}
          eager
          className="aspect-square w-[clamp(180px,20cqi,240px)] rounded-full shadow-[0_30px_60px_-24px_var(--color-shadow)]"
        />
      }
      actions={
        <>
          <button
            type="button"
            onClick={() => radio.play(user)}
            aria-busy={radio.busyId === user.id}
            className={primaryButton}
          >
            {busy(radio.busyId === user.id, <Radio className="size-5" aria-hidden="true" />)}
            {t.search.artistRadio}
          </button>
          <button
            type="button"
            onClick={() => top.play(user)}
            aria-busy={top.busyId === user.id}
            aria-label={t.search.playTop}
            title={t.search.playTop}
            className={roundButton}
          >
            {busy(
              top.busyId === user.id,
              <Play className="size-5 fill-current stroke-none" aria-hidden="true" />,
            )}
          </button>
        </>
      }
    />
  );
}

/** «Всё»: the best tracks as rows, then one shelf of albums, playlists and people. */
function Everything({
  me,
  query,
  best,
  tracks,
  users,
  albums,
  playlists,
  onShow,
}: {
  me: Me;
  query: string;
  best: User | null;
  tracks: SearchList<Track>;
  users: SearchList<User>;
  albums: SearchList<Playlist>;
  playlists: SearchList<Playlist>;
  onShow: (category: Category) => void;
}) {
  const t = useT();
  const { play: playPlaylist, busyId } = usePlayPlaylist();
  const open = useOpener();
  const source = { kind: "search", title: query } as const;
  const shown = tracks.items.slice(0, BEST_TRACKS);
  // The found artist's own albums come first.
  const albumList = useMemo(
    () =>
      best
        ? [
            ...albums.items.filter((a) => a.user?.id === best.id),
            ...albums.items.filter((a) => a.user?.id !== best.id),
          ]
        : albums.items,
    [albums.items, best],
  );
  const setList = useMemo(() => playlists.items.filter((p) => !p.isAlbum), [playlists.items]);
  const count = (list: SearchList<unknown>) =>
    list.total != null ? formatCount(list.total) : null;
  const lists = [tracks, users, albums, playlists];

  if (lists.every((list) => !list.pending && list.items.length === 0)) {
    const failed = lists.find((list) => list.error)?.error;
    return failed ? (
      <Held error={failed} frames={<RowsSkeleton count={BEST_TRACKS} columns={2} />} />
    ) : (
      <StageNote text={t.search.nothing(query)} />
    );
  }

  const playlistTile = (playlist: Playlist) => (
    <PlaylistTile
      key={playlist.id}
      playlist={playlist}
      line={tileLine(playlist, me)}
      busy={busyId === playlist.id}
      onOpen={() => open.playlist(playlist)}
      onPlay={() => playPlaylist(playlist)}
    />
  );

  return (
    <>
      {(tracks.pending || shown.length > 0 || tracks.error) && (
        <Shelf
          id="found-tracks"
          title={t.search.categories.tracks}
          count={count(tracks)}
          onOpen={() => onShow("tracks")}
        >
          {tracks.pending ? (
            <RowsSkeleton count={BEST_TRACKS} columns={2} />
          ) : shown.length === 0 ? (
            <Held error={tracks.error} frames={<RowsSkeleton count={BEST_TRACKS} columns={2} />} />
          ) : (
            <TrackRowColumns
              tracks={shown}
              label={t.search.bestTracks}
              source={source}
              onPlay={(track) => playInOrder(tracks.items, source, track)}
            />
          )}
        </Shelf>
      )}
      <ShelfOf
        id="found-albums"
        title={t.search.categories.albums}
        list={albums}
        items={albumList}
        onOpen={() => onShow("albums")}
        render={playlistTile}
      />
      <ShelfOf
        id="found-playlists"
        title={t.search.categories.playlists}
        list={playlists}
        items={setList}
        onOpen={() => onShow("playlists")}
        render={playlistTile}
      />
      <ShelfOf
        id="found-people"
        title={t.search.categories.users}
        list={users}
        items={users.items}
        min={150}
        onOpen={() => onShow("users")}
        render={(user) => (
          <PersonTile
            key={user.id}
            user={user}
            line={followersLine(t, user)}
            onOpen={() => open.artist(user)}
          />
        )}
      />
    </>
  );
}

/** One shelf of found tiles; left out when that kind found nothing. */
function ShelfOf<T>({
  id,
  title,
  list,
  items,
  min,
  onOpen,
  render,
}: {
  id: string;
  title: string;
  list: SearchList<unknown>;
  items: readonly T[];
  min?: number;
  onOpen: () => void;
  render: (item: T) => ReactNode;
}) {
  if (!list.pending && items.length === 0 && !list.error) return null;
  return (
    <Shelf
      id={id}
      title={title}
      count={list.total != null ? formatCount(list.total) : null}
      onOpen={onOpen}
    >
      {list.pending ? (
        <TileSkeleton count={6} round={min !== undefined} />
      ) : items.length === 0 ? (
        <Held error={list.error} frames={<TileSkeleton count={6} round={min !== undefined} />} />
      ) : (
        <TileRow
          items={items}
          label={title}
          {...(min !== undefined ? { min } : {})}
          render={render}
        />
      )}
    </Shelf>
  );
}

/** The end of a paged list: quiet tiles while the next part comes, or why it did not. */
function ListEnd({ list, skeleton }: { list: SearchList<unknown>; skeleton: ReactNode }) {
  const end = useRef<HTMLDivElement>(null);
  useLoadMore(end, list);
  return (
    <>
      {list.loadingMore && <div className="mt-5">{skeleton}</div>}
      {list.error && list.items.length > 0 && <Held error={list.error} rest />}
      <div ref={end} aria-hidden="true" />
    </>
  );
}

/** «Треки»: every track found, filters at the left, paged in as you scroll. */
function AllTracks({ query }: { query: string }) {
  const t = useT();
  const filters = useSearch((s) => s.filters);
  const tracks = useTrackResults(query, filters);
  const filtering = hasFilters(filters);
  const source = { kind: "search", title: query } as const;
  const total = tracks.total;
  // A phone has no room for the column beside the list: the filters fold above it.
  const phone = usePhone();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const chosen = Object.keys(cleanFilters(filters)).length;

  return (
    <div className="grid grid-cols-[240px_minmax(0,1fr)] items-start gap-8 phone:grid-cols-1 phone:gap-4">
      <button
        type="button"
        onClick={() => setFiltersOpen((open) => !open)}
        aria-expanded={filtersOpen}
        className="hidden h-9 items-center gap-2 justify-self-start rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors aria-expanded:bg-[var(--color-smoke-hover)] phone:flex"
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        {t.search.filters.toggle}
        {chosen > 0 && (
          <span className="font-bold text-[12.5px] tabular-nums opacity-55">{chosen}</span>
        )}
        <ChevronDown
          className={`size-[15px] opacity-70 transition-transform duration-150 ${filtersOpen ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      <FilterColumn
        query={query}
        filters={filters}
        onChange={(next) => useSearch.getState().filter(next)}
        className={filtersOpen ? "" : "phone:hidden"}
      />
      <div className="@container min-w-0">
        <SectionTitle
          id="all-tracks"
          title={t.search.categories.tracks}
          count={
            total != null ? (filtering ? t.search.foundCount(total) : formatCount(total)) : null
          }
        />
        {tracks.pending ? (
          <RowsSkeleton count={10} />
        ) : tracks.items.length === 0 ? (
          tracks.error ? (
            <Held error={tracks.error} frames={<RowsSkeleton count={10} />} />
          ) : (
            <StageNote
              text={
                filtering
                  ? phone
                    ? t.search.noneFilteredAbove
                    : t.search.noneFiltered
                  : t.search.noTracks(query)
              }
            />
          )
        ) : (
          <>
            <TrackListHead />
            <TrackRowList
              tracks={tracks.items}
              label={t.search.categories.tracks}
              source={source}
              onPlay={(track) => playInOrder(tracks.items, source, track)}
            />
            <ListEnd list={tracks} skeleton={<RowsSkeleton count={4} />} />
          </>
        )}
      </div>
    </div>
  );
}

/** «Люди»: everyone found, as faces. */
function AllPeople({ users }: { users: SearchList<User> }) {
  const t = useT();
  const open = useOpener();
  if (users.pending) return <TileSkeleton round />;
  if (users.items.length === 0) {
    return users.error ? (
      <Held error={users.error} frames={<TileSkeleton round />} />
    ) : (
      <StageNote text={t.search.noPeople} />
    );
  }
  return (
    <>
      <TileGrid label={t.search.categories.users}>
        {users.items.map((user) => (
          <PersonTile
            key={user.id}
            user={user}
            line={followersLine(t, user)}
            onOpen={() => open.artist(user)}
          />
        ))}
      </TileGrid>
      <ListEnd list={users} skeleton={<TileSkeleton count={6} round />} />
    </>
  );
}

/** «Плейлисты» and «Альбомы»: everything found, as tiles to open or play. */
function AllCollections({
  me,
  list,
  albums,
}: {
  me: Me;
  list: SearchList<Playlist>;
  albums: boolean;
}) {
  const t = useT();
  const { play, busyId } = usePlayPlaylist();
  const open = useOpener();
  if (list.pending) return <TileSkeleton />;
  if (list.items.length === 0) {
    return list.error ? (
      <Held error={list.error} frames={<TileSkeleton />} />
    ) : (
      <StageNote text={albums ? t.search.noAlbums : t.search.noPlaylists} />
    );
  }
  return (
    <>
      <TileGrid label={albums ? t.search.categories.albums : t.search.categories.playlists}>
        {list.items.map((playlist) => (
          <PlaylistTile
            key={playlist.id}
            playlist={playlist}
            line={tileLine(playlist, me)}
            busy={busyId === playlist.id}
            onOpen={() => open.playlist(playlist)}
            onPlay={() => play(playlist)}
          />
        ))}
      </TileGrid>
      <ListEnd list={list} skeleton={<TileSkeleton count={6} />} />
    </>
  );
}
