import { Heart, Link, Pause, Play, Radio, Repeat2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { Me, Track } from "@/api/types";
import { DownloadButton } from "@/features/downloads/DownloadButton";
import { useLikedIds, useToggleLike } from "@/features/library/likes";
import { useOpener } from "@/features/library/nav";
import { playRadio } from "@/features/library/play";
import { CoverRow, RowSkeleton, TileRow } from "@/features/library/Rows";
import {
  asideCover,
  primaryButton,
  roundButton,
  StageActions,
  StageHeader,
} from "@/features/library/Stage";
import { PersonTile, PlaylistTile } from "@/features/library/Tiles";
import { SectionTitle } from "@/features/library/views/actions";
import { tileLine, usePlayPlaylist } from "@/features/library/views/CollectionViews";
import { ArtistName } from "@/features/names/ArtistName";
import { useNames, useShownName } from "@/features/names/store";
import { currentTrack, type QueueSource, usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { Part } from "@/features/problems/Part";
import { useSearch } from "@/features/search/store";
import { canPlay } from "@/features/selection/engine";
import { useRepost } from "@/features/social/reposts";
import { Comments } from "@/features/track/Comments";
import {
  useRelated,
  useTrackComments,
  useTrackDetails,
  useTrackLikers,
  useTrackPlaylists,
  useTrackReposters,
} from "@/features/track/queries";
import { TrackWave } from "@/features/track/TrackWave";
import { statsOf, yearOf } from "@/features/track/text";
import { Artwork } from "@/ui/Artwork";
import { formatCount, plural } from "@/ui/format";
import { stateBadge } from "@/ui/trackState";

const FOLLOWERS = ["подписчик", "подписчика", "подписчиков"] as const;

/** A shelf of the track page: a heading, then one row that fits; it keeps its shape if it breaks. */
function PageShelf({
  id,
  title,
  name,
  children,
}: {
  id: string;
  title: string;
  /** What it is called if it breaks: «Похожие сломались». */
  name: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <SectionTitle id={id} title={title} />
      <Part name={{ name, form: "pl" }} frames={<RowSkeleton />}>
        {children}
      </Part>
    </section>
  );
}

/** The description as the artist wrote it; a long one folds after a few lines. */
function Description({ text }: { text: string }) {
  const [whole, setWhole] = useState(false);
  const long = text.length > 420 || text.split("\n").length > 7;
  return (
    <div className="max-w-[72ch]">
      <p
        className={`whitespace-pre-line text-[15px] text-fg-muted leading-relaxed [overflow-wrap:anywhere] ${long && !whole ? "line-clamp-6" : ""}`}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setWhole((open) => !open)}
          className="mt-2 font-extrabold text-[13.5px] text-fg-muted transition-colors hover:text-fg"
        >
          {whole ? "Свернуть" : "Показать всё"}
        </button>
      )}
    </div>
  );
}

/**
 * A track's own page: its name, who made it and when, what SoundCloud counted,
 * the waveform with the moments people commented on, the description and
 * tags, and who it reached — tracks like it, the playlists it is in, the
 * people who liked and reposted it — then the comments.
 */
