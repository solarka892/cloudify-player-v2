import { useQuery } from "@tanstack/react-query";
import { Play, Square, Wand2 } from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { isTauri } from "@/api/app";
import { type LocalSound, localTrackUrl } from "@/api/localFiles";
import { usePlayer } from "@/features/player/store";
import { useLocalOutline } from "@/features/player/useLoudness";
import {
  clock,
  envelopeAt,
  isPlain,
  MIN_LENGTH,
  normalGain,
  PLAIN,
  readClock,
  saneCut,
} from "@/features/sound/cut";
import { dbToGain, measured } from "@/features/sound/graph";
import { useT } from "@/i18n";
import { StepSlider } from "@/ui/StepSlider";

// «Звук» in the edit panel: where an own file starts and ends (on its
// waveform, with two handles, and as exact times), its fades and its
// loudness. Nothing touches the file: the player does it as it plays.

/** A preview plays this many seconds of the start or of the end. */
const PREVIEW = 6;
/** The fades' sliders go this far (the stash keeps up to `MAX_FADE`). */
const FADE_SLIDER = 10;
const BAR = 3;
const GAP = 1;

const label = "mb-1.5 block font-extrabold text-[12.5px] text-fg-faint";
const field =
  "h-10 w-full rounded-xl bg-tint/[0.07] px-3 font-semibold text-[14px] text-fg tabular-nums outline-none focus-visible:outline-2 focus-visible:outline-glow-1 aria-invalid:outline-2 aria-invalid:outline-tint/50";
const quietText =
  "inline-flex h-9 items-center gap-1.5 rounded-full px-3 font-bold text-[13px] text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg disabled:opacity-40 aria-pressed:bg-tint/10 aria-pressed:text-fg";

