import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  AudioLines,
  CircleX,
  FileX2,
  Link,
  ListPlus,
  ListStart,
  type LucideIcon,
  Pause,
  Radio,
  Trash2,
  Undo2,
  UserRound,
  WandSparkles,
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
import { useOpener } from "@/features/library/nav";
import { playRadio } from "@/features/library/play";
import { LOCAL_KEY } from "@/features/local/LocalFilesView";
import { useNames, useShownName } from "@/features/names/store";
import { type QueueSource, usePlayer } from "@/features/player/store";
import { AddToPlaylistPanel } from "@/features/playlists/PlaylistPanels";

const WIDTH = 240;
/** The menu's height with its items, to decide whether it opens up or down. */
const HEIGHT = 392;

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
 * it next, put it in a playlist, its radio, its artist, its link. Floats over the page and closes on Escape, a
 * click elsewhere or any scroll.
 */
export function TrackMenu({
  track,
  anchor,
  source,
  onClose,
}: {
  track: Track;
  /** The «…» button it opens from. */
  anchor: HTMLElement;
  source: QueueSource;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const open = useOpener();
  const say = usePlayer((s) => s.say);
  // «Добавить в плейлист…» turns the menu into the list of your playlists.
  const [picking, setPicking] = useState(false);
  const download = useDownloadState(track.id);
  const never = neverSaved(track);
  const name = useShownName(track);
  const own = isLocal(track);
  const client = useQueryClient();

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
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onClose);
    document.addEventListener("scroll", onClose, true);
    box.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onClose);
      document.removeEventListener("scroll", onClose, true);
    };
  }, [anchor, onClose, picking]);

  if (picking) return <AddToPlaylistPanel anchor={anchor} track={track} onClose={onClose} />;

  const rect = anchor.getBoundingClientRect();
  const left = Math.min(window.innerWidth - WIDTH - 12, Math.max(12, rect.right - WIDTH));
  // Below the button when it fits above the player bar, otherwise above it.
  const style =
    rect.bottom + 8 + HEIGHT < window.innerHeight - 84
      ? { left, top: rect.bottom + 8 }
      : { left, bottom: window.innerHeight - rect.top + 8 };

  const artist = track.user;
  const done = (then: () => void) => () => {
    then();
    onClose();
  };

  return createPortal(
    <div
      ref={box}
      role="menu"
      aria-label={`Действия с треком ${track.title}`}
      style={{ ...style, width: WIDTH }}
      className="fixed z-50 rounded-2xl border border-line bg-panel p-1.5 shadow-[0_18px_40px_-16px_var(--color-shadow)]"
    >
      {own ? (
        <>
          <Item icon={ListStart} onClick={done(() => usePlayer.getState().playNext(track, source))}>
            Играть следующим
          </Item>
          <Item
            icon={FileX2}
            onClick={done(() => {
              void removeLocalFiles([track.id]).then(() => {
                void client.invalidateQueries({ queryKey: LOCAL_KEY });
                usePlayer
                  .getState()
                  .say(`Убрал «${track.title}» из своих файлов — сам файл на месте`);
              });
            })}
          >
            Убрать из «Своих файлов»
          </Item>
        </>
      ) : (
        <>
          <Item icon={AudioLines} onClick={done(() => open.track(track))}>
            Открыть трек
          </Item>
          <Item icon={ListStart} onClick={done(() => usePlayer.getState().playNext(track, source))}>
            Играть следующим
          </Item>
          <Item icon={ListPlus} onClick={() => setPicking(true)}>
            Добавить в плейлист…
          </Item>
          {download.kind === "saved" ? (
            <Item icon={Trash2} onClick={done(() => forgetCopies([track]))}>
              Удалить скачанное
            </Item>
          ) : download.kind === "running" || download.kind === "queued" ? (
            <Item icon={Pause} onClick={done(() => pauseTrack(track.id))}>
              {download.kind === "running"
                ? `Пауза · скачано ${Math.round(download.progress * 100)} %`
                : "Пауза · ждёт очереди"}
            </Item>
          ) : download.kind === "paused" ||
            (download.kind === "failed" && canRetry(download.reason)) ? (
            <Item icon={ArrowDownToLine} onClick={done(() => resumeTrack(track.id))}>
              {download.kind === "paused" ? "Продолжить загрузку" : "Скачать снова"}
            </Item>
          ) : (
            <Item
              icon={ArrowDownToLine}
              disabled={never !== null || download.kind === "failed"}
              onClick={done(() => void saveTracks([track]))}
            >
              {never ?? "Скачать"}
            </Item>
          )}
          {download.kind !== "none" && download.kind !== "saved" && (
            <Item icon={CircleX} onClick={done(() => cancelTrack(track.id))}>
              Отменить загрузку
            </Item>
          )}
          {name.fixable && (
            <Item
              icon={name.fixed ? Undo2 : WandSparkles}
              onClick={done(() => useNames.getState().setUploaded(track.id, name.fixed))}
            >
              {name.fixed ? "Как загружено" : "Настоящее имя"}
            </Item>
          )}
          <Item icon={Radio} onClick={done(() => void playRadio(track))}>
            Радио по треку
          </Item>
          <Item
            icon={UserRound}
            disabled={!artist}
            onClick={done(() => {
              if (artist) open.artist(artist);
            })}
          >
            Перейти к артисту
          </Item>
          <Item
            icon={Link}
            disabled={!track.permalinkUrl}
            onClick={done(() => {
              if (!track.permalinkUrl) return;
              navigator.clipboard.writeText(track.permalinkUrl).then(
                () => say("Ссылка на трек скопирована"),
                () => say("Не получилось скопировать ссылку"),
              );
            })}
          >
            Скопировать ссылку
          </Item>
        </>
      )}
    </div>,
    document.body,
  );
}
