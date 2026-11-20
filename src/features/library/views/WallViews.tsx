import { HeartOff } from "lucide-react";
import { useCallback, useMemo, useRef } from "react";
import type { Me, Track, TrackOrPlaylist } from "@/api/types";
import { CoverWall, WallSkeleton } from "@/features/library/CoverWall";
import { useOpenView } from "@/features/library/nav";
import { playInOrder, playShuffled, shuffleLikes, trackText } from "@/features/library/play";
import { useAllLikes, useAllReposts, useRecentPlays } from "@/features/library/queries";
import { foundLine, NoMatch, StageNote } from "@/features/library/Stage";
import { useListFilter } from "@/features/library/useListFilter";
import { SectionTitle, SectionTop } from "@/features/library/views/actions";
import { useStaleLikes } from "@/features/library/views/CleanupView";
import { PlaylistGrid } from "@/features/library/views/CollectionViews";
import { Held } from "@/features/problems/Held";
import { formatCount, plural } from "@/ui/format";

/** «Лайки»: every like as a wall of covers. «Перемешать все» really means all of them. */
export function LikesWallView({ me }: { me: Me }) {
  const likes = useAllLikes();
  const tracks = useMemo(() => likes.items.map((like) => like.track), [likes.items]);
  const stale = useStaleLikes();
  const open = useOpenView();
  const start = useRef<HTMLDivElement>(null);
  const { query, onQuery, shown, filtering } = useListFilter(tracks, trackText, start);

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
          label: filtering
            ? "Перемешать найденное"
            : count
              ? `Перемешать все ${formatCount(count)}`
              : "Перемешать все",
          run: () => shuffleLikes(tracks, query, likes.complete),
          disabled: shown.length === 0,
        }}
        query={query}
        onQuery={onQuery}
        placeholder="Найти в лайках"
        found={foundLine(filtering, shown.length, total)}
      />
      <div ref={start} />
      {stale.length > 0 && !filtering && (
        <button
          type="button"
          onClick={() => open({ kind: "cleanup", from: "likes" })}
          className="mb-6 flex items-center gap-2 rounded-full bg-white/[0.06] px-4 py-2 font-bold text-[13.5px] text-fg-muted transition-colors hover:bg-white/10 hover:text-fg"
        >
          <HeartOff className="size-4" aria-hidden="true" />
          Чистка лайков: {formatCount(stale.length)}{" "}
          {plural(stale.length, ["трек", "трека", "треков"])} ты почти всегда пропускаешь
        </button>
      )}
      <section aria-labelledby="likes-wall">
        <SectionTitle
          id="likes-wall"
          title="Лайки"
          count={
            filtering
              ? `нашлось ${formatCount(shown.length)}`
              : likes.complete
                ? formatCount(total)
                : count
                  ? `загружено ${formatCount(total)} из ${formatCount(count)}`
                  : null
          }
        />
        {likes.error && total === 0 ? (
          <Held error={likes.error} frames={<WallSkeleton />} />
        ) : likes.pending ? (
          <WallSkeleton />
        ) : total === 0 ? (
          <StageNote text="Пока нет лайков. Поставь сердечко треку на SoundCloud — он появится здесь." />
        ) : shown.length === 0 ? (
          <NoMatch query={query} />
        ) : (
          <CoverWall
            tracks={shown}
            label="Лайки"
            source={{ kind: "likes" }}
            onPlay={(track) => playInOrder(shown, { kind: "likes" }, track)}
            dateOf={dateOf}
          />
        )}
        {likes.error && total > 0 ? <Held error={likes.error} rest /> : null}
      </section>
    </>
  );
}

/** «История»: what you played on SoundCloud lately, newest first, as covers. */
export function HistoryView({ me }: { me: Me }) {
  const plays = useRecentPlays();
  const tracks = useMemo(() => plays.items.map((play) => play.track), [plays.items]);
  const start = useRef<HTMLDivElement>(null);
  const { query, onQuery, shown, filtering } = useListFilter(tracks, trackText, start);
  const source = { kind: "history" } as const;

  return (
    <>
      <SectionTop
        me={me}
        shuffle={{
          label: filtering ? "Перемешать найденное" : "Перемешать историю",
          run: () => playShuffled(shown, source),
          disabled: shown.length === 0,
        }}
        query={query}
        onQuery={onQuery}
        placeholder="Найти в истории"
        found={foundLine(filtering, shown.length, tracks.length)}
      />
      <div ref={start} />
      <section aria-labelledby="history-wall">
        <SectionTitle id="history-wall" title="Недавно играло" />
        {plays.error && tracks.length === 0 ? (
          <Held error={plays.error} frames={<WallSkeleton />} />
        ) : plays.pending ? (
          <WallSkeleton />
        ) : tracks.length === 0 ? (
          <StageNote text="История пуста: SoundCloud пока не помнит, что ты слушал." />
        ) : shown.length === 0 ? (
          <NoMatch query={query} />
        ) : (
          <CoverWall
            tracks={shown}
            label="История"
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
  const reposts = useAllReposts();
  const start = useRef<HTMLDivElement>(null);
  const { query, onQuery, shown, filtering } = useListFilter(
    reposts.items,
    playlistTextOrTrack,
    start,
  );
  const source = { kind: "reposts" } as const;
  const tracks = useMemo(
    () =>
      shown.filter((item): item is TrackOrPlaylist & { kind: "track" } => item.kind === "track"),
    [shown],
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
          label: filtering ? "Перемешать найденное" : "Перемешать репосты",
          run: () => playShuffled(tracks, source),
          disabled: tracks.length === 0,
        }}
        query={query}
        onQuery={onQuery}
        placeholder="Найти в репостах"
        found={foundLine(filtering, shown.length, total)}
      />
      <div ref={start} />
      {reposts.error && total === 0 ? (
        <Held error={reposts.error} frames={<WallSkeleton />} />
      ) : reposts.pending ? (
        <WallSkeleton />
      ) : total === 0 ? (
        <StageNote text="Репостов пока нет. Сделай репост трека на SoundCloud — он появится здесь." />
      ) : shown.length === 0 ? (
        <NoMatch query={query} />
      ) : (
        <>
          {tracks.length > 0 && (
            <section aria-labelledby="reposted-tracks" className="mb-10">
              <SectionTitle id="reposted-tracks" title="Треки" count={formatCount(tracks.length)} />
              <CoverWall
                tracks={tracks}
                label="Репосты: треки"
                source={source}
                onPlay={(track) => playInOrder(tracks, source, track)}
              />
            </section>
          )}
          {playlists.length > 0 && (
            <section aria-labelledby="reposted-playlists">
              <SectionTitle
                id="reposted-playlists"
                title="Плейлисты и альбомы"
                count={formatCount(playlists.length)}
              />
              <PlaylistGrid items={playlists} me={me} from="reposts" label="Репосты: плейлисты" />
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