export function SoundPart({
  trackId,
  sound,
  tagSeconds,
  onChange,
}: {
  trackId: number;
  sound: LocalSound;
  /** The file's length as its tags tell it (0 when unknown); the decoded outline wins. */
  tagSeconds: number;
  onChange: (sound: LocalSound) => void;
}) {
  const t = useT();
  const words = t.local.edit.sound;
  const outline = useLocalOutline(trackId);
  const full = outline.data?.seconds || tagSeconds;
  const set = (patch: Partial<LocalSound>) => onChange(saneCut({ ...sound, ...patch }, full));
  const end = sound.end ?? full;
  const preview = usePreview(trackId, sound, full);
  const profile = useQuery({
    queryKey: ["local-sound-profile", trackId],
    queryFn: () => measured(trackId),
    enabled: isTauri(),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  const peakDb = profile.data?.profile.peakDb ?? null;

  const setStart = (start: number) =>
    set({ start: Math.min(Math.max(0, start), (sound.end ?? full) - MIN_LENGTH) });
  const setEnd = (at: number) => set({ end: Math.max(at, sound.start + MIN_LENGTH) });

  return (
    <section aria-label={words.title} className="mt-5 border-line border-t pt-4">
      <div className="flex items-baseline gap-3">
        <h3 className="font-extrabold text-[15px]">{words.title}</h3>
        {!isPlain(sound) && (
          <button
            type="button"
            onClick={() => onChange(PLAIN)}
            className={`${quietText} -my-2 ml-auto`}
          >
            {words.reset}
          </button>
        )}
      </div>
      <p className="mt-1 mb-3 font-bold text-[12.5px] text-fg-faint leading-snug">{words.hint}</p>

      <TrimStrip
        peaks={outline.data?.peaks ?? null}
        failed={outline.isError || (!isTauri() && full === 0)}
        full={full}
        sound={sound}
        playhead={preview.at}
        onStart={setStart}
        onEnd={setEnd}
      />

      <div className="mt-3 grid grid-cols-2 gap-3">
        <TimeField
          name={words.start}
          seconds={sound.start}
          onCommit={setStart}
          listen={words.listenStart}
          playing={preview.part === "start"}
          onListen={() => preview.toggle("start")}
          canListen={isTauri()}
        />
        <TimeField
          name={words.end}
          seconds={end}
          onCommit={setEnd}
          listen={words.listenEnd}
          playing={preview.part === "end"}
          onListen={() => preview.toggle("end")}
          canListen={isTauri() && end > 0}
        />
      </div>
      {full > 0 && (
        <p className="mt-2 font-bold text-[12.5px] text-fg-faint tabular-nums">
          {words.plays(clock(Math.max(0, end - sound.start)))}
        </p>
      )}

      <div className="mt-3 grid gap-1">
        <div>
          <b className="block font-extrabold text-[13.5px]">{words.fadeIn}</b>
          <StepSlider
            name={words.fadeIn}
            value={Math.min(sound.fadeIn, FADE_SLIDER)}
            min={0}
            max={FADE_SLIDER}
            step={0.5}
            text={words.seconds(sound.fadeIn)}
            left={words.off}
            right={words.seconds(FADE_SLIDER)}
            onChange={(fadeIn) => set({ fadeIn })}
          />
        </div>
        <div>
          <b className="block font-extrabold text-[13.5px]">{words.fadeOut}</b>
          <StepSlider
            name={words.fadeOut}
            value={Math.min(sound.fadeOut, FADE_SLIDER)}
            min={0}
            max={FADE_SLIDER}
            step={0.5}
            text={words.seconds(sound.fadeOut)}
            left={words.off}
            right={words.seconds(FADE_SLIDER)}
            onChange={(fadeOut) => set({ fadeOut })}
          />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <b className="font-extrabold text-[13.5px]">{words.gain}</b>
            <span className="font-bold text-[12.5px] text-fg-faint tabular-nums">
              {words.db(sound.gainDb)}
            </span>
            <button
              type="button"
              disabled={peakDb === null}
              title={peakDb === null ? words.measuring : words.normalizeHint}
              onClick={() => peakDb !== null && set({ gainDb: normalGain(peakDb) })}
              className={`${quietText} -my-2 ml-auto`}
            >
              <Wand2 className="size-4" aria-hidden="true" />
              {words.normalize}
            </button>
          </div>
          <StepSlider
            name={words.gain}
            value={sound.gainDb}
            min={-12}
            max={12}
            step={0.5}
            text={words.db(sound.gainDb)}
            left={words.quieter}
            right={words.louder}
            onChange={(gainDb) => set({ gainDb })}
          />
        </div>
      </div>
    </section>
  );
}

/** The whole file's waveform with the part that plays lit, and two handles to move its ends. */
function TrimStrip({
  peaks,
  failed,
  full,
  sound,
  playhead,
  onStart,
  onEnd,
}: {
  peaks: readonly number[] | null;
  failed: boolean;
  full: number;
  sound: LocalSound;
  /** The preview's place in the file, in seconds. */
  playhead: number | null;
  onStart: (seconds: number) => void;
  onEnd: (seconds: number) => void;
}) {
  const t = useT();
  const words = t.local.edit.sound;
  const box = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(100);
  const [held, setHeld] = useState<"start" | "end" | null>(null);

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? 0;
      setCount(Math.max(24, Math.floor((width + GAP) / (BAR + GAP))));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  if (failed || full <= 0) {
    return (
      <p className="grid h-16 place-content-center rounded-xl bg-tint/[0.05] px-3 text-center font-bold text-[12.5px] text-fg-faint">
        {failed ? words.noWave : words.loading}
      </p>
    );
  }

  const end = sound.end ?? full;
  const length = end - sound.start;
  const share = (seconds: number) => `${Math.min(100, Math.max(0, (seconds / full) * 100))}%`;
  const secondsAt = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.min(full, Math.max(0, ((clientX - rect.left) / rect.width) * full));
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const at = secondsAt(event.clientX);
    const which = Math.abs(at - sound.start) <= Math.abs(at - end) ? "start" : "end";
    event.currentTarget.setPointerCapture(event.pointerId);
    setHeld(which);
    (which === "start" ? onStart : onEnd)(at);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!held) return;
    (held === "start" ? onStart : onEnd)(secondsAt(event.clientX));
  };
  const onKey = (which: "start" | "end") => (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 1 : 0.1;
    const by: Record<string, number> = {
      ArrowRight: step,
      ArrowUp: step,
      ArrowLeft: -step,
      ArrowDown: -step,
    };
    const now = which === "start" ? sound.start : end;
    if (!(event.key in by)) return;
    event.preventDefault();
    event.stopPropagation();
    (which === "start" ? onStart : onEnd)(now + (by[event.key] ?? 0));
  };

  const bars = Array.from({ length: count }, (_, id) => {
    const seconds = ((id + 0.5) / count) * full;
    let level = 0.25;
    if (peaks && peaks.length > 0) {
      const from = Math.floor((id / count) * peaks.length);
      const to = Math.max(from + 1, Math.floor(((id + 1) / count) * peaks.length));
      level = 0;
      for (let j = from; j < to; j++) level = Math.max(level, peaks[j] ?? 0);
    }
    const inside = seconds >= sound.start && seconds <= end;
    // Inside, the bars follow the fades and the gain, so the shape shows what will be heard.
    const shaped = inside
      ? level *
        envelopeAt(seconds - sound.start, length, sound) *
        Math.min(1.6, dbToGain(sound.gainDb))
      : level;
    return { id, inside, height: 4 + Math.min(1, Math.max(0.06, shaped)) * 44 };
  });

  const handle = (which: "start" | "end", seconds: number, name: string) => (
    <div
      role="slider"
      tabIndex={0}
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={Math.round(full * 10) / 10}
      aria-valuenow={Math.round(seconds * 10) / 10}
      aria-valuetext={clock(seconds)}
      onKeyDown={onKey(which)}
      className="group absolute inset-y-0 z-[1] -ml-3 w-6 cursor-ew-resize outline-none"
      style={{ left: share(seconds) }}
    >
      <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-pill" />
      <span className="absolute top-1/2 left-1/2 h-7 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-pill shadow-[0_4px_14px_-4px_var(--color-shadow)] transition-transform group-focus-visible:outline-2 group-focus-visible:outline-glow-1 group-active:scale-110" />
    </div>
  );

  return (
    <div
      ref={box}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => setHeld(null)}
      onPointerCancel={() => setHeld(null)}
      className="relative h-16 cursor-pointer touch-none select-none rounded-xl bg-tint/[0.05]"
    >
      <div aria-hidden="true" className="absolute inset-x-0 inset-y-2 flex items-center gap-px">
        {bars.map((bar) => (
          <span
            key={bar.id}
            className={`min-w-0 flex-1 rounded-full ${bar.inside ? "bg-fg/80" : "bg-tint/[0.16]"}`}
            style={{ height: bar.height }}
          />
        ))}
      </div>
      {!peaks && (
        <span className="absolute inset-0 grid place-content-center font-bold text-[12px] text-fg-faint">
          {words.loading}
        </span>
      )}
      {playhead !== null && (
        <span
          aria-hidden="true"
          className="absolute inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-glow-1"
          style={{ left: share(playhead) }}
        />
      )}
      {handle("start", sound.start, words.start)}
      {handle("end", end, words.end)}
    </div>
  );
}

