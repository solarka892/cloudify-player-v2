import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  AudioLines,
  CircleX,
  Clock,
  ClockFading,
  ExternalLink,
  FileX2,
  Heart,
  ListMinus,
  ListPlus,
  ListStart,
  type LucideIcon,
  Pause,
  PencilLine,
  Radio,
  Trash2,
  Undo2,
  UserRound,
  WandSparkles,
  Waves,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isLocal, removeLocalFiles } from "@/api/localFiles";
import type { Track } from "@/api/types";
import { neverSaved } from "@/features/downloads/DownloadButton";
import {
  cancelTrack,
  canRetry,
  forgetCopies,
  pauseTrack,
  resumeTrack,
  saveTracks,
  useDownloadState,
} from "@/features/downloads/store";
import { useLater } from "@/features/later/store";
import { useOpener } from "@/features/library/nav";
import { playRadio } from "@/features/library/play";
import { copyOrShareLink, LinkIcon, linkWord } from "@/features/links/copyLink";
import { openOnSoundCloud } from "@/features/links/OpenOnSoundCloud";
import { LOCAL_KEY } from "@/features/local/queries";
import { useLocalEditor } from "@/features/local/store";
import { useNames, useShownName } from "@/features/names/store";
import { type QueueSource, usePlayer } from "@/features/player/store";
import { AddToPlaylistPanel } from "@/features/playlists/PlaylistPanels";
import { removeTrack, useOwnPlaylist } from "@/features/playlists/trackEdits";
import { playMixFrom } from "@/features/selection/session";
import { useT } from "@/i18n";
import { useCloseOnBack } from "@/ui/backStack";
import { isPhone, phoneRoom, resizedFrom } from "@/ui/phone";
import { useLeaving } from "@/ui/presence";

const WIDTH = 240;
/** The menu's height with its items, to decide whether it opens up or down. */
const HEIGHT = 512;

function Item({
  icon: Icon,
  onClick,
  disabled = false,
  children,
}: {
  icon: LucideIcon;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg focus-visible:bg-tint/[0.06] focus-visible:text-fg disabled:opacity-40 disabled:hover:bg-transparent"
    >
      <Icon className="size-[18px] shrink-0" aria-hidden="true" />
      {children}
    </button>
  );
}

/**
 * What can be done with one track, from its «…» button: its own page, play
 * it next, put it in a playlist, our selection from it, its radio, its artist, its link. Floats over the page and closes on Escape, a
 * click elsewhere or any scroll.
 */
