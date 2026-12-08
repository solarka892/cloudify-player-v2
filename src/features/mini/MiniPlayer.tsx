import { emitTo, listen } from "@tauri-apps/api/event";
import {
  Heart,
  LoaderCircle,
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  COMMAND_EVENT,
  type MiniCommand,
  type MiniState,
  miniBack,
  miniClose,
  READY_EVENT,
  STATE_EVENT,
} from "@/api/mini";
import { useT } from "@/i18n";
import { useLang } from "@/i18n/lang";
import { Artwork } from "@/ui/Artwork";

// The mini player's window: what plays, the transport, the heart and a thin
// line of how far it has played, floating above every other window. It only
// shows what the main window tells it (`features/mini/link.ts`) and sends its
// presses back there; it never plays or asks SoundCloud anything itself.

/** Sends a press to the main window, where the music is. */
function press(command: MiniCommand) {
  void emitTo("main", COMMAND_EVENT, command).catch(() => {});
}

/** The page takes the main window's theme, language and light. */
function dress(state: MiniState) {
  const root = document.documentElement;
  root.dataset.theme = state.theme;
  root.lang = state.lang;
  if (useLang.getState().lang !== state.lang) useLang.setState({ lang: state.lang });
  if (state.glow) {
    for (const [i, colour] of state.glow.entries())
      root.style.setProperty(`--glow-${i + 1}`, colour);
  }
}

/** The state the main window last sent, and when it came. */
function useMirror(): { state: MiniState | null; at: number } {
  const [got, setGot] = useState<{ state: MiniState | null; at: number }>({ state: null, at: 0 });
  useEffect(() => {
    let gone = false;
    let off: (() => void) | null = null;
    void listen<MiniState>(STATE_EVENT, ({ payload }) => {
      dress(payload);
      setGot({ state: payload, at: performance.now() });
    }).then((unlisten) => {
      if (gone) {
        unlisten();
        return;
      }
      off = unlisten;
      // Listening now: the main window sends everything.
      void emitTo("main", READY_EVENT).catch(() => {});
    });
    return () => {
      gone = true;
      off?.();
    };
  }, []);
  return got;
}

/** The position counted on between the main window's reports, four times a second. */
function usePosition(state: MiniState | null, at: number): number {
  const [now, setNow] = useState(() => performance.now());
  const running = Boolean(state?.playing && !state.buffering);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(performance.now()), 250);
    return () => clearInterval(timer);
  }, [running]);
  if (!state) return 0;
  const since = running ? Math.max(0, now - at) / 1000 : 0;
  // Never more than a second and a half past the last report: a stalled stream does not run on.
  return Math.min(state.position + Math.min(since, 1.5), state.duration || Infinity);
}

const round =
  "grid size-8 shrink-0 place-content-center rounded-full text-fg-muted transition-colors duration-150 hover:text-fg disabled:cursor-default disabled:opacity-40 disabled:hover:text-fg-muted";
const corner =
  "grid size-6 shrink-0 place-content-center rounded-full text-fg-faint transition-colors duration-150 hover:bg-tint/10 hover:text-fg";

export function MiniPlayer() {
  const t = useT();
  const words = t.player.controls;
  const mini = t.player.mini;
  const { state, at } = useMirror();
  const position = usePosition(state, at);
  const track = state?.track ?? null;
  const duration = state?.duration ?? 0;
  const done = track && duration > 0 ? Math.min(100, (position / duration) * 100) : 0;

  // Space plays or pauses here too, unless a button reached with the keyboard takes it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("button")?.matches(":focus-visible")) return;
      event.preventDefault();
      press("toggle");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    // The whole body drags the window; the buttons are its only holes.
    <main
      data-tauri-drag-region
      aria-label={mini.title}
      className="group/mini relative grid h-full grid-cols-[68px_minmax(0,1fr)] items-center gap-3 overflow-hidden rounded-[22px] border border-line bg-dock pr-2.5 pl-3.5"
    >
      {/* The cover's light, faint behind everything: the same colours as the big window's. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120px_90px_at_12%_50%,color-mix(in_srgb,var(--glow-1)_32%,transparent),transparent),radial-gradient(220px_120px_at_100%_0%,color-mix(in_srgb,var(--glow-2)_18%,transparent),transparent)]"
      />
      <button
        type="button"
        onClick={() => void miniBack()}
        aria-label={mini.back}
        title={mini.back}
        className="relative size-[68px] overflow-hidden rounded-[14px]"
      >
        <Artwork
          url={track?.artwork ?? null}
          size={300}
          eager
          className="size-[68px] rounded-[14px]"
        />
      </button>

      <div data-tauri-drag-region className="relative min-w-0">
        <div data-tauri-drag-region className="flex items-start gap-1">
          {/* A new track's words come in softly. */}
          <div data-tauri-drag-region key={track?.id ?? "none"} className="text-in min-w-0 flex-1">
            <b
              data-tauri-drag-region
              className="block truncate font-extrabold text-[14px] leading-[19px]"
              title={track?.title}
            >
              {track ? track.title : state ? words.nothing : " "}
            </b>
            <span
              data-tauri-drag-region
              className="block truncate font-bold text-[12.5px] text-fg-muted leading-[17px]"
              title={track?.artist}
            >
              {track ? track.artist : state ? mini.empty : " "}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void miniBack()}
            aria-label={mini.back}
            title={mini.back}
            className={corner}
          >
            <Maximize2 className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void miniClose()}
            aria-label={mini.close}
            title={mini.close}
            className={corner}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div data-tauri-drag-region className="mt-1.5 flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => press("previous")}
            disabled={!track}
            aria-label={words.previous}
            title={words.previous}
            className={round}
          >
            <SkipBack className="size-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => press("toggle")}
            disabled={!track}
            aria-label={state?.playing ? words.pause : words.play}
            title={state?.playing ? words.pause : words.play}
            className="mx-0.5 grid size-[34px] shrink-0 place-content-center rounded-full bg-pill text-ink transition-transform duration-150 hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100"
          >
            {state?.playing && state.buffering ? (
              <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
            ) : state?.playing ? (
              <Pause className="size-4 fill-current stroke-none" aria-hidden="true" />
            ) : (
              <Play className="size-4 translate-x-px fill-current stroke-none" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => press("next")}
            disabled={!track || !state?.canNext}
            aria-label={words.next}
            title={words.next}
            className={round}
          >
            <SkipForward className="size-[18px]" aria-hidden="true" />
          </button>
          <span data-tauri-drag-region className="h-8 flex-1" />
          <button
            type="button"
            onClick={() => press("like")}
            disabled={!track}
            aria-pressed={Boolean(state?.liked)}
            aria-label={state?.liked ? words.unlike : words.like}
            title={state?.liked ? words.unlike : words.like}
            className={round}
          >
            <Heart
              className={`size-[18px] ${state?.liked ? "fill-glow-1 text-glow-1" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* How far it has played: a thin line along the bottom, in the cover's colours. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-tint/[0.08]"
      >
        <span
          className="block h-full rounded-r-full bg-linear-to-r from-glow-1 to-glow-2 transition-[width] duration-250 ease-linear motion-reduce:transition-none"
          style={{ width: `${done}%` }}
        />
      </span>
    </main>
  );
}
