import {
  FileDown,
  Heart,
  Link,
  LoaderCircle,
  Pause,
  Play,
  Radio,
  Repeat2,
  Waves,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { isLocal } from "@/api/localFiles";
import type { Comment, Me, Track } from "@/api/types";
import { useOriginal } from "@/features/catalog/store";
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
import { copyOrShareLink, linkWord } from "@/features/links/copyLink";
import { OpenOnSoundCloud } from "@/features/links/OpenOnSoundCloud";
import { ArtistName } from "@/features/names/ArtistName";
import { useNames, useShownName } from "@/features/names/store";
import { useDownloadOriginal } from "@/features/original/original";
import { currentTrack, type QueueSource, usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { Part } from "@/features/problems/Part";
import { canPlay } from "@/features/selection/engine";
import { playMixFrom } from "@/features/selection/session";
import { useRepost } from "@/features/social/reposts";
import { Comments } from "@/features/track/Comments";
import { useShownComments } from "@/features/track/commentEdits";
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
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { stateBadge } from "@/ui/trackState";

const NO_COMMENTS: readonly Comment[] = [];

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
  const t = useT();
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
          {whole ? t.track.showLess : t.track.showAll}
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
  const t = useT();
  const details = useTrackDetails(known);
  const track = details.data ?? known;
  const open = useOpener();
  const related = useRelated(track.id);
  const likers = useTrackLikers(track.id);
  const reposters = useTrackReposters(track.id);
  const playlists = useTrackPlaylists(track.id);
  const firstPage = useTrackComments(track.id).data?.pages[0]?.items;
  // What was written here a moment ago stands on the wave at once, too.
  const firstComments = useShownComments(track.id, firstPage ?? NO_COMMENTS);
  const liked = useLikedIds().has(track.id);
  const toggleLike = useToggleLike();
  const repost = useRepost({ kind: "track", id: track.id, title: track.title });
  const playPlaylist = usePlayPlaylist();
  const isNow = usePlayer((s) => currentTrack(s)?.id === track.id);
  const playing = usePlayer((s) => s.playing);
  const say = usePlayer((s) => s.say);

  const alike = (related.data ?? []).filter((other) => other.id !== track.id);
  const source: QueueSource = { kind: "station", title: t.track.station(track.title) };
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
      say(t.track.cantPlay(track.title, badge));
      return;
    }
    player.playQueue([track, ...alike.filter(canPlay)], 0, source, { startAt: seconds });
  };

  const original = useDownloadOriginal();
  const copyLink = () => {
    if (!track.permalinkUrl) return;
    copyOrShareLink(track.permalinkUrl, {
      copied: () => say(t.track.linkCopied),
      failed: () => say(t.track.linkFailed),
    });
  };

  const name = useShownName(track);
  // The catalogs' word on a re-upload (only when the person allowed it), and whose cover shows.
  const catalogued = useOriginal(track, name);
  const [originalCover, setOriginalCover] = useState(false);
  const coverUrl = originalCover && catalogued?.cover ? catalogued.cover : track.artworkUrl;
  const year = yearOf(track);
  const genre = track.genre?.trim() || null;
  const facts = (list: readonly (string | number | null | undefined)[]) =>
    list
      .filter((part) => part != null && part !== "")
      .map((fact) => ` · ${fact}`)
      .join("");
  const lead = (
    <>
      {track.user ? (
        <ArtistName
          track={track}
          name={name}
          className="font-bold text-fg underline-offset-4 hover:underline"
        />
      ) : (
        t.track.onSoundCloud
      )}
      {facts([year])}
      {/* The genre is a way in: its own page of what is trending, new and popular in it. */}
      {genre && (
        <>
          {" · "}
          <button
            type="button"
            onClick={() => open.genre({ tag: genre })}
            title={t.genres.open(genre)}
            className="rounded underline-offset-4 transition-colors hover:text-fg hover:underline"
          >
            {genre}
          </button>
        </>
      )}
      {facts([badge])}
      {catalogued && (
        <span className="mt-1.5 block font-bold text-[14px] text-tint/60">
          {t.track.foundOriginal(catalogued.artist, catalogued.title, catalogued.album)}
          {` · ${t.track.originalFrom(catalogued.source)}`}
          {catalogued.cover && (
            <>
              {" · "}
              <button
                type="button"
                onClick={() => setOriginalCover((on) => !on)}
                className="text-fg underline underline-offset-4 hover:text-glow-1"
              >
                {originalCover ? t.track.ownCover : t.track.originalCover}
              </button>
            </>
          )}
        </span>
      )}
      {name.fixable && (
        <span className="mt-1.5 block font-bold text-[14px] text-tint/60">
          {name.fixed ? (
            <>
              {t.track.uploadedAs(name.uploaded.title)}
              {track.user && (
                <>
                  {" · "}
                  <button
                    type="button"
                    onClick={() => track.user && open.artist(track.user)}
                    className="underline-offset-4 hover:text-fg hover:underline"
                  >
                    {track.user.username}
                  </button>
                </>
              )}
              {" · "}
            </>
          ) : (
            `${t.track.shownAsUploaded} · `
          )}
          <button
            type="button"
            onClick={() => useNames.getState().setUploaded(track.id, name.fixed)}
            className="text-fg underline underline-offset-4 hover:text-glow-1"
          >
            {name.fixed ? t.track.showUploaded : t.track.showReal}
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
          <Artwork url={coverUrl} size={500} eager className={`aspect-square ${asideCover}`} />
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
          {isNow && playing ? t.track.pause : t.track.play}
        </button>
        <button
          type="button"
          onClick={() => toggleLike(track, liked)}
          aria-pressed={liked}
          aria-label={liked ? t.track.unlike : t.track.like}
          title={liked ? t.track.unlike : t.track.like}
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
          aria-label={repost.reposted ? t.track.unrepost : t.track.repost}
          title={repost.reposted ? t.track.unrepost : t.track.repost}
          className={roundButton}
        >
          <Repeat2
            className={`size-5 ${repost.reposted ? "text-glow-1" : ""}`}
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          onClick={() => playMixFrom(track)}
          aria-label={t.library.menu.fromTrack}
          title={t.library.menu.fromTrack}
          className={roundButton}
        >
          <Waves className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => void playRadio(track)}
          aria-label={t.track.radio}
          title={t.track.radio}
          className={roundButton}
        >
          <Radio className="size-5" aria-hidden="true" />
        </button>
        <DownloadButton track={track} look="page" />
        <button
          type="button"
          onClick={copyLink}
          disabled={!track.permalinkUrl}
          aria-label={linkWord(t.track.copyLink)}
          title={linkWord(t.track.copyLink)}
          className={roundButton}
        >
          <Link className="size-5" aria-hidden="true" />
        </button>
        <OpenOnSoundCloud url={track.permalinkUrl} className={roundButton} />
        {track.downloadable && !isLocal(track) && (
          <button
            type="button"
            onClick={() => original.mutate(track)}
            disabled={original.isPending}
            aria-label={t.track.original.button}
            title={t.track.original.hint}
            className={roundButton}
          >
            {original.isPending ? (
              <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />
            ) : (
              <FileDown className="size-5" aria-hidden="true" />
            )}
          </button>
        )}
        {stats.length > 0 && (
          <p className="ml-3 min-w-0 truncate font-bold text-[13px] text-fg-faint tabular-nums">
            {stats.join(" · ")}
          </p>
        )}
      </StageActions>

      <Part name={{ name: t.track.wave, form: "f" }} frames={<div className="h-[136px]" />}>
        <TrackWave track={track} comments={firstComments} onPlayFrom={playFrom} />
      </Part>

      {(track.description || track.tags.length > 0) && (
        <section aria-labelledby="track-about" className="mt-10">
          <SectionTitle id="track-about" title={t.track.about} />
          {track.description && <Description text={track.description} />}
          {track.tags.length > 0 && (
            <ul aria-label={t.track.tags} className="mt-4 flex flex-wrap gap-2">
              {track.tags.map((tag) => (
                <li key={tag}>
                  <button
                    type="button"
                    onClick={() => open.genre({ tag })}
                    title={t.genres.openTag(tag)}
                    className="h-8 rounded-full bg-tint/[0.07] px-3.5 font-bold text-[13px] text-fg-muted transition-colors hover:bg-tint/[0.12] hover:text-fg"
                  >
                    #{tag}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <PageShelf id="track-related" title={t.track.related} name={t.track.relatedName}>
        {related.isError ? (
          <Held error={related.error} frames={<RowSkeleton />} />
        ) : related.isPending ? (
          <RowSkeleton />
        ) : alike.length === 0 ? (
          <p className="font-bold text-[13.5px] text-fg-faint">{t.track.noRelated}</p>
        ) : (
          <CoverRow
            tracks={alike}
            label={t.track.relatedTo(track.title)}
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
        <PageShelf id="track-playlists" title={t.track.inPlaylists} name={t.track.playlistsName}>
          <TileRow
            items={playlists.data?.items ?? []}
            label={t.track.playlistsWith(track.title)}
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
        <PageShelf id="track-likers" title={t.track.likedBy} name={t.track.likersName}>
          <TileRow
            items={likers.data?.items ?? []}
            label={t.track.whoLiked(track.title)}
            min={150}
            render={(user) => (
              <PersonTile
                key={user.id}
                user={user}
                line={user.followersCount != null ? t.common.followers(user.followersCount) : ""}
                onOpen={() => open.artist(user)}
              />
            )}
          />
        </PageShelf>
      )}

      {(reposters.data?.items.length ?? 0) > 0 && (
        <PageShelf id="track-reposters" title={t.track.repostedBy} name={t.track.repostersName}>
          <TileRow
            items={reposters.data?.items ?? []}
            label={t.track.whoReposted(track.title)}
            min={150}
            render={(user) => (
              <PersonTile
                key={user.id}
                user={user}
                line={user.followersCount != null ? t.common.followers(user.followersCount) : ""}
                onOpen={() => open.artist(user)}
              />
            )}
          />
        </PageShelf>
      )}

      <Part name={{ name: t.track.comments, form: "pl" }} frames={<div className="h-40" />}>
        <Comments track={track} me={me} onPlayFrom={playFrom} />
      </Part>
    </>
  );
}