export function TrackView({
  track: known,
  me,
  back,
}: {
  track: Track;
  me: Me;
  /** The way back to where it was opened from. */
  back: { label: string; onClick: () => void };
}) {
  const details = useTrackDetails(known);
  const track = details.data ?? known;
  const open = useOpener();
  const related = useRelated(track.id);
  const likers = useTrackLikers(track.id);
  const reposters = useTrackReposters(track.id);
  const playlists = useTrackPlaylists(track.id);
  const firstComments = useTrackComments(track.id).data?.pages[0]?.items ?? [];
  const liked = useLikedIds().has(track.id);
  const toggleLike = useToggleLike();
  const repost = useRepost({ kind: "track", id: track.id, title: track.title });
  const playPlaylist = usePlayPlaylist();
  const isNow = usePlayer((s) => currentTrack(s)?.id === track.id);
  const playing = usePlayer((s) => s.playing);
  const say = usePlayer((s) => s.say);

  const alike = (related.data ?? []).filter((other) => other.id !== track.id);
  const source: QueueSource = { kind: "station", title: `«${track.title}» и похожие` };
  const badge = stateBadge(track);

  /** Plays the track from `seconds` (then tracks like it), or moves there while it plays. */
  const playFrom = (seconds: number) => {
    const player = usePlayer.getState();
    if (currentTrack(player)?.id === track.id) {
      player.seek(seconds);
      if (!player.playing) player.toggle();
      return;
    }
    if (!canPlay(track)) {
      say(`«${track.title}» здесь не играет${badge ? `: ${badge}` : ""}`);
      return;
    }
    player.playQueue([track, ...alike.filter(canPlay)], 0, source, { startAt: seconds });
  };

  const copyLink = () => {
    if (!track.permalinkUrl) return;
    navigator.clipboard.writeText(track.permalinkUrl).then(
      () => say("Ссылка на трек скопирована"),
      () => say("Не получилось скопировать ссылку"),
    );
  };

  const name = useShownName(track);
  const year = yearOf(track);
  const facts = [year, track.genre, badge].filter((part) => part != null && part !== "");
  const lead = (
    <>
      {track.user ? (
        <ArtistName
          track={track}
          name={name}
          className="font-bold text-white underline-offset-4 hover:underline"
        />
      ) : (
        "Трек на SoundCloud"
      )}
      {facts.map((fact) => ` · ${fact}`).join("")}
      {name.fixable && (
        <span className="mt-1.5 block font-bold text-[14px] text-white/60">
          {name.fixed ? (
            <>
              Загружено как «{name.uploaded.title}»
              {track.user && (
                <>
                  {" · "}
                  <button
                    type="button"
                    onClick={() => track.user && open.artist(track.user)}
                    className="underline-offset-4 hover:text-white hover:underline"
                  >
                    {track.user.username}
                  </button>
                </>
              )}
              {" · "}
            </>
          ) : (
            "Показано как загружено · "
          )}
          <button
            type="button"
            onClick={() => useNames.getState().setUploaded(track.id, name.fixed)}
            className="text-white underline underline-offset-4 hover:text-glow-1"
          >
            {name.fixed ? "показать как загружено" : "показать настоящее имя"}
          </button>
        </span>
      )}
    </>
  );
  const stats = statsOf(track);

  return (
    <>
      <StageHeader
        title={name.title}
        lead={lead}
        back={back}
        aside={
          <Artwork
            url={track.artworkUrl}
            size={500}
            eager
            className={`aspect-square ${asideCover}`}
          />
        }
      />
      <StageActions jump={false}>
        <button
          type="button"
          onClick={() => (isNow ? usePlayer.getState().toggle() : playFrom(0))}
          className={primaryButton}
        >
          {isNow && playing ? (
            <Pause className="size-5 fill-current stroke-none" aria-hidden="true" />
          ) : (
            <Play className="size-5 fill-current stroke-none" aria-hidden="true" />
          )}
          {isNow && playing ? "Пауза" : "Слушать"}
        </button>
        <button
          type="button"
          onClick={() => toggleLike(track, liked)}
          aria-pressed={liked}
          aria-label={liked ? "Убрать из лайков" : "В лайки"}
          title={liked ? "Убрать из лайков" : "В лайки"}
          className={roundButton}
        >
          <Heart
            className={`size-5 ${liked ? "fill-glow-1 text-glow-1" : ""}`}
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
        <button
          type="button"
          onClick={() => void playRadio(track)}
          aria-label="Радио по треку"
          title="Радио по треку"
          className={roundButton}
        >
          <Radio className="size-5" aria-hidden="true" />
        </button>
        <DownloadButton track={track} look="page" />
        <button
          type="button"
          onClick={copyLink}
          disabled={!track.permalinkUrl}
          aria-label="Скопировать ссылку"
          title="Скопировать ссылку"
          className={roundButton}
        >
          <Link className="size-5" aria-hidden="true" />
        </button>
        {stats.length > 0 && (
          <p className="ml-3 min-w-0 truncate font-bold text-[13px] text-fg-faint tabular-nums">
            {stats.join(" · ")}
          </p>
        )}
      </StageActions>

      <Part name={{ name: "Волна", form: "f" }} frames={<div className="h-[136px]" />}>
        <TrackWave track={track} comments={firstComments} onPlayFrom={playFrom} />
      </Part>

      {(track.description || track.tags.length > 0) && (
        <section aria-labelledby="track-about" className="mt-10">
          <SectionTitle id="track-about" title="О треке" />
          {track.description && <Description text={track.description} />}
          {track.tags.length > 0 && (
            <ul aria-label="Теги" className="mt-4 flex flex-wrap gap-2">
              {track.tags.map((tag) => (
                <li key={tag}>
                  <button
                    type="button"
                    onClick={() => useSearch.getState().run(tag)}
                    title={`Найти «${tag}»`}
                    className="h-8 rounded-full bg-white/[0.07] px-3.5 font-bold text-[13px] text-fg-muted transition-colors hover:bg-white/[0.12] hover:text-fg"
                  >
                    #{tag}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <PageShelf id="track-related" title="Похожие" name="Похожие">
        {related.isError ? (
          <Held error={related.error} frames={<RowSkeleton />} />
        ) : related.isPending ? (
          <RowSkeleton />
        ) : alike.length === 0 ? (
          <p className="font-bold text-[13.5px] text-fg-faint">SoundCloud не нашёл похожих.</p>
        ) : (
          <CoverRow
            tracks={alike}
            label={`Похожие на «${track.title}»`}
            source={source}
            onPlay={(other) => {
              const playable = alike.filter(canPlay);
              const index = playable.findIndex((t) => t.id === other.id);
              if (index >= 0) usePlayer.getState().playQueue(playable, index, source);
            }}
          />
        )}
      </PageShelf>

      {(playlists.data?.items.length ?? 0) > 0 && (
        <PageShelf id="track-playlists" title="В плейлистах" name="Плейлисты">
          <TileRow
            items={playlists.data?.items ?? []}
            label={`Плейлисты с «${track.title}»`}
            render={(playlist) => (
              <PlaylistTile
                key={playlist.id}
                playlist={playlist}
                line={tileLine(playlist, me)}
                onOpen={() => open.playlist(playlist)}
                onPlay={() => playPlaylist.play(playlist)}
                busy={playPlaylist.busyId === playlist.id}
              />
            )}
          />
        </PageShelf>
      )}

      {(likers.data?.items.length ?? 0) > 0 && (
        <PageShelf id="track-likers" title="Лайкнули" name="Лайкнувшие">
          <TileRow
            items={likers.data?.items ?? []}
            label={`Кто лайкнул «${track.title}»`}
            min={150}
            render={(user) => (
              <PersonTile
                key={user.id}
                user={user}
                line={
                  user.followersCount != null
                    ? `${formatCount(user.followersCount)} ${plural(user.followersCount, FOLLOWERS)}`
                    : ""
                }
                onOpen={() => open.artist(user)}
              />
            )}
          />
        </PageShelf>
      )}

      {(reposters.data?.items.length ?? 0) > 0 && (
        <PageShelf id="track-reposters" title="Репостнули" name="Репостнувшие">
          <TileRow
            items={reposters.data?.items ?? []}
            label={`Кто репостнул «${track.title}»`}
            min={150}
            render={(user) => (
              <PersonTile
                key={user.id}
                user={user}
                line={
                  user.followersCount != null
                    ? `${formatCount(user.followersCount)} ${plural(user.followersCount, FOLLOWERS)}`
                    : ""
                }
                onOpen={() => open.artist(user)}
              />
            )}
          />
        </PageShelf>
      )}

      <Part name={{ name: "Комментарии", form: "pl" }} frames={<div className="h-40" />}>
        <Comments trackId={track.id} total={track.commentCount} onPlayFrom={playFrom} />
      </Part>
    </>
  );
}
