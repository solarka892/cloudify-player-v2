import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  AudioWaveform,
  FolderOpen,
  HardDrive,
  type LucideIcon,
  MicVocal,
  Music,
  NotebookText,
  WifiOff,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { create } from "zustand";
import { forgetLyrics } from "@/api/lyrics";
import { forgetMirror } from "@/api/mirror";
import { forgetSounds } from "@/api/sound";
import { revealDataFolder, storageSummary } from "@/api/storage";
import { forgetCopies, useSavedTracks } from "@/features/downloads/store";
import { usePlayer } from "@/features/player/store";
import { formatBytes, formatCount, plural } from "@/ui/format";

// «Хранилище»: everything Cloudify keeps on this computer, how much room each
// part takes, and a way to let each go. It drops from the account menu in the
// floating panels' material; nothing here ever leaves the computer.

export const useStorage = create<{ open: boolean; show: (open: boolean) => void }>()((set) => ({
  open: false,
  show: (open) => set({ open }),
}));

const SUMMARY = ["storage", "summary"] as const;
const TRACKS = ["трек", "трека", "треков"] as const;

export function StoragePanel() {
  const open = useStorage((s) => s.open);
  return open ? <Panel /> : null;
}

function Row({
  icon: Icon,
  name,
  line,
  action,
}: {
  icon: LucideIcon;
  name: string;
  line: string;
  action?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 rounded-xl px-2 py-2.5">
      <span className="grid size-[34px] shrink-0 place-content-center rounded-[10px] bg-tint/[0.07] text-fg-muted">
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block font-extrabold text-[14px]">{name}</b>
        <span className="block font-bold text-[12.5px] text-fg-faint leading-snug">{line}</span>
      </span>
      {action}
    </li>
  );
}

const erase =
  "shrink-0 rounded-full bg-tint/[0.08] px-3 py-1.5 font-bold text-[12.5px] text-fg-muted transition-colors hover:bg-tint/[0.14] hover:text-fg disabled:opacity-40";

function Panel() {
  const box = useRef<HTMLElement>(null);
  const client = useQueryClient();
  const summary = useQuery({ queryKey: SUMMARY, queryFn: storageSummary, staleTime: 0 });
  const saved = useSavedTracks();
  const say = usePlayer((s) => s.say);
  const close = () => useStorage.getState().show(false);
  const refresh = () => void client.invalidateQueries({ queryKey: SUMMARY });

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) useStorage.getState().show(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") useStorage.getState().show(false);
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey);
    box.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const s = summary.data;
  const forget = (what: () => Promise<number>, words: string) => () =>
    void what()
      .then(() => {
        say(words);
        refresh();
      })
      .catch(() => say("Не получилось стереть: папка приложения не открылась"));

  return (
    <section
      ref={box}
      role="dialog"
      aria-label="Хранилище"
      tabIndex={-1}
      className="drop-in fixed top-[68px] right-7 z-[44] w-[min(440px,calc(100vw-32px))] rounded-[22px] border border-line bg-panel p-4 shadow-[0_18px_40px_-16px_var(--color-shadow)] outline-none"
    >
      <header className="flex items-center gap-3 px-2 pb-1">
        <h2 className="font-bold font-display text-[19px] leading-none tracking-[-0.02em]">
          Хранилище
        </h2>
        <button
          type="button"
          onClick={close}
          aria-label="Закрыть"
          className="ml-auto grid size-8 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      <p className="px-2 pb-2 font-bold text-[12.5px] text-fg-faint">
        Всё это лежит только на этом компьютере и никуда не отправляется
        {s ? ` · всего ${formatBytes(s.totalBytes)}` : ""}.
      </p>
      {summary.isPending ? (
        <div aria-hidden="true" className="space-y-2 p-2">
          {["a", "b", "c", "d"].map((key) => (
            <span key={key} className="block h-12 rounded-xl bg-tint/[0.05]" />
          ))}
        </div>
      ) : !s ? (
        <p className="p-2 font-bold text-[13.5px] text-fg-muted">
          Хранилище не открылось — приложение не смогло прочитать свою папку.
        </p>
      ) : (
        <ul>
          <Row
            icon={ArrowDownToLine}
            name="Скачанные треки"
            line={
              s.downloads.count > 0
                ? `${formatCount(s.downloads.count)} ${plural(s.downloads.count, TRACKS)} · ${formatBytes(s.downloads.bytes)}`
                : "Пока ничего не скачано"
            }
            action={
              <button
                type="button"
                disabled={saved.length === 0}
                onClick={() => {
                  forgetCopies(saved.map((one) => one.track));
                  close();
                }}
                className={erase}
              >
                Удалить все
              </button>
            }
          />
          <Row
            icon={Music}
            name="Свои файлы"
            line={
              s.ownFiles > 0
                ? `${formatCount(s.ownFiles)} в библиотеке · сами файлы лежат там, где лежали`
                : "Своих файлов в библиотеке нет"
            }
          />
          <Row
            icon={WifiOff}
            name="Библиотека без сети"
            line={
              s.mirror.count > 0
                ? `Лайки, плейлисты и подписки — ${formatBytes(s.mirror.bytes)}; с сетью обновляются сами`
                : "Сохранится, как только библиотека загрузится целиком"
            }
            action={
              <button
                type="button"
                disabled={s.mirror.count === 0}
                onClick={forget(
                  forgetMirror,
                  "Сохранённая библиотека стёрта — с сетью она загрузится заново",
                )}
                className={erase}
              >
                Стереть
              </button>
            }
          />
          <Row
            icon={AudioWaveform}
            name="Как звучат треки"
            line={
              s.sounds > 0
                ? `Измерено ${formatCount(s.sounds)} ${plural(s.sounds, TRACKS)}: громкость, темп, энергия`
                : "Пока ничего не измерено"
            }
            action={
              <button
                type="button"
                disabled={s.sounds === 0}
                onClick={forget(
                  forgetSounds,
                  "Измерения стёрты — треки измерятся заново, когда заиграют",
                )}
                className={erase}
              >
                Стереть
              </button>
            }
          />
          <Row
            icon={MicVocal}
            name="Тексты песен"
            line={
              s.lyricsAsked > 0
                ? `Нашлось ${formatCount(s.lyricsFound)} из ${formatCount(s.lyricsAsked)} спрошенных`
                : "Пока ни одного не спрошено"
            }
            action={
              <button
                type="button"
                disabled={s.lyricsAsked === 0}
                onClick={forget(forgetLyrics, "Тексты стёрты — найдутся снова, когда откроешь их")}
                className={erase}
              >
                Стереть
              </button>
            }
          />
          <Row
            icon={NotebookText}
            name="Дневник"
            line={
              s.diaryPlays === null
                ? "Дневник не читается"
                : `${formatCount(s.diaryPlays)} прослушиваний · стереть его можно в самом «Дневнике»`
            }
          />
          <Row
            icon={HardDrive}
            name="Папка приложения"
            line={s.folder}
            action={
              <button type="button" onClick={() => void revealDataFolder()} className={erase}>
                <FolderOpen className="mr-1 inline size-3.5" aria-hidden="true" />
                Показать
              </button>
            }
          />
        </ul>
      )}
    </section>
  );
}