/** An exact time, typed as `1:05.3`, with a preview button beside it. */
function TimeField({
  name,
  seconds,
  onCommit,
  listen,
  playing,
  onListen,
  canListen,
}: {
  name: string;
  seconds: number;
  onCommit: (seconds: number) => void;
  listen: string;
  playing: boolean;
  onListen: () => void;
  canListen: boolean;
}) {
  const t = useT();
  const words = t.local.edit.sound;
  const [text, setText] = useState(clock(seconds));
  const [typing, setTyping] = useState(false);
  const bad = typing && readClock(text) === null;
  useEffect(() => {
    if (!typing) setText(clock(seconds));
  }, [seconds, typing]);
  const commit = () => {
    const read = readClock(text);
    setTyping(false);
    if (read === null) setText(clock(seconds));
    else onCommit(read);
  };
  return (
    <label className="min-w-0">
      <span className={label}>{name}</span>
      <span className="flex items-center gap-1.5">
        <input
          value={text}
          inputMode="decimal"
          title={words.timeHint}
          aria-invalid={bad || undefined}
          onFocus={() => setTyping(true)}
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            }
          }}
          className={field}
        />
        <button
          type="button"
          onClick={onListen}
          disabled={!canListen}
          aria-label={playing ? words.stop : listen}
          title={playing ? words.stop : listen}
          aria-pressed={playing}
          className="grid size-10 shrink-0 place-content-center rounded-full bg-tint/10 text-fg transition-colors hover:bg-tint/[0.16] disabled:opacity-40 aria-pressed:bg-glow-1 aria-pressed:text-on-glow"
        >
          {playing ? (
            <Square className="size-3.5 fill-current" aria-hidden="true" />
          ) : (
            <Play className="size-4 fill-current" aria-hidden="true" />
          )}
        </button>
      </span>
      {bad && (
        <span role="alert" className="mt-1 block font-bold text-[12px] text-fg-muted">
          {words.badTime}
        </span>
      )}
    </label>
  );
}

