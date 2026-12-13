import { HeartOff } from "lucide-react";
import { useCallback, useMemo, useRef } from "react";
import type { Me, Track, TrackOrPlaylist } from "@/api/types";
import { CoverWall, WallSkeleton } from "@/features/library/CoverWall";
import { useOpenView } from "@/features/library/nav";
import { playInOrder, playShuffled, shuffleLikes, trackText } from "@/features/library/play";
import { useAllReposts, useLikesWithOwn, useRecentPlays } from "@/features/library/queries";
import { SortButton } from "@/features/library/SortButton";
import { foundLine, NoMatch, StageNote } from "@/features/library/Stage";
import { byDate, TRACK_SORTS, useSort, useSortedTracks } from "@/features/library/sort";
import { useListFilter } from "@/features/library/useListFilter";
import { SectionTitle, SectionTop } from "@/features/library/views/actions";
import { useStaleLikes } from "@/features/library/views/CleanupView";
import { PlaylistGrid } from "@/features/library/views/CollectionViews";
import { Held } from "@/features/problems/Held";
import { useT } from "@/i18n";
import { formatCount } from "@/ui/format";

/** «Лайки»: every like as a wall of covers. «Перемешать все» really means all of them. */
export function LikesWallView({ me }: { me: Me }) {
  const t = useT();
  const words = t.library;
  const likes = useLikesWithOwn();
  const tracks = useMemo(() => likes.items.map((like) => like.track), [likes.items]);
  const { stale } = useStaleLikes(me.user.id);
  const open = useOpenView();
  const start = useRef<HTMLDivElement>(null);
  const order = useSort("likes", TRACK_SORTS);
  const sorted = useSortedTracks(tracks, order.sort);
  const { query, onQuery, shown, filtering } = useListFilter(sorted, trackText, start);

  const total = tracks.length;
  const count = likes.complete ? total : me.user.likesCount;
  // When each was liked: the handle at the window's edge says which month you are in.
  const likedAt = useMemo(
    () => new Map(likes.items.map((like) => [like.track.id, like.likedAt])),
    [likes.items],
  );
  const dateOf = useCallback((track: Track) => likedAt.get(track.id) ?? null, [likedAt]);
  return (
    <>
      <SectionTop
        me={me}
        loading={!likes.complete && count ? { done: total, total: count } : null}
        shuffle={{
          label: filtering ? words.shuffle.found : words.shuffle.all(count),
          run: () => shuffleLikes(tracks, query, likes.complete),
          disabled: shown.length === 0,
        }}
        download={{
          tracks: shown,
          what: words.playlist.from(words.sections.likes),
          ready: likes.complete,
        }}
        query={query}
        onQuery={onQuery}
        placeholder={words.likes.find}
        found={foundLine(filtering, shown.length, total)}
        sort={<SortButton {...order} />}
      />
      <div ref={start} />
      {stale.length > 0 && !filtering && (
        <button
          type="button"
          onClick={() => open({ kind: "cleanup", from: "likes" })}
          className="mb-6 flex items-center gap-2 rounded-full bg-tint/[0.06] px-4 py-2 font-bold text-[13.5px] text-fg-muted transition-colors hover:bg-tint/10 hover:text-fg"
        >
          <HeartOff className="size-4" aria-hidden="true" />
          {words.likes.cleanup(stale.length)}
        </button>
      )}
      <section aria-labelledby="likes-wall">
        <SectionTitle
          id="likes-wall"
          title={words.sections.likes}
          count={
            filtering
              ? words.wall.found(shown.length)
              : likes.complete
                ? formatCount(total)
                : count
                  ? words.wall.loaded(total, count)
                  : null
          }
        />
        {likes.error && total === 0 ? (
          <Held error={likes.error} frames={<WallSkeleton />} />
        ) : likes.pending ? (
          <WallSkeleton />
        ) : total === 0 ? (
          <StageNote text={words.likes.empty} />
        ) : shown.length === 0 ? (
          <NoMatch query={query} />
        ) : (
          <CoverWall
            tracks={shown}
            label={words.sections.likes}
            source={{ kind: "likes" }}
            onPlay={(track) => playInOrder(shown, { kind: "likes" }, track)}
            dateOf={byDate(order.sort) ? dateOf : undefined}
          />
        )}
        {likes.error && total > 0 ? <Held error={likes.error} rest /> : null}
      </section>
    </>
  );
}