export function TrackMenu({
  track,
  anchor,
  source,
  like,
  onClose,
}: {
  track: Track;
  /** The «…» button it opens from. */
  anchor: HTMLElement;
  source: QueueSource;
  /** A row of the list has no heart of its own: then the like is the menu's first item. */
  like?: { liked: boolean; toggle: () => void } | undefined;
  onClose: () => void;
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const leaving = useLeaving();
  const open = useOpener();
  const say = usePlayer((s) => s.say);
  // «Добавить в плейлист…» turns the menu into the list of your playlists.
  const [picking, setPicking] = useState(false);
  const download = useDownloadState(track.id);
  const never = neverSaved(track);
  const name = useShownName(track);
  const own = isLocal(track);
  // Opened inside a playlist of your own: it can be taken out of it.
  const inMine = useOwnPlaylist();
  const client = useQueryClient();
  useCloseOnBack(true, () => (picking ? setPicking(false) : onClose()));

  useEffect(() => {
    if (picking) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      // The «…» button toggles the menu itself.
      if (!box.current?.contains(target) && !anchor.contains(target)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        anchor.focus();
      }
    };
    const wide = window.innerWidth;
    const onResize = () => {
      if (resizedFrom(wide)) onClose();
    };
    // A phone's menu may scroll inside itself: that is not leaving it.
    const onScroll = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) onClose();
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    document.addEventListener("scroll", onScroll, true);
    box.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("scroll", onScroll, true);
    };
  }, [anchor, onClose, picking]);

  const later = useLater((s) => s.items.some((item) => item.track.id === track.id));

  if (picking) return <AddToPlaylistPanel anchor={anchor} track={track} onClose={onClose} />;

  const rect = anchor.getBoundingClientRect();
  const left = Math.min(window.innerWidth - WIDTH - 12, Math.max(12, rect.right - WIDTH));
  // Below the button when it fits above the player bar, otherwise above it. On a phone the
  // room is between the top bar and the tab bar, and what does not fit there scrolls.
  const room = isPhone() ? phoneRoom() : null;
  // «Убрать из плейлиста» is one item more.
  const height = HEIGHT + (inMine ? 40 : 0) + (like ? 40 : 0);
  const style = room
    ? rect.bottom + 8 + height <= room.bottom
      ? { left, top: rect.bottom + 8, maxHeight: room.bottom - rect.bottom - 8 }
      : { left, bottom: window.innerHeight - rect.top + 8, maxHeight: rect.top - 8 - room.top }
    : rect.bottom + 8 + height < window.innerHeight - 84
      ? { left, top: rect.bottom + 8 }
      : { left, bottom: window.innerHeight - rect.top + 8 };

  const artist = track.user;
  const words = t.library.menu;
  const done = (then: () => void) => () => {
    then();
    onClose();
  };

  return createPortal(
    <div
      ref={box}
      role="menu"
      aria-label={words.label(track.title)}
      style={{ ...style, width: WIDTH }}
      data-leaving={leaving || undefined}
      className="drop-in fixed z-50 rounded-2xl border border-line bg-panel p-1.5 shadow-[0_18px_40px_-16px_var(--color-shadow)] phone:overflow-y-auto phone:overscroll-contain"
    >
      {like && (
        <Item icon={Heart} onClick={done(like.toggle)}>
          {like.liked ? t.library.tile.unlike : t.library.tile.like}
        </Item>
      )}
      {own ? (
        <>
          <Item icon={ListStart} onClick={done(() => usePlayer.getState().playNext(track, source))}>
            {words.playNext}
          </Item>
          <Item icon={ListPlus} onClick={() => setPicking(true)}>
            {words.addToPlaylist}
          </Item>
          {inMine && (
            <Item icon={ListMinus} onClick={done(() => removeTrack(client, inMine, track))}>
              {t.playlists.tracks.remove}
            </Item>
          )}
          <Item icon={PencilLine} onClick={done(() => useLocalEditor.getState().open(track))}>
            {t.local.edit.menu}
          </Item>
          <Item
            icon={FileX2}
            onClick={done(() => {
              void removeLocalFiles([track.id]).then(() => {
                void client.invalidateQueries({ queryKey: LOCAL_KEY });
                usePlayer.getState().say(words.removedOwn(track.title));
              });
            })}
          >
            {words.removeOwn}
          </Item>
        </>
      ) : (
        <>
          <Item icon={AudioLines} onClick={done(() => open.track(track))}>
            {words.openTrack}
          </Item>
          <Item icon={ListStart} onClick={done(() => usePlayer.getState().playNext(track, source))}>
            {words.playNext}
          </Item>
          <Item icon={ListPlus} onClick={() => setPicking(true)}>
            {words.addToPlaylist}
          </Item>
          {later ? (
            <Item icon={ClockFading} onClick={done(() => useLater.getState().remove(track.id))}>
              {t.later.remove}
            </Item>
          ) : (
            <Item icon={Clock} onClick={done(() => useLater.getState().add(track))}>
              {t.later.add}
            </Item>
          )}
          {inMine && (
            <Item icon={ListMinus} onClick={done(() => removeTrack(client, inMine, track))}>
              {t.playlists.tracks.remove}
            </Item>
          )}
          {download.kind === "saved" ? (
            <Item icon={Trash2} onClick={done(() => forgetCopies([track]))}>
              {words.deleteDownload}
            </Item>
          ) : download.kind === "running" || download.kind === "queued" ? (
            <Item icon={Pause} onClick={done(() => pauseTrack(track.id))}>
              {download.kind === "running"
                ? words.pauseRunning(Math.round(download.progress * 100))
                : words.pauseQueued}
            </Item>
          ) : download.kind === "paused" ||
            (download.kind === "failed" && canRetry(download.reason)) ? (
            <Item icon={ArrowDownToLine} onClick={done(() => resumeTrack(track.id))}>
              {download.kind === "paused" ? words.resume : words.again}
            </Item>
          ) : (
            <Item
              icon={ArrowDownToLine}
              disabled={never !== null || download.kind === "failed"}
              onClick={done(() => void saveTracks([track]))}
            >
              {never ?? words.download}
            </Item>
          )}
          {download.kind !== "none" && download.kind !== "saved" && (
            <Item icon={CircleX} onClick={done(() => cancelTrack(track.id))}>
              {words.cancel}
            </Item>
          )}
          {name.fixable && (
            <Item
              icon={name.fixed ? Undo2 : WandSparkles}
              onClick={done(() => useNames.getState().setUploaded(track.id, name.fixed))}
            >
              {name.fixed ? words.asUploaded : words.realName}
            </Item>
          )}
          <Item icon={Waves} onClick={done(() => playMixFrom(track))}>
            {words.fromTrack}
          </Item>
          <Item icon={Radio} onClick={done(() => void playRadio(track))}>
            {words.radio}
          </Item>
          <Item
            icon={UserRound}
            disabled={!artist}
            onClick={done(() => {
              if (artist) open.artist(artist);
            })}
          >
            {words.toArtist}
          </Item>
          <Item
            icon={LinkIcon}
            disabled={!track.permalinkUrl}
            onClick={done(() => {
              if (!track.permalinkUrl) return;
              copyOrShareLink(track.permalinkUrl, {
                copied: () => say(words.copied),
                failed: () => say(t.library.copyFailed),
              });
            })}
          >
            {linkWord(t.library.copyLink)}
          </Item>
          <Item
            icon={ExternalLink}
            disabled={!track.permalinkUrl}
            onClick={done(() => openOnSoundCloud(track.permalinkUrl))}
          >
            {t.shell.openOnSoundCloud}
          </Item>
        </>
      )}
    </div>,
    document.body,
  );
}
