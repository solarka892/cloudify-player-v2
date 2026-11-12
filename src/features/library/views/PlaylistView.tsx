import { Heart, Link, Play, Repeat2, Shuffle } from "lucide-react";
import { useMemo, useRef } from "react";
import type { Me, Playlist } from "@/api/types";
import { CoverWall, WallSkeleton } from "@/features/library/CoverWall";
import { useOpener } from "@/features/library/nav";
import { playInOrder, playShuffled, trackText } from "@/features/library/play";
import { usePlaylist } from "@/features/library/queries";
import {
  asideCover,
  FilterField,
  foundLine,
  NoMatch,
  primaryButton,
  roundButton,
  StageActions,
  StageHeader,
  StageNote,
} from "@/features/library/Stage";
import { useListFilter } from "@/features/library/useListFilter";
import { usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { usePlaylistLike } from "@/features/social/playlistLikes";
import { useRepost } from "@/features/social/reposts";
import { formatCount, formatLength, plural } from "@/ui/format";
import { Mosaic } from "@/ui/Mosaic";

const TRACKS = ["трек", "трека", "треков"] as const;

/** One playlist or album, opened: every track as a wall of covers, on its own cover's light. */
export function PlaylistView({
  me,
  playlist: known,
  back,
}: {
  me: Me;
  playlist: Playlist;
  /** The way back to where it was opened from. */
  back: { label: string; onClick: () => void };
}) {
  const full = usePlaylist(known.id);
  const playlist = full.data ?? known;
  const tracks = useMemo(() => full.data?.tracks ?? [], [full.data]);
  const start = useRef<HTMLDivElement>(null);
  const { query, onQuery, shown, filtering } = useListFilter(tracks, trackText, start);
  const source = { kind: "playlist", title: playlist.title, id: playlist.id } as const;

  const open = useOpener();
  const say = usePlayer((s) => s.say);
  const heart = usePlaylistLike(playlist);
  const repost = useRepost({ kind: "playlist", id: playlist.id, title: playlist.title });
  const kind = playlist.isAlbum ? "Альбом" : "Плейлист";
  const mine = playlist.user?.id === me.user.id;
  const copyLink = () => {
    if (!playlist.permalinkUrl) return;
    navigator.clipboard.writeText(playlist.permalinkUrl).then(
      () =>
        say(playlist.isAlbum ? "Ссылка на альбом скопирована" : "Ссылка на плейлист скопирована"),
      () => say("Не получилось скопировать ссылку"),
    );
  };
  // Someone else's playlist names its author, who opens; your own needs no name.
  const author = playlist.user && playlist.user.id !== me.user.id ? playlist.user : null;
  const count = playlist.trackCount;
  const size = [
    `${formatCount(count)} ${plural(count, TRACKS)}`,
    playlist.durationMs > 0 ? formatLength(playlist.durationMs) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const lead = (
    <>
      {kind} ·{" "}
      {author && (
        <>
          <button
            type="button"
            onClick={() => open.artist(author)}
            className="rounded underline-offset-4 transition-colors hover:text-white hover:underline"
          >
            {author.username}
          </button>{" "}
          ·{" "}
        </>
      )}
      {size}
    </>
  );

  return (
    <>
      <StageHeader
        title={playlist.title}
        lead={lead}
        back={back}
        aside={<Mosaic playlist={playlist} coverSize={500} className={asideCover} />}
      />
      <StageActions>
        <button
          type="button"
          disabled={shown.length === 0}
          onClick={() => playInOrder(shown, source)}
          className={primaryButton}
        >
          <Play className="size-5 fill-current stroke-none" aria-hidden="true" />
          Слушать
        </button>
        <button
          type="button"
          disabled={shown.length === 0}
          onClick={() => playShuffled(shown, source)}
          aria-label="Перемешать"
          title="Перемешать"
          className={roundButton}
        >
          <Shuffle className="size-5" aria-hidden="true" />
        </button>
        {/* Your own playlist is yours already: a heart and a repost are for someone else's. */}
        {!mine && (
          <>
            <button
              type="button"
              onClick={heart.toggle}
              disabled={heart.busy}
              aria-pressed={heart.liked}
              aria-label={heart.liked ? "Убрать из библиотеки" : "В библиотеку"}
              title={heart.liked ? "Убрать из библиотеки" : "В библиотеку"}
              className={roundButton}
            >
              <Heart
                className={`size-5 ${heart.liked ? "fill-glow-1 text-glow-1" : ""}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={repost.toggle}
              disabled={repost.busy}
              aria-pressed={repost.reposted}
              aria-label={repost.reposted ? "Убрать репост" : "Репостнуть"}
              title={repost.reposted ? "Убрать репост" : "Репостнуть"}
              className={roundButton}
            >
              <Repeat2
                className={`size-5 ${repost.reposted ? "text-glow-1" : ""}`}
                aria-hidden="true"
              />
            </button>
          </>
        )}
        <button
          type="button"
          onClick={copyLink}
          disabled={!playlist.permalinkUrl}
          aria-label="Скопировать ссылку"
          title="Скопировать ссылку"
          className={roundButton}
        >
          <Link className="size-5" aria-hidden="true" />
        </button>
        <FilterField
          value={query}
          onChange={onQuery}
          placeholder={playlist.isAlbum ? "Найти в альбоме" : "Найти в плейлисте"}
          found={foundLine(filtering, shown.length, tracks.length)}
        />
      </StageActions>
      <div ref={start} className="mt-5" />
      {full.isError ? (
        <Held
          error={full.error}
          frames={<WallSkeleton count={Math.min(Math.max(count, 6), 24)} />}
        />
      ) : full.isPending ? (
        <WallSkeleton count={Math.min(Math.max(count, 6), 24)} />
      ) : tracks.length === 0 ? (
        <StageNote text={`В «${playlist.title}» пока нет треков, которые SoundCloud отдаёт.`} />
      ) : shown.length === 0 ? (
        <NoMatch query={query} />
      ) : (
        <CoverWall
          tracks={shown}
          label={playlist.title}
          source={source}
          onPlay={(track) => playInOrder(shown, source, track)}
        />
      )}
    </>
  );
}
