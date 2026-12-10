import { useQuery } from "@tanstack/react-query";
import { Check, Play, Radio, UserPlus } from "lucide-react";
import { type ReactNode, useDeferredValue, useMemo, useRef, useState } from "react";
import {
  artistAlbums,
  artistPlaylists,
  artistReposts,
  artistSpotlight,
  artistTracks,
  artist as fetchArtist,
  relatedArtists,
} from "@/api/people";
import type { Me, Playlist, Repost, Track, User } from "@/api/types";
import { useScrollRoot } from "@/app/scrollRoot";
import { CoverWall, WallSkeleton } from "@/features/library/CoverWall";
import { makeFilter } from "@/features/library/filter";
import { useOpener } from "@/features/library/nav";
import { playInOrder, trackText } from "@/features/library/play";
import { useTopTracks } from "@/features/library/queries";
import { CoverRow, RowSkeleton, TileRow } from "@/features/library/Rows";
import {
  covered,
  FilterField,
  NoMatch,
  primaryButton,
  roundButton,
  StageActions,
  StageHeader,
  StageNote,
} from "@/features/library/Stage";
import { PersonTile, PlaylistTile, TileGrid, TileSkeleton } from "@/features/library/Tiles";
import { useWholeList } from "@/features/library/useWholeList";
import { SectionTitle } from "@/features/library/views/actions";
import { tileLine, usePlayPlaylist } from "@/features/library/views/CollectionViews";
import { useArtistRadio } from "@/features/library/views/PeopleViews";
import { copyOrShareLink, LinkIcon, linkWord } from "@/features/links/copyLink";
import { OpenOnSoundCloud } from "@/features/links/OpenOnSoundCloud";
import type { QueueSource } from "@/features/player/store";
import { usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { Part } from "@/features/problems/Part";
import { useFollow } from "@/features/social/follows";
import { tr, useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatCount } from "@/ui/format";

type Tab = "popular" | "tracks" | "albums" | "playlists" | "reposts";

/** The tabs in their order; their names are in the dictionary (`artist.tabs`). */
const TABS: readonly Tab[] = ["popular", "tracks", "albums", "playlists", "reposts"];

const same = <T,>(item: T): T => item;
const repostedItem = (repost: Repost) => repost.item;
const playlistText = (playlist: Playlist) => `${playlist.title} ${playlist.user?.username ?? ""}`;

export function followersLine(user: User): string {
  const n = user.followersCount;
  return n == null ? "" : tr().common.followers(n);
}

/** Filters `items` by the page's query; `text` should be stable. */
function useFiltered<T>(items: readonly T[], text: (item: T) => string, query: string) {
  const filter = useMemo(() => makeFilter(items, text), [items, text]);
  return useMemo(() => filter(query), [filter, query]);
}

/** A tab's tracks as a wall of covers, in the profile's way of saying what is missing. */
function TrackWall({
  list,
  query,
  label,
  source,
  empty,
}: {
  list: { items: readonly Track[]; pending: boolean; error: unknown };
  query: string;
  label: string;
  source: QueueSource;
  empty: string;
}) {
  const shown = useFiltered(list.items, trackText, query);
  if (list.error && list.items.length === 0)
    return <Held error={list.error} frames={<WallSkeleton count={12} />} />;
  if (list.pending) return <WallSkeleton count={12} />;
  if (list.items.length === 0) return <StageNote text={empty} />;
  if (shown.length === 0) return <NoMatch query={query} />;
  return (
    <CoverWall
      tracks={shown}
      label={label}
      source={source}
      onPlay={(track) => playInOrder(shown, source, track)}
    />
  );
}

/** A tab's playlists or albums as tiles: a tile opens, its round plays. */
function PlaylistTiles({
  me,
  list,
  query,
  label,
  empty,
}: {
  me: Me;
  list: { items: readonly Playlist[]; pending: boolean; error: unknown };
  query: string;
  label: string;
  empty: string;
}) {
  const open = useOpener();
  const play = usePlayPlaylist();
  const shown = useFiltered(list.items, playlistText, query);
  if (list.error && list.items.length === 0)
    return <Held error={list.error} frames={<TileSkeleton />} />;
  if (list.pending) return <TileSkeleton />;
  if (list.items.length === 0) return <StageNote text={empty} />;
  if (shown.length === 0) return <NoMatch query={query} />;
  return (
    <TileGrid label={label}>
      {shown.map((playlist) => (
        <PlaylistTile
          key={playlist.id}
          playlist={playlist}
          line={tileLine(playlist, me)}
          onOpen={() => open.playlist(playlist)}
          onPlay={() => play.play(playlist)}
          busy={play.busyId === playlist.id}
        />
      ))}
    </TileGrid>
  );
}

function PopularTab({ user, query }: { user: User; query: string }) {
  const t = useT();
  const top = useTopTracks(user.id);
  const list = {
    items: top.data?.items ?? [],
    pending: top.isPending,
    error: top.isError ? top.error : null,
  };
  return (
    <TrackWall
      list={list}
      query={query}
      label={t.artist.wall.popular(user.username)}
      source={{ kind: "artist", title: user.username }}
      empty={t.artist.empty.popular}
    />
  );
}

function TracksTab({ user, query }: { user: User; query: string }) {
  const t = useT();
  const fetchPage = useMemo(() => artistTracks.bind(null, user.id), [user.id]);
  const list = useWholeList(["artist", user.id, "tracks"], fetchPage, same<Track>);
  return (
    <TrackWall
      list={list}
      query={query}
      label={t.artist.wall.tracks(user.username)}
      source={{ kind: "artist", title: user.username }}
      empty={t.artist.empty.tracks}
    />
  );
}

function AlbumsTab({ me, user, query }: { me: Me; user: User; query: string }) {
  const t = useT();
  const fetchPage = useMemo(() => artistAlbums.bind(null, user.id), [user.id]);
  const list = useWholeList(["artist", user.id, "albums"], fetchPage, same<Playlist>);
  return (
    <PlaylistTiles
      me={me}
      list={list}
      query={query}
      label={t.artist.wall.albums(user.username)}
      empty={t.artist.empty.albums}
    />
  );
}

function PlaylistsTab({ me, user, query }: { me: Me; user: User; query: string }) {
  const t = useT();
  const fetchPage = useMemo(() => artistPlaylists.bind(null, user.id), [user.id]);
  const list = useWholeList(["artist", user.id, "playlists"], fetchPage, same<Playlist>);
  return (
    <PlaylistTiles
      me={me}
      list={list}
      query={query}
      label={t.artist.wall.playlists(user.username)}
      empty={t.artist.empty.playlists}
    />
  );
}

function RepostsTab({ me, user, query }: { me: Me; user: User; query: string }) {
  const t = useT();
  const fetchPage = useMemo(() => artistReposts.bind(null, user.id), [user.id]);
  const list = useWholeList(["artist", user.id, "reposts"], fetchPage, repostedItem);
  const tracks = useMemo(
    () => list.items.flatMap((item) => (item.kind === "track" ? [item as Track] : [])),
    [list.items],
  );
  const playlists = useMemo(
    () => list.items.flatMap((item) => (item.kind === "playlist" ? [item as Playlist] : [])),
    [list.items],
  );
  const state = { pending: list.pending, error: list.error };
  return (
    <>
      {playlists.length > 0 && (
        <div className="mb-8">
          <PlaylistTiles
            me={me}
            list={{ ...state, items: playlists }}
            query={query}
            label={t.artist.repostedPlaylists(user.username)}
            empty=""
          />
        </div>
      )}
      <TrackWall
        list={{ ...state, items: tracks }}
        query={query}
        label={t.artist.wall.reposts(user.username)}
        source={{ kind: "artist", title: t.artist.repostsOf(user.username) }}
        empty={t.artist.empty.reposts}
      />
    </>
  );
}

/** «Закреплено»: what the artist pinned to the top of their profile. */
function Spotlight({ me, user }: { me: Me; user: User }) {
  const t = useT();
  const pinned = useQuery({
    queryKey: ["artist", user.id, "spotlight"],
    queryFn: () => artistSpotlight(user.id),
  });
  const open = useOpener();
  const play = usePlayPlaylist();
  const items = pinned.data ?? [];
  const tracks = items.flatMap((item) => (item.kind === "track" ? [item as Track] : []));
  const playlists = items.flatMap((item) => (item.kind === "playlist" ? [item as Playlist] : []));
  if (items.length === 0) return null;
  const source: QueueSource = { kind: "artist", title: user.username };
  return (
    <section aria-labelledby="artist-pinned" className="mb-10">
      <SectionTitle id="artist-pinned" title={t.artist.pinned} />
      {tracks.length > 0 && (
        <CoverRow
          tracks={tracks}
          label={t.artist.pinnedOf(user.username)}
          source={source}
          onPlay={(track) => playInOrder(tracks, source, track)}
        />
      )}
      {playlists.length > 0 && (
        <div className={tracks.length > 0 ? "mt-6" : ""}>
          <TileRow
            items={playlists}
            label={t.artist.pinnedPlaylists(user.username)}
            render={(playlist) => (
              <PlaylistTile
                key={playlist.id}
                playlist={playlist}
                line={tileLine(playlist, me)}
                onOpen={() => open.playlist(playlist)}
                onPlay={() => play.play(playlist)}
                busy={play.busyId === playlist.id}
              />
            )}
          />
        </div>
      )}
    </section>
  );
}

/** «Похожие артисты»: who the artist's listeners also like. */
function Related({ user }: { user: User }) {
  const t = useT();
  const related = useQuery({
    queryKey: ["artist", user.id, "related"],
    queryFn: () => relatedArtists(user.id),
  });
  const open = useOpener();
  if (related.isError) return <Held error={related.error} frames={<RowSkeleton />} />;
  if (related.isPending) return <RowSkeleton />;
  const people = related.data;
  if (people.length === 0) return null;
  return (
    <TileRow
      items={people}
      label={t.artist.relatedTo(user.username)}
      min={150}
      render={(other) => (
        <PersonTile
          key={other.id}
          user={other}
          line={followersLine(other)}
          onOpen={() => open.artist(other)}
        />
      )}
    />
  );
}

function Pane({ children }: { children: ReactNode }) {
  return <div className="min-h-[240px]">{children}</div>;
}

/**
 * An artist's own page: their radio and a follow, what they pinned, then
 * their popular tracks, uploads, albums, playlists and reposts as tabs, and
 * the artists their listeners also like.
 */
export function ArtistView({
  user: known,
  me,
  back,
}: {
  user: User;
  me: Me;
  /** The way back to where it was opened from. */
  back: { label: string; onClick: () => void };
}) {
  const t = useT();
  const fresh = useQuery({
    queryKey: ["artist", known.id],
    queryFn: () => fetchArtist(known.id),
    placeholderData: known,
    staleTime: 60_000,
  });
  const user = fresh.data ?? known;
  const isMe = user.id === me.user.id;
  const radio = useArtistRadio();
  const follow = useFollow(user);
  const top = useTopTracks(user.id);
  const [tab, setTab] = useState<Tab>("popular");
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const scroller = useScrollRoot();
  const start = useRef<HTMLDivElement>(null);
  const say = usePlayer((s) => s.say);

  // Typing deep in a long wall brings the page back to where the wall starts.
  const onQuery = (value: string) => {
    setQuery(value);
    const node = start.current;
    if (!node || !scroller) return;
    const at =
      node.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    const above = covered();
    if (scroller.scrollTop > at - above) scroller.scrollTo({ top: at - above });
  };
  const choose = (next: Tab) => {
    setTab(next);
    setQuery("");
  };

  const lead = [
    followersLine(user),
    user.trackCount != null ? t.common.tracks(user.trackCount) : null,
    user.city,
  ]
    .filter(Boolean)
    .join(" · ");
  const popular = top.data?.items ?? [];

  const copyLink = () => {
    if (!user.permalinkUrl) return;
    copyOrShareLink(user.permalinkUrl, {
      copied: () => say(t.artist.linkCopied),
      failed: () => say(t.artist.linkFailed),
    });
  };

  return (
    <>
      <StageHeader
        title={user.username}
        lead={lead || t.artist.onSoundCloud}
        back={back}
        aside={
          <Artwork
            url={user.avatarUrl}
            size={500}
            eager
            className="aspect-square w-[clamp(180px,20cqi,240px)] rounded-full shadow-[0_30px_60px_-24px_var(--color-shadow)]"
          />
        }
      />
      <StageActions>
        <button
          type="button"
          onClick={() => radio.play(user)}
          aria-busy={radio.busyId === user.id}
          className={primaryButton}
        >
          <Radio className="size-5" aria-hidden="true" />
          {t.artist.radio}
        </button>
        <button
          type="button"
          disabled={popular.length === 0}
          onClick={() => playInOrder(popular, { kind: "artist", title: user.username })}
          aria-label={t.artist.playPopular}
          title={t.artist.playPopular}
          className={roundButton}
        >
          <Play className="size-5 fill-current stroke-none" aria-hidden="true" />
        </button>
        {!isMe && (
          <button
            type="button"
            onClick={follow.toggle}
            disabled={follow.busy}
            aria-pressed={follow.following}
            className={`flex h-[var(--round)] shrink-0 items-center gap-2 rounded-full px-5 font-extrabold text-[15px] shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 ${follow.following ? "bg-[var(--color-smoke)] text-tint/90 hover:bg-[var(--color-smoke-hover)]" : "bg-[var(--color-smoke)] text-fg hover:bg-[var(--color-smoke-hover)]"}`}
          >
            {follow.following ? (
              <Check className="size-[18px] text-glow-1" aria-hidden="true" />
            ) : (
              <UserPlus className="size-[18px]" aria-hidden="true" />
            )}
            {follow.following ? t.artist.following : t.artist.follow}
          </button>
        )}
        <button
          type="button"
          onClick={copyLink}
          disabled={!user.permalinkUrl}
          aria-label={linkWord(t.artist.copyLink)}
          title={linkWord(t.artist.copyLink)}
          className={roundButton}
        >
          <LinkIcon className="size-5" aria-hidden="true" />
        </button>
        <OpenOnSoundCloud url={user.permalinkUrl} className={roundButton} />
        <FilterField
          value={query}
          onChange={onQuery}
          placeholder={t.artist.find[tab]}
          found={null}
        />
      </StageActions>

      <Part name={{ name: t.artist.pinnedName, form: "n" }} frames={null}>
        <Spotlight me={me} user={user} />
      </Part>

      {/* On a phone the tabs are one row that scrolls sideways, like the library's chips. */}
      <nav
        aria-label={t.artist.sections}
        className="mb-6 flex flex-wrap gap-2 phone:-mx-4 phone:flex-nowrap phone:overflow-x-auto phone:whitespace-nowrap phone:px-4 phone:py-1 phone:scrollbar-none"
      >
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => choose(id)}
            aria-current={tab === id ? "page" : undefined}
            className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 hover:text-fg aria-[current=page]:bg-pill aria-[current=page]:text-ink aria-[current=page]:shadow-none"
          >
            {t.artist.tabs[id]}
            {id === "tracks" && user.trackCount != null && (
              <span className="font-bold text-[12.5px] tabular-nums opacity-55">
                {formatCount(user.trackCount)}
              </span>
            )}
          </button>
        ))}
      </nav>
      <div ref={start} />
      <Part key={tab} name={{ name: t.artist.section, form: "m" }} frames={<WallSkeleton />}>
        <Pane>
          {tab === "popular" ? (
            <PopularTab user={user} query={deferred} />
          ) : tab === "tracks" ? (
            <TracksTab user={user} query={deferred} />
          ) : tab === "albums" ? (
            <AlbumsTab me={me} user={user} query={deferred} />
          ) : tab === "playlists" ? (
            <PlaylistsTab me={me} user={user} query={deferred} />
          ) : (
            <RepostsTab me={me} user={user} query={deferred} />
          )}
        </Pane>
      </Part>

      <section aria-labelledby="artist-related" className="mt-12">
        <SectionTitle id="artist-related" title={t.artist.related} />
        <Part name={{ name: t.artist.related, form: "pl" }} frames={<RowSkeleton />}>
          <Related user={user} />
        </Part>
      </section>
    </>
  );
}
