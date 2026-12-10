import { MicVocal, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef } from "react";
import { ApiError } from "@/api/invoke";
import type { Track } from "@/api/types";
import { ByEar } from "@/features/ai/ByEar";
import { lineAt } from "@/features/lyrics/lrc";
import { STEP, useLyricsShift } from "@/features/lyrics/shift";
import { type LyricsView, useLyrics } from "@/features/lyrics/useLyrics";
import { useShownName } from "@/features/names/store";
import { usePanels } from "@/features/player/panels";
import { currentTrack, usePlayer } from "@/features/player/store";
import { locale, useT } from "@/i18n";
import { describeError } from "@/ui/errors";
import { stillMotion } from "@/ui/motion";
import { Presence } from "@/ui/presence";

// «Текст»: the playing song's words, rising out of the lyrics round like the
// queue does. Synced lyrics follow the song: the line being sung is white
// and large, the rest stay quiet, and the list keeps the sung line in the
// middle; a press on a line plays from there.

export function LyricsSheet() {
  const open = usePanels((s) => s.lyrics && !s.keys);
  const track = usePlayer(currentTrack);
  return (
    <Presence show={open}>
      <Sheet track={track} />
    </Presence>
  );
}

function Sheet({ track }: { track: Track | null }) {
  const t = useT();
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
      aria-label={t.lyrics.name}
      tabIndex={-1}
      // On a phone it is a sheet across the width, from the mini player up to the top bar.
      className="sheet-rise fixed right-4 bottom-24 z-40 flex h-[min(660px,calc(100vh-180px))] w-[min(430px,calc(100vw-32px))] flex-col rounded-[22px] border border-line bg-panel shadow-[0_18px_40px_-16px_var(--color-shadow)] outline-none phone:inset-x-0 phone:bottom-[var(--phone-dock)] phone:h-[calc(100dvh-var(--phone-top)-var(--phone-dock)-8px)] phone:w-auto phone:rounded-b-none phone:border-b-0"
    >
      <header className="flex items-start gap-3 px-5 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-bold font-display text-[19px] leading-none tracking-[-0.02em]">
            {t.lyrics.title}
          </h2>
          {track && <Heading track={track} view={view} />}
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={t.common.close}
          title={t.lyrics.closeHint}
          className="grid size-8 shrink-0 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      {!track ? (
        <Quiet title={t.player.controls.nothing} text={t.lyrics.nothingHint} />
      ) : view.kind === "none" ? (
        // LRCLIB has nothing: the words may still be heard (by an AI, on a press).
        <ByEar
          key={track.id}
          track={track}
          none={{ title: t.lyrics.none, text: t.lyrics.noneHint(view.asked) }}
        />
      ) : (
        <>
          {view.kind === "synced" && <FitBar view={view} />}
          <Body view={view} />
        </>
      )}
    </section>
  );
}

function Heading({ track, view }: { track: Track; view: LyricsView }) {
  const t = useT();
  const name = useShownName(track);
  const kind =
    view.kind === "synced"
      ? view.stretched
        ? t.lyrics.stretched(number(view.stretched))
        : t.lyrics.synced
      : view.kind === "plain"
        ? view.offTime
          ? t.lyrics.plainOffTime
          : t.lyrics.plainOnly
        : null;
  return (
    <p className="mt-1.5 truncate font-bold text-[12.5px] text-fg-faint" title={name.title}>
      {name.artist} — {name.title}
      {kind ? ` · ${kind}` : ""}
    </p>
  );
}

const number = (value: number) =>
  new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(value);

/**
 * «Не в такт?»: the lines can be moved by hand, half a second at a time. A
 * «slowed» upload is rarely wrong in just one way, and what is set is kept for
 * the track.
 */
export function FitBar({
  view,
  compact = false,
}: {
  view: Extract<LyricsView, { kind: "synced" }>;
  /** The full-screen player's size: smaller, with no side inset. */
  compact?: boolean;
}) {
  const t = useT();
  const nudge = useLyricsShift((s) => s.nudge);
  const reset = useLyricsShift((s) => s.reset);
  const id = view.trackId;
  const signed = new Intl.NumberFormat(locale(), {
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  }).format(view.shift);
  const button =
    "rounded-full px-3 py-1 font-bold text-[12.5px] text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg";
  return (
    <div className={`flex flex-wrap items-center gap-1 ${compact ? "pb-2" : "px-4 pb-1"}`}>
      <span className="mr-1 px-1 font-bold text-[12.5px] text-fg-faint">{t.lyrics.offBeat}</span>
      <button
        type="button"
        onClick={() => nudge(id, -STEP)}
        title={t.lyrics.earlierHint}
        className={button}
      >
        {t.lyrics.earlier}
      </button>
      <button
        type="button"
        onClick={() => nudge(id, STEP)}
        title={t.lyrics.laterHint}
        className={button}
      >
        {t.lyrics.later}
      </button>
      {view.shift !== 0 && (
        <>
          <span className="px-1 font-bold text-[12.5px] text-fg tabular-nums">
            {t.lyrics.shifted(signed)}
          </span>
          <button
            type="button"
            onClick={() => reset(id)}
            title={t.lyrics.unshiftHint}
            className={button}
          >
            {t.lyrics.unshift}
          </button>
        </>
      )}
    </div>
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

/**
 * The words in every state: still shapes while they come, a quiet note when
 * there are none, the lines (in time when they can be). `big` is the
 * full-screen player's size, where a phone shows them in place of the cover.
 */
export function Body({ view, big = false }: { view: LyricsView; big?: boolean }) {
  const t = useT();
  switch (view.kind) {
    case "loading":
      return (
        <div aria-hidden="true" className="flex flex-1 flex-col gap-3 px-5 pt-2">
          {["w-3/4", "w-1/2", "w-2/3", "w-3/5", "w-1/2", "w-2/3"].map((width, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: still shapes in a fixed order
            <span key={i} className={`h-5 rounded-md bg-tint/[0.06] ${width}`} />
          ))}
        </div>
      );
    case "none":
      return <Quiet title={t.lyrics.none} text={t.lyrics.noneHint(view.asked)} />;
    case "instrumental":
      return <Quiet title={t.lyrics.instrumental} text={t.lyrics.instrumentalHint} />;
    case "error":
      return (
        <Quiet
          title={
            ApiError.from(view.error).kind === "network" ? t.lyrics.offline : t.lyrics.noAnswer
          }
          text={t.lyrics.retryLater(describeError(view.error))}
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
      return <Synced lines={view.lines} big={big} />;
  }
}

export function Source() {
  const t = useT();
  return <p className="mt-6 font-bold text-[12px] text-fg-faint">{t.lyrics.source}</p>;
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
  const t = useT();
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
    const still = stillMotion();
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
      // A finger reading ahead holds the list too.
      onTouchMove={() => {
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
              title={t.lyrics.playFrom}
              // One size for every line, so a line breaks where it did before its turn; the
              // line being sung only grows (a scale, not a bigger font) and lights up.
              className={`block w-full origin-left rounded-xl px-2 py-1 text-left font-extrabold leading-snug transition-[color,transform] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-tint/[0.05] motion-reduce:transition-none ${
                big ? "text-[32px] phone:text-[25px]" : "text-[20px]"
              } ${
                sung
                  ? "scale-100 text-fg"
                  : past
                    ? `scale-[0.82] ${big ? "text-tint/35" : "text-fg-faint"}`
                    : `scale-[0.82] ${big ? "text-tint/60" : "text-fg-muted"}`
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