/** «История»: what you played on SoundCloud lately, newest first, as covers. */
export function HistoryView({ me }: { me: Me }) {
  const t = useT();
  const words = t.library;
  const plays = useRecentPlays();
  const tracks = useMemo(() => plays.items.map((play) => play.track), [plays.items]);
  const start = useRef<HTMLDivElement>(null);
  const order = useSort("history", TRACK_SORTS);
  const sorted = useSortedTracks(tracks, order.sort);
  const { query, onQuery, shown, filtering } = useListFilter(sorted, trackText, start);
  const source = { kind: "history" } as const;

  return (
    <>
      <SectionTop
        me={me}
        shuffle={{
          label: filtering ? words.shuffle.found : words.history.shuffle,
          run: () => playShuffled(shown, source),
          disabled: shown.length === 0,
        }}
        download={{
          tracks: shown,
          what: words.playlist.from(words.history.title),
          ready: !plays.pending,
        }}
        query={query}
        onQuery={onQuery}
        placeholder={words.history.find}
        found={foundLine(filtering, shown.length, tracks.length)}
        sort={<SortButton {...order} />}
      />
      <div ref={start} />
      <section aria-labelledby="history-wall">
        <SectionTitle id="history-wall" title={words.history.title} />
        {plays.error && tracks.length === 0 ? (
          <Held error={plays.error} frames={<WallSkeleton />} />
        ) : plays.pending ? (
          <WallSkeleton />
        ) : tracks.length === 0 ? (
          <StageNote text={words.history.empty} />
        ) : shown.length === 0 ? (
          <NoMatch query={query} />
        ) : (
          <CoverWall
            tracks={shown}
            label={words.sections.history}
            source={source}
            onPlay={(track) => playInOrder(shown, source, track)}
          />
        )}
      </section>
    </>
  );
}

/** «Репосты»: the tracks you shared as covers to play, then the playlists to open. */
export function RepostsView({ me }: { me: Me }) {
  const t = useT();
  const words = t.library;
  const reposts = useAllReposts();
  const start = useRef<HTMLDivElement>(null);
  const { query, onQuery, shown, filtering } = useListFilter(
    reposts.items,
    playlistTextOrTrack,
    start,
  );
  const source = { kind: "reposts" } as const;
  const order = useSort("reposts", TRACK_SORTS);
  const tracks = useSortedTracks(
    useMemo(
      () =>
        shown.filter((item): item is TrackOrPlaylist & { kind: "track" } => item.kind === "track"),
      [shown],
    ),
    order.sort,
  );
  const playlists = useMemo(
    () =>
      shown.filter(
        (item): item is TrackOrPlaylist & { kind: "playlist" } => item.kind === "playlist",
      ),
    [shown],
  );
  const total = reposts.items.length;

  return (
    <>
      <SectionTop
        me={me}
        shuffle={{
          label: filtering ? words.shuffle.found : words.reposts.shuffle,
          run: () => playShuffled(tracks, source),
          disabled: tracks.length === 0,
        }}
        download={{
          tracks,
          what: words.playlist.from(words.sections.reposts),
          ready: !reposts.pending,
        }}
        query={query}
        onQuery={onQuery}
        placeholder={words.reposts.find}
        found={foundLine(filtering, shown.length, total)}
        sort={<SortButton {...order} />}
      />
      <div ref={start} />
      {reposts.error && total === 0 ? (
        <Held error={reposts.error} frames={<WallSkeleton />} />
      ) : reposts.pending ? (
        <WallSkeleton />
      ) : total === 0 ? (
        <StageNote text={words.reposts.empty} />
      ) : shown.length === 0 ? (
        <NoMatch query={query} />
      ) : (
        <>
          {tracks.length > 0 && (
            <section aria-labelledby="reposted-tracks" className="mb-10">
              <SectionTitle
                id="reposted-tracks"
                title={words.reposts.tracks}
                count={formatCount(tracks.length)}
              />
              <CoverWall
                tracks={tracks}
                label={words.reposts.tracksLabel}
                source={source}
                onPlay={(track) => playInOrder(tracks, source, track)}
              />
            </section>
          )}
          {playlists.length > 0 && (
            <section aria-labelledby="reposted-playlists">
              <SectionTitle
                id="reposted-playlists"
                title={words.playlistsAndAlbums}
                count={formatCount(playlists.length)}
              />
              <PlaylistGrid
                items={playlists}
                me={me}
                from="reposts"
                label={words.reposts.playlistsLabel}
              />
            </section>
          )}
        </>
      )}
    </>
  );
}

function playlistTextOrTrack(item: { title: string; user: { username: string } | null }): string {
  return `${item.title} ${item.user?.username ?? ""}`;
}
