import { ArrowDownUp, Heart, Pencil, Play, Repeat2, Shuffle, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { isSystemPlaylist } from "@/api/home";
import type { Me, Playlist } from "@/api/types";
import { ListDownloadButton } from "@/features/downloads/DownloadButton";
import { CoverWall, WallSkeleton } from "@/features/library/CoverWall";
import { useOpener } from "@/features/library/nav";
import { playInOrder, playlistSource, playShuffled, trackText } from "@/features/library/play";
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
import { copyOrShareLink, LinkIcon, linkWord } from "@/features/links/copyLink";
import { OpenOnSoundCloud } from "@/features/links/OpenOnSoundCloud";
import { usePlayer } from "@/features/player/store";
import { ArrangeList } from "@/features/playlists/ArrangeList";
import { useWithOwnFiles } from "@/features/playlists/ownFiles";
import { DeletePanel, RenamePanel } from "@/features/playlists/PlaylistPanels";
import { OwnPlaylist, useArranged } from "@/features/playlists/trackEdits";
import { Held } from "@/features/problems/Held";
import { usePlaylistLike } from "@/features/social/playlistLikes";
import { useRepost } from "@/features/social/reposts";
import { useT } from "@/i18n";
import { formatLength } from "@/ui/format";
import { Mosaic } from "@/ui/Mosaic";
import { Presence, useLast } from "@/ui/presence";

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
  const t = useT();
  const words = t.library.playlist;
  const full = usePlaylist(known);
  const playlist = full.data ?? known;
  const held = useMemo(() => full.data?.tracks ?? [], [full.data]);
  // In your own order, without a track you have just taken out.
  const soundCloudTracks = useArranged(playlist.id, held);
  // Own files put in this playlist stand among them, kept on this computer.
  const tracks = useWithOwnFiles(playlist.id, soundCloudTracks);
  const start = useRef<HTMLDivElement>(null);
  const { query, onQuery, shown, filtering } = useListFilter(tracks, trackText, start);
  const source = playlistSource(playlist);

  const open = useOpener();
  const say = usePlayer((s) => s.say);
  const heart = usePlaylistLike(playlist);
  const repost = useRepost({ kind: "playlist", id: playlist.id, title: playlist.title });
  const kind = playlist.isAlbum ? words.album : words.playlist;
  const mine = playlist.user?.id === me.user.id;
  // SoundCloud's own playlists have no id to like or repost them by.
  const system = isSystemPlaylist(playlist);
  // Your own playlist (not an album) can be renamed and deleted from here.
  const editable = mine && !playlist.isAlbum;
  // Your own playlist's tracks as rows to put in order, instead of the wall.
  const [arranging, setArranging] = useState(false);
  const canArrange = editable && full.data !== undefined && tracks.length > 0;
  const ordering = arranging && canArrange;
  const [panel, setPanel] = useState<{ kind: "rename" | "delete"; anchor: HTMLElement } | null>(
    null,
  );
  // A panel keeps drawing what it showed while it leaves.
  const shownPanel = useLast(panel);
  const toggle = (kind: "rename" | "delete", anchor: HTMLElement) =>
    setPanel((open) => (open?.kind === kind ? null : { kind, anchor }));
  const copyLink = () => {
    if (!playlist.permalinkUrl) return;
    copyOrShareLink(playlist.permalinkUrl, {
      copied: () => say(playlist.isAlbum ? words.albumLinkCopied : words.playlistLinkCopied),
      failed: () => say(t.library.copyFailed),
    });
  };
  // Someone else's playlist names its author, who opens; your own needs no name.
  const author = playlist.user && playlist.user.id !== me.user.id ? playlist.user : null;
  // A track just taken out is not counted while «Вернуть» is offered.
  const count = Math.max(
    0,
    playlist.trackCount -
      (held.length - soundCloudTracks.length) +
      (tracks.length - soundCloudTracks.length),
  );
  const size = [
    t.common.tracks(count),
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
            className="rounded underline-offset-4 transition-colors hover:text-fg hover:underline"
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
          {words.play}
        </button>
        <button
          type="button"
          disabled={shown.length === 0}
          onClick={() => playShuffled(shown, source)}
          aria-label={words.shuffle}
          title={words.shuffle}
          className={roundButton}
        >
          <Shuffle className="size-5" aria-hidden="true" />
        </button>
        <ListDownloadButton
          tracks={soundCloudTracks}
          what={words.from(playlist.title)}
          ready={full.data !== undefined}
        />
        {/* Your own playlist is yours already: a heart and a repost are for someone else's. */}
        {!mine && !system && (
          <>
            <button
              type="button"
              onClick={heart.toggle}
              disabled={heart.busy}
              aria-pressed={heart.liked}
              aria-label={heart.liked ? words.unlike : words.like}
              title={heart.liked ? words.unlike : words.like}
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
              aria-label={repost.reposted ? words.unrepost : words.repost}
              title={repost.reposted ? words.unrepost : words.repost}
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
          aria-label={linkWord(t.library.copyLink)}
          title={linkWord(t.library.copyLink)}
          className={roundButton}
        >
          <LinkIcon className="size-5" aria-hidden="true" />
        </button>
        <OpenOnSoundCloud url={playlist.permalinkUrl} className={roundButton} />
        {editable && (
          <>
            <button
              type="button"
              onClick={(event) => toggle("rename", event.currentTarget)}
              aria-expanded={panel?.kind === "rename"}
              aria-label={t.playlists.rename.title}
              title={t.playlists.rename.title}
              className={roundButton}
            >
              <Pencil className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={(event) => toggle("delete", event.currentTarget)}
              aria-expanded={panel?.kind === "delete"}
              aria-label={t.playlists.remove.title}
              title={t.playlists.remove.title}
              className={roundButton}
            >
              <Trash2 className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!ordering && query) onQuery("");
                setArranging(!ordering);
              }}
              disabled={!canArrange}
              aria-pressed={ordering}
              aria-label={ordering ? t.playlists.tracks.arranged : t.playlists.tracks.arrange}
              title={ordering ? t.playlists.tracks.arranged : t.playlists.tracks.arrange}
              className={roundButton}
            >
              <ArrowDownUp
                className={`size-5 ${ordering ? "text-glow-1" : ""}`}
                aria-hidden="true"
              />
            </button>
          </>
        )}
        <Presence show={panel?.kind === "rename"}>
          {shownPanel?.kind === "rename" && (
            <RenamePanel
              anchor={shownPanel.anchor}
              playlist={playlist}
              onClose={() => setPanel(null)}
            />
          )}
        </Presence>
        <Presence show={panel?.kind === "delete"}>
          {shownPanel?.kind === "delete" && (
            <DeletePanel
              anchor={shownPanel.anchor}
              playlist={playlist}
              onClose={() => setPanel(null)}
              onGone={back.onClick}
            />
          )}
        </Presence>
        {/* Putting tracks in order needs all of them in sight. */}
        {!ordering && (
          <FilterField
            value={query}
            onChange={onQuery}
            placeholder={playlist.isAlbum ? words.findInAlbum : words.findInPlaylist}
            found={foundLine(filtering, shown.length, tracks.length)}
          />
        )}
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
        <StageNote text={words.empty(playlist.title)} />
      ) : ordering ? (
        <ArrangeList
          playlist={playlist}
          tracks={tracks}
          onPlay={(track) => playInOrder(tracks, source, track)}
        />
      ) : shown.length === 0 ? (
        <NoMatch query={query} />
      ) : (
        // In your own playlist a track's «…» can take it out.
        <OwnPlaylist.Provider value={editable ? playlist : null}>
          <CoverWall
            tracks={shown}
            label={playlist.title}
            source={source}
            onPlay={(track) => playInOrder(shown, source, track)}
          />
        </OwnPlaylist.Provider>
      )}
    </>
  );
}