/**
 * Plays a few seconds of the start or of the end, as they will sound: with
 * the fades, and quieter when the gain is below zero (an element cannot go
 * louder than the file). The player pauses meanwhile.
 */
function usePreview(trackId: number, sound: LocalSound, full: number) {
  const [part, setPart] = useState<"start" | "end" | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const frame = useRef(0);
  const latest = useRef({ sound, full });
  latest.current = { sound, full };

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    audio.current?.pause();
    setPart(null);
    setAt(null);
  }, []);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      const element = audio.current;
      if (element) {
        element.pause();
        element.removeAttribute("src");
        element.load();
      }
      audio.current = null;
    },
    [],
  );

  const toggle = (which: "start" | "end") => {
    if (part === which) {
      stop();
      return;
    }
    const url = localTrackUrl(trackId);
    if (!url) return;
    const player = usePlayer.getState();
    if (player.playing) player.setPlaying(false);
    cancelAnimationFrame(frame.current);
    const element = audio.current ?? new Audio();
    audio.current = element;
    if (element.getAttribute("src") !== url) element.src = url;
    const cut = latest.current.sound;
    const end = cut.end ?? latest.current.full;
    const from = which === "start" ? cut.start : Math.max(cut.start, end - PREVIEW);
    const to = which === "start" ? Math.min(end, cut.start + PREVIEW) : end;
    const level = player.muted ? 0 : player.volume;
    const tick = () => {
      const now = latest.current.sound;
      const length = (now.end ?? latest.current.full) - now.start;
      const shape = envelopeAt(element.currentTime - now.start, length, now);
      element.volume = Math.min(1, Math.max(0, level * shape * Math.min(1, dbToGain(now.gainDb))));
      setAt(element.currentTime);
      if (element.currentTime >= to || element.ended || element.paused) {
        stop();
        return;
      }
      frame.current = requestAnimationFrame(tick);
    };
    const go = () => {
      element.currentTime = from;
      element.volume = 0;
      element
        .play()
        .then(() => {
          frame.current = requestAnimationFrame(tick);
        })
        .catch(stop);
    };
    setPart(which);
    setAt(from);
    if (element.readyState >= HTMLMediaElement.HAVE_METADATA) go();
    else element.addEventListener("loadedmetadata", go, { once: true });
  };

  return { part, at, toggle };
}
