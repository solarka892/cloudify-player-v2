import { MicVocal, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef } from "react";
import { ApiError } from "@/api/invoke";
import type { Track } from "@/api/types";
import { lineAt } from "@/features/lyrics/lrc";
import { type LyricsView, useLyrics } from "@/features/lyrics/useLyrics";
import { useShownName } from "@/features/names/store";
import { usePanels } from "@/features/player/panels";
import { currentTrack, usePlayer } from "@/features/player/store";
import { describeError } from "@/ui/errors";

// «Текст»: the playing song's words, rising out of the lyrics round like the
// queue does. Synced lyrics follow the song: the line being sung is white
// and large, the rest stay quiet, and the list keeps the sung line in the
// middle; a press on a line plays from there.

export function LyricsSheet() {
  const open = usePanels((s) => s.lyrics && !s.keys);
  const track = usePlayer(currentTrack);
  return open ? <Sheet track={track} /> : null;
}

function Sheet({ track }: { track: Track | null }) {
  const box = useRef<HTMLElement>(null);
  const close = () => usePanels.getState().showLyrics(false);
  const view = useLyrics(track);

  // Outside presses close it; the player bar does not count.
  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || box.current?.contains(target)) return;
      if (target.closest("[data-player-bar], [role='menu'], [data-keys-help]")) return;
      usePanels.getState().showLyrics(false);
    };
    window.addEventListener("pointerdown", onPointer, true);
    return () => window.removeEventListener("pointerdown", onPointer, true);
  }, []);

  // It takes the focus when it opens and gives it back when it closes.
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = box.current;
    node?.focus({ preventScroll: true });
    return () => {
      const here = document.activeElement;
      if (here === document.body || (node && here && node.contains(here))) {
        before?.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <section
      ref={box}
      id="lyrics-sheet"
      role="dialog"
      aria-label="Текст песни"
      tabIndex={-1}
      className="sheet-rise fixed right-4 bottom-24 z-40 flex h-[min(660px,calc(100vh-180px))] w-[min(430px,calc(100vw-32px))] flex-col rounded-[22px] border border-line bg-panel shadow-[0_18px_40px_-16px_rgb(0_0_0/0.8)] outline-none"
    >
      <header className="flex items-start gap-3 px-5 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-bold font-display text-[19px] leading-none tracking-[-0.02em]">
            Текст
          </h2>
          {track && <Heading track={track} view={view} />}
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Закрыть"
          title="Закрыть (L)"
          className="grid size-8 shrink-0 place-content-center rounded-full text-fg-muted transition-colors hover:bg-white/[0.08] hover:text-fg"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      {!track ? (
        <Quiet title="Ничего не играет" text="Включи песню — её текст появится здесь." />
      ) : (
        <Body view={view} />
      )}
    </section>
  );
}

function Heading({ track, view }: { track: Track; view: LyricsView }) {
  const name = useShownName(track);
  const kind =
    view.kind === "synced"
      ? "в такт песне"
      : view.kind === "plain"
        ? view.offTime
          ? "без подсветки: эта версия другой длины"
          : "без подсветки: LRCLIB знает только слова"
        : null;
  return (
    <p className="mt-1.5 truncate font-bold text-[12.5px] text-fg-faint" title={name.title}>
      {name.artist} — {name.title}
      {kind ? ` · ${kind}` : ""}
    </p>
  );
}

function Quiet({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid flex-1 place-content-center px-8 pb-10 text-center">
      <MicVocal className="mx-auto mb-3 size-7 text-fg-faint" aria-hidden="true" />
      <b className="block font-extrabold text-[15px]">{title}</b>
      <p className="mt-1.5 max-w-[34ch] font-semibold text-[13.5px] text-fg-muted leading-snug">
        {text}
      </p>
    </div>
  );
}

function Body({ view }: { view: LyricsView }) {
  switch (view.kind) {
    case "loading":
      return (
        <div aria-hidden="true" className="flex flex-1 flex-col gap-3 px-5 pt-2">
          {["w-3/4", "w-1/2", "w-2/3", "w-3/5", "w-1/2", "w-2/3"].map((width, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: still shapes in a fixed order
            <span key={i} className={`h-5 rounded-md bg-white/[0.06] ${width}`} />
          ))}
        </div>
      );
    case "none":
      return (
        <Quiet
          title="Текста нет"
          text={`В LRCLIB нет слов этой песни. Искал «${view.asked}» — по настоящему имени, без «премьер» и «[HQ]».`}
        />
      );
    case "instrumental":
      return <Quiet title="Это инструментал" text="У этой песни нет слов — только музыка." />;
    case "error":
      return (
        <Quiet
          title={ApiError.from(view.error).kind === "network" ? "Нет сети" : "LRCLIB не ответил"}
          text={`${describeError(view.error)} Текст поищется снова, когда откроешь его в следующий раз.`}
        />
      );
    case "plain":
      return (
        <div className="lyrics-fade flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-10">
          {view.lines
            .map((text, place) => ({ id: `${place}:${text}`, text }))
            .map(({ id, text: line }) => (
              <p
                key={id}
                className={`font-bold text-[16px] leading-[1.55] ${line ? "text-fg" : "h-4"}`}
              >
                {line}
              </p>
            ))}
          <Source />
        </div>
      );
    case "synced":
      return <Synced lines={view.lines} />;
  }
}

export function Source() {
  return (
    <p className="mt-6 font-bold text-[12px] text-fg-faint">
      Текст — LRCLIB, открытая база текстов
    </p>
  );
}

/** The lines in time: the sung one bright and in the middle, a press plays from a line. */
export function Synced({
  lines,
  big = false,
}: {
  lines: readonly { at: number; text: string }[];
  /** The full-screen player's size: the sung line at 34 px. */
  big?: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  const now = usePlayer((s) => lineAt(lines, s.position + 0.15));
  const seek = usePlayer((s) => s.seek);
  const pointing = useRef(0);

  useLayoutEffect(() => {
    const node = list.current;
    const line = node?.querySelector<HTMLElement>(`[data-line="${Math.max(0, now)}"]`);
    if (!node || !line) return;
    // While the pointer reads ahead, the list stays where it was put.
    if (Date.now() - pointing.current < 2500) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollTo({
      top: line.offsetTop - node.clientHeight / 2 + line.clientHeight / 2,
      behavior: still ? "auto" : "smooth",
    });
  }, [now]);

  return (
    <div
      ref={list}
      onWheel={() => {
        pointing.current = Date.now();
      }}
      className="lyrics-fade relative flex-1 overflow-y-auto overscroll-contain px-3 pt-[30%] pb-[45%]"
    >
      {lines
        .map((line, place) => ({ ...line, place, id: `${place}:${line.at}` }))
        .map((line) => {
          const i = line.place;
          const sung = i === now;
          const past = i < now;
          return (
            <button
              key={line.id}
              type="button"
              data-line={i}
              onClick={() => seek(line.at)}
              title="Слушать отсюда"
              className={`block w-full rounded-xl px-2 py-1.5 text-left font-extrabold leading-snug transition-[color,font-size,opacity] duration-300 hover:bg-white/[0.05] motion-reduce:transition-none ${
                sung
                  ? big
                    ? "text-[34px] text-white"
                    : "text-[21px] text-fg"
                  : past
                    ? big
                      ? "text-[26px] text-white/35"
                      : "text-[17px] text-fg-faint"
                    : big
                      ? "text-[26px] text-white/60"
                      : "text-[17px] text-fg-muted"
              }`}
            >
              {line.text || "♪"}
            </button>
          );
        })}
      <div className="px-2">
        <Source />
      </div>
    </div>
  );
}
