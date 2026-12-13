import { useQuery } from "@tanstack/react-query";
import {
  AudioLines,
  Check,
  ChevronDown,
  Ellipsis,
  Heart,
  ListMusic,
  LoaderCircle,
  MicVocal,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersVertical,
  Sparkles,
  SquareUserRound,
  ThumbsDown,
  ThumbsUp,
  Waves,
} from "lucide-react";
import { type ReactNode, type TouchEvent, useEffect, useRef, useState } from "react";
import { aiTranscript } from "@/api/ai";
import { isMobileApp } from "@/api/app";
import { isLocal } from "@/api/localFiles";
import type { Track } from "@/api/types";
import { roomForTrafficLights } from "@/app/chrome";
import { ByEar } from "@/features/ai/ByEar";
import { DownloadButton } from "@/features/downloads/DownloadButton";
import { type FullLight, type FullSide, useFull } from "@/features/fullscreen/settings";
import { Visualizer } from "@/features/fullscreen/Visualizer";
import { useLikedIds, useToggleLike } from "@/features/library/likes";
import { beat } from "@/features/library/motion";
import { useOpener } from "@/features/library/nav";
import { FitBar, Body as LyricsBody, Source, Synced } from "@/features/lyrics/LyricsSheet";
import { useLyrics } from "@/features/lyrics/useLyrics";
import { ArtistName } from "@/features/names/ArtistName";
import { useNameOf } from "@/features/names/store";
import { usePanels } from "@/features/player/panels";
import { CompactSpeedSleep } from "@/features/player/SpeedSleep";
import { from } from "@/features/player/source";
import { currentTrack, hasNext, usePlayer } from "@/features/player/store";
import { useLoudness } from "@/features/player/useLoudness";
import { WaveformSeek } from "@/features/player/WaveformSeek";
import {
  moreLikeThis,
  notThis,
  playMixFrom,
  useSelectionSession,
} from "@/features/selection/session";
import { liveLevels } from "@/features/sound/live";
import { useSound } from "@/features/sound/settings";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { artworkUrl } from "@/ui/artworkUrl";
import { useCloseOnBack } from "@/ui/backStack";
import { dragRegion } from "@/ui/dragRegion";
import { formatSeconds } from "@/ui/format";
import { usePhone } from "@/ui/phone";
import { Presence } from "@/ui/presence";
import { Ribbon } from "@/ui/Ribbon";

// «Сейчас играет»: the playing track across the whole window. A big cover on
// its own light — the cover's glow or the cover itself blurred, each with its
// strength — the lyrics in time or the visualizer beside it, and the player
// under them; what is used less lives in one «…» menu. Esc or F closes it.

export function FullPlayer() {
  const open = usePanels((s) => s.full);
  return (
    // On a phone it falls back down a little longer than other panels take to leave.
    <Presence show={open} ms={300}>
      <Full />
    </Presence>
  );
}

const round =
  "grid size-11 place-content-center rounded-full bg-[var(--color-smoke-light)] text-fg shadow-[inset_0_0_0_1px_var(--color-rim)] backdrop-blur-md transition-colors duration-150 hover:bg-[var(--color-smoke-hover)]";
const bare =
  "relative grid size-11 place-content-center rounded-full text-tint/75 transition-colors duration-150 hover:text-fg disabled:opacity-40";
const modeOn =
  "text-glow-1 hover:text-glow-1 after:absolute after:bottom-1 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-glow-1";

/** The two lights the «…» menu offers. */
const LIGHTS: readonly FullLight[] = ["glow", "cover"];
/** What the right side shows. */
const SIDES: readonly FullSide[] = ["lyrics", "visualizer"];
const SIDE_ICONS: Record<FullSide, typeof Heart> = { lyrics: MicVocal, visualizer: AudioLines };

function Full() {
  const t = useT();
  const words = t.player.controls;
  const box = useRef<HTMLElement>(null);
  const track = usePlayer(currentTrack);
  const name = useNameOf(track);
  const playing = usePlayer((s) => s.playing);
  const buffering = usePlayer((s) => s.buffering);
  const position = usePlayer((s) => s.position);
  const duration = usePlayer((s) => s.duration);
  const source = usePlayer((s) => s.source);
  const shuffled = usePlayer((s) => s.original !== null);
  const repeat = usePlayer((s) => s.repeat);
  const endless = usePlayer((s) => Boolean(s.options.refill));
  const canNext = usePlayer(hasNext);
  const { toggle, next, previous, seek, toggleShuffle, cycleRepeat } = usePlayer.getState();
  const loudness = useLoudness(track);
  const light = useFull((s) => s.light);
  const strength = useFull((s) => s.strength[s.light]);
  const side = useFull((s) => s.side);
  const dancing = useSound((s) => s.settings.dancing);
  const likedIds = useLikedIds();
  const toggleLike = useToggleLike();
  const liked = track !== null && likedIds.has(track.id);
  // A phone has no room beside the cover: its words take the cover's place, behind a round.
  const [lyricsHere, setLyricsHere] = useState(false);
  const wordsShown = lyricsHere && track !== null;
  // Read for the playing track in either view: the menu greys «Текст» when there are no words.
  const lyrics = useLyrics(track);
  const noWords = useNoWords(track, lyrics);
  const [menu, setMenu] = useState(false);
  const close = () => usePanels.getState().showFull(false);

  // It takes the focus, so the window's keys keep working, and gives it back.
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    box.current?.focus({ preventScroll: true });
    return () => before?.focus({ preventScroll: true });
  }, []);

  const pull = usePullDown(close);
  const RepeatIcon = repeat === "one" ? Repeat1 : Repeat;
  const cover = track?.artworkUrl ? artworkUrl(track.artworkUrl, 500) : null;
  const where = from(t, source);

  return (
    <section
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label={t.fullscreen.title}
      tabIndex={-1}
      {...pull.handlers}
      style={pull.style}
      className="dark-room full-in fixed inset-0 z-[60] flex flex-col overflow-hidden bg-ground outline-none"
    >
      {/* The light: the cover's glow, or the cover itself, blurred. */}
      <div aria-hidden="true" className="grain pointer-events-none absolute inset-0">
        {light === "glow" ? (
          <div className="absolute inset-0" style={{ opacity: strength }}>
            <Ribbon
              playing={playing && track !== null}
              energy={0.95}
              pace={0.8}
              loudness={loudness}
              live={dancing ? liveLevels : null}
              className="absolute inset-x-0 top-[12%] h-[70%] w-full scale-y-125"
            />
          </div>
        ) : (
          cover && (
            <img
              key={cover}
              src={cover}
              alt=""
              className="heavy-blur cover-in absolute inset-0 size-full scale-125 object-cover blur-[80px] saturate-150"
              style={{ opacity: strength }}
            />
          )
        )}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,color-mix(in_srgb,var(--color-ground)_75%,transparent)_100%)]" />
      </div>

      {/* Above the stage below it: the «…» menu hangs down over it and must take the clicks. */}
      <header
        {...dragRegion}
        className={`relative z-20 flex h-[68px] shrink-0 items-center gap-3 pr-7 phone:h-[var(--phone-top)] phone:pt-[var(--safe-top)] phone:pr-4 phone:pl-4 ${roomForTrafficLights ? "pl-[94px]" : "pl-7"}`}
      >
        <button
          type="button"
          onClick={close}
          data-no-haptic
          aria-label={t.fullscreen.collapse}
          title={t.fullscreen.collapseHint}
          className={round}
        >
          <ChevronDown className="size-5" aria-hidden="true" />
        </button>
        <span className="font-bold text-[13px] text-tint/60">{t.fullscreen.title}</span>
        <div className="relative ml-auto">
          <button
            type="button"
            onClick={() => setMenu((value) => !value)}
            data-menu-toggle
            aria-haspopup="menu"
            aria-expanded={menu}
            aria-label={t.fullscreen.more}
            title={t.fullscreen.more}
            className={round}
          >
            <Ellipsis className="size-5" aria-hidden="true" />
          </button>
          <Presence show={menu}>
            <FullMenu
              onClose={() => setMenu(false)}
              words={{ shown: wordsShown, toggle: () => setLyricsHere((on) => !on) }}
              noWords={noWords}
            />
          </Presence>
        </div>
      </header>

      {/* On a phone everything stacks: the cover (or its words), the name with the heart beside
          it, then the seek and the transport. With the cover, the whole stack keeps together in
          the middle (a spacer above and below), not the cover alone with a gap under the name. */}
      {!wordsShown && <div aria-hidden="true" className="hidden phone:block phone:flex-1" />}
      <div
        className={`relative z-10 grid min-h-0 flex-1 ${wordsShown ? "" : "phone:flex-none"} grid-cols-[minmax(0,auto)_minmax(0,1fr)] items-center gap-[clamp(32px,5vw,72px)] px-[clamp(28px,5vw,72px)] max-[1000px]:grid-cols-1 phone:flex phone:flex-col phone:items-stretch phone:gap-0 phone:px-6`}
      >
        <div className="flex min-w-0 flex-col phone:min-h-0 phone:flex-1 phone:justify-center">
          <Artwork
            url={track?.artworkUrl ?? null}
            size={500}
            eager
            className={`aspect-square w-[min(52vh,40vw,520px)] rounded-[26px] shadow-[0_30px_60px_-24px_var(--color-shadow)] phone:w-[min(100%,calc(100dvh-400px))] phone:self-center phone:rounded-[22px] ${wordsShown ? "phone:hidden" : ""}`}
          />
          {wordsShown && (
            // The lines' own inset sits them flush with the name under them.
            <div data-no-pull className="hidden min-h-0 flex-1 flex-col phone:-mx-5 phone:flex">
              {track && lyrics.kind === "none" ? (
                <ByEar
                  key={track.id}
                  track={track}
                  none={{ title: t.lyrics.none, text: t.lyrics.noneHint(lyrics.asked) }}
                />
              ) : (
                <LyricsBody view={lyrics} big />
              )}
            </div>
          )}
          <div
            key={track?.id ?? "none"}
            className="text-in mt-6 w-[min(52vh,40vw,520px)] min-w-0 phone:relative phone:mt-5 phone:w-full phone:pr-24"
          >
            <h2
              title={name?.title}
              className="line-clamp-2 font-extrabold text-[clamp(24px,3vw,36px)] leading-[1.15] [text-shadow:0_2px_16px_var(--color-haze)] phone:text-[22px]"
            >
              {name?.title ?? words.nothing}
            </h2>
            {track && name && (
              <p className="mt-1.5 flex min-w-0 font-bold text-[17px] text-tint/70 phone:text-[15px]">
                <ArtistName
                  track={track}
                  name={name}
                  className="min-w-0 truncate rounded text-left underline-offset-4 hover:text-fg hover:underline"
                />
                {/* On a phone where it plays from is in the menu (⋯): the line keeps the artist. */}
                {where && (
                  <span className="ml-1 min-w-0 truncate text-tint/45 phone:hidden">
                    {" "}
                    · {where}
                  </span>
                )}
              </p>
            )}
            {/* A phone keeps the heart by the name, where a thumb finds it. */}
            <div className="absolute top-1/2 right-0 hidden -translate-y-1/2 items-center gap-1 phone:flex">
              <button
                type="button"
                disabled={!track}
                onClick={(event) => {
                  if (!track) return;
                  beat(event.currentTarget.querySelector("svg"), !liked);
                  toggleLike(track, liked);
                }}
                aria-pressed={liked}
                aria-label={liked ? words.unlike : words.like}
                className={bare}
              >
                <Heart
                  className={`size-6 ${liked ? "fill-glow-1 text-glow-1" : ""}`}
                  aria-hidden="true"
                />
              </button>
              {track && <DownloadButton track={track} look="tile" />}
            </div>
          </div>
        </div>
        <div className="h-full min-h-0 py-4 max-[1000px]:hidden">
          {side === "lyrics" ? (
            <FullLyrics view={lyrics} track={track} playing={playing && track !== null} />
          ) : (
            <Visualizer playing={playing && track !== null} />
          )}
        </div>
      </div>

      <footer className="relative z-10 shrink-0 px-[clamp(28px,5vw,72px)] pt-2 pb-8 phone:px-6 phone:pt-4 phone:pb-[calc(var(--safe-bottom)+16px)]">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 font-bold text-[12.5px] text-tint/60 tabular-nums phone:gap-2">
          <span className="min-w-[36px] text-right">{formatSeconds(position)}</span>
          <WaveformSeek
            loudness={loudness}
            position={position}
            duration={duration}
            onSeek={seek}
            disabled={!track}
            mark={null}
          />
          <span className="min-w-[36px]">{formatSeconds(duration)}</span>
        </div>
        <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center phone:flex">
          <div className="phone:hidden" />
          <div className="flex items-center gap-2 phone:w-full phone:justify-between phone:gap-0">
            <button
              type="button"
              onClick={toggleShuffle}
              disabled={!track || endless}
              aria-pressed={shuffled}
              aria-label={words.shuffle}
              title={endless ? words.mixShuffled : `${words.shuffle} (S)`}
              className={`${bare} ${shuffled ? modeOn : ""}`}
            >
              <Shuffle className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={previous}
              disabled={!track}
              aria-label={words.previous}
              title={`${words.previous} (Shift+←)`}
              className={bare}
            >
              <SkipBack className="size-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={toggle}
              disabled={!track}
              aria-label={playing ? words.pause : words.play}
              title={playing ? words.pauseTitle : words.playTitle}
              className="mx-1 grid size-16 place-content-center rounded-full bg-pill text-ink shadow-[0_10px_30px_-10px_var(--color-shadow)] transition-transform duration-150 hover:scale-105 active:scale-95 disabled:opacity-40"
            >
              {playing && buffering ? (
                <LoaderCircle className="size-7 motion-safe:animate-spin" aria-hidden="true" />
              ) : playing ? (
                <Pause className="size-7 fill-current stroke-none" aria-hidden="true" />
              ) : (
                <Play
                  className="size-7 translate-x-0.5 fill-current stroke-none"
                  aria-hidden="true"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => next("skip")}
              disabled={!track || !canNext}
              aria-label={words.next}
              title={`${words.next} (Shift+→)`}
              className={bare}
            >
              <SkipForward className="size-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              disabled={!track}
              aria-label={words.repeat}
              title={`${words.repeat} (R)`}
              className={`${bare} ${repeat !== "off" ? modeOn : ""}`}
            >
              <RepeatIcon className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center justify-end gap-2 phone:hidden">
            <button
              type="button"
              disabled={!track}
              onClick={(event) => {
                if (!track) return;
                beat(event.currentTarget.querySelector("svg"), !liked);
                toggleLike(track, liked);
              }}
              aria-pressed={liked}
              aria-label={liked ? words.unlike : words.like}
              title={liked ? words.unlike : words.like}
              className={bare}
            >
              <Heart
                className={`size-6 ${liked ? "fill-glow-1 text-glow-1" : ""}`}
                aria-hidden="true"
              />
            </button>
            {track && <DownloadButton track={track} look="tile" />}
          </div>
        </div>
      </footer>
      {!wordsShown && <div aria-hidden="true" className="hidden phone:block phone:flex-1" />}
    </section>
  );
}

/** How far a finger must pull «Сейчас играет» down to close it, in pixels. */
const PULL_CLOSE = 110;

/**
 * On a phone, «Сейчас играет» follows a finger pulled down and closes past
 * {@link PULL_CLOSE}; short of it, it springs back. Not from the waveform, a
 * slider, a menu or the scrolling words: those keep their own way with a finger.
 * Touch events, not pointer ones: the browser takes a pointer away as soon as it
 * thinks of panning.
 */
function usePullDown(close: () => void) {
  const phone = usePhone();
  const start = useRef<{ x: number; y: number } | null>(null);
  const [pulled, setPulled] = useState(0);
  const handlers = phone
    ? {
        onTouchStart: (event: TouchEvent) => {
          const target = event.target as Element;
          const touch = event.touches[0];
          start.current =
            event.touches.length === 1 &&
            touch &&
            !target.closest('[role="slider"], [role="menu"], input, [data-no-pull]')
              ? { x: touch.clientX, y: touch.clientY }
              : null;
        },
        onTouchMove: (event: TouchEvent) => {
          const from = start.current;
          const touch = event.touches[0];
          if (!from || !touch) return;
          const dy = touch.clientY - from.y;
          const dx = touch.clientX - from.x;
          // Sideways first: not a pull.
          if (pulled === 0 && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
            start.current = null;
            return;
          }
          const now = Math.max(0, dy);
          setPulled(now);
        },
        onTouchEnd: () => {
          const far = pulled;
          start.current = null;
          // Far enough: it goes on down from where the finger let go (the exit, `full-out`).
          if (far >= PULL_CLOSE) {
            close();
            return;
          }
          setPulled(0);
        },
        onTouchCancel: () => {
          start.current = null;
          setPulled(0);
        },
      }
    : {};
  const style =
    pulled > 0
      ? {
          transform: `translateY(${pulled}px)`,
          borderRadius: Math.min(28, pulled / 4),
          ["--pulled" as string]: `${pulled}px`,
        }
      : { transition: "transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)" };
  return { handlers, style };
}

function FullLyrics({
  view,
  track,
  playing,
}: {
  view: ReturnType<typeof useLyrics>;
  track: Track | null;
  playing: boolean;
}) {
  const t = useT();
  switch (view.kind) {
    case "synced":
      return (
        <div className="flex h-full min-h-0 flex-col">
          <FitBar view={view} compact />
          <Synced lines={view.lines} big />
        </div>
      );
    case "plain":
      return (
        <div className="lyrics-fade h-full overflow-y-auto overscroll-contain pr-4 pb-16">
          {view.lines
            .map((line, place) => ({ line, id: `${place}:${line}` }))
            .map(({ line, id }) => (
              <p
                key={id}
                className={`font-extrabold text-[24px] text-tint/80 leading-[1.5] ${line ? "" : "h-5"}`}
              >
                {line}
              </p>
            ))}
          <Source />
        </div>
      );
    case "loading":
      return null;
    case "none":
      // LRCLIB has nothing: the words by ear (an AI, on a press), as in the lyrics sheet —
      // not the visualizer, which is the other side's.
      return track ? (
        <div className="flex h-full min-h-0 flex-col">
          <ByEar
            key={track.id}
            track={track}
            none={{ title: t.lyrics.none, text: t.lyrics.noneHint(view.asked) }}
          />
        </div>
      ) : null;
    default:
      // An instrumental, or no answer: the sound itself takes the place.
      return <Visualizer playing={playing} />;
  }
}

function FullMenu({
  onClose,
  words: lyricsHere,
  noWords,
}: {
  onClose: () => void;
  /** No words for this track anywhere: «Текст» is greyed. */
  noWords: boolean;
  /** On a phone: whether the words stand in the cover's place, and the way to switch them. */
  words: { shown: boolean; toggle: () => void };
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const track = usePlayer(currentTrack);
  const open = useOpener();
  const side = useFull((s) => s.side);
  const light = useFull((s) => s.light);
  const strength = useFull((s) => s.strength[s.light]);
  const { setSide, setLight, setStrength } = useFull.getState();
  // A phone has no side beside the cover: the words take the cover's place instead.
  const phone = usePhone();
  // The selection's two presses: on a phone they live here, not under the transport.
  const source = usePlayer((s) => s.source);
  const fromSelection = source?.kind === "selection";
  const where = from(t, source);
  const asked = useSelectionSession((s) =>
    track ? s.steers.some((press) => press.kind === "more" && press.track.id === track.id) : false,
  );
  useCloseOnBack(true, onClose);

  useEffect(() => {
    // A press outside closes the menu; a press on «…» itself is left to the round, which
    // closes it (closed here first, the round's own click would open it again).
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!box.current?.contains(target) && !target.closest?.("[data-menu-toggle]")) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    box.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);

  const leave = (then: () => void) => () => {
    onClose();
    usePanels.getState().showFull(false);
    then();
  };

  const item =
    "flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg focus-visible:bg-tint/[0.06] focus-visible:text-fg";
  const words = t.fullscreen;
  return (
    <div
      ref={box}
      role="menu"
      aria-label={words.more}
      className="drop-in absolute top-12 right-0 z-10 w-[280px] rounded-2xl border border-line bg-panel p-1.5 shadow-[0_18px_40px_-16px_var(--color-shadow)]"
    >
      {phone && where && (
        <p className="truncate px-3 pt-2 pb-1.5 font-bold text-[12.5px] text-fg-faint first-letter:uppercase">
          {where}
        </p>
      )}
      {phone ? (
        <button
          type="button"
          role="menuitemcheckbox"
          aria-checked={lyricsHere.shown}
          disabled={!track}
          onClick={() => {
            lyricsHere.toggle();
            onClose();
          }}
          className={`${item} ${lyricsHere.shown ? "text-glow-1 hover:text-glow-1" : noWords ? "opacity-45" : ""}`}
        >
          <MicVocal className="size-[18px] shrink-0" aria-hidden="true" />
          <span className="flex-1">{t.player.bar.lyrics}</span>
          {lyricsHere.shown && <Check className="size-[18px] shrink-0" aria-hidden="true" />}
        </button>
      ) : null}
      {phone && fromSelection && track ? (
        <>
          <MenuItem
            className={item}
            icon={ThumbsDown}
            onClick={() => {
              onClose();
              notThis();
            }}
          >
            {t.player.bar.notThis}
          </MenuItem>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={asked}
            onClick={() => {
              onClose();
              moreLikeThis();
            }}
            className={`${item} ${asked ? "text-glow-1 hover:text-glow-1" : ""}`}
          >
            <ThumbsUp className="size-[18px] shrink-0" aria-hidden="true" />
            <span className="flex-1">{t.player.bar.more}</span>
            {asked && <Check className="size-[18px] shrink-0" aria-hidden="true" />}
          </button>
        </>
      ) : null}
      {!phone && (
        <Choice
          label={words.show}
          options={SIDES.map((id) => ({
            id,
            name: words.sides[id],
            icon: SIDE_ICONS[id],
            dim: id === "lyrics" && noWords,
          }))}
          value={side}
          onChange={setSide}
        />
      )}
      <div className="my-1 h-px bg-line" />
      <CompactSpeedSleep />
      <div className="my-1 h-px bg-line" />
      {/* The light and its strength on one line: two small rounds and a slider. */}
      <div className="flex h-11 items-center gap-2.5 px-3">
        {/* biome-ignore lint/a11y/useSemanticElements: options of one menu, not a form */}
        <div
          role="group"
          aria-label={words.light}
          className="flex shrink-0 gap-0.5 rounded-full bg-tint/[0.06] p-0.5"
        >
          {LIGHTS.map((id) => (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={light === id}
              onClick={() => setLight(id)}
              className={`h-7 rounded-full px-2.5 font-bold text-[12.5px] transition-colors ${light === id ? "bg-pill text-ink" : "text-fg-muted"}`}
            >
              {words.lights[id]}
            </button>
          ))}
        </div>
        <input
          type="range"
          min={20}
          max={100}
          step={5}
          value={Math.round(strength * 100)}
          onChange={(event) => setStrength(Number(event.currentTarget.value) / 100)}
          aria-label={words.strengthLabel}
          className="min-w-0 flex-1 accent-[var(--glow-1)]"
        />
      </div>
      <div className="my-1 h-px bg-line" />
      <MenuItem
        className={item}
        icon={ListMusic}
        onClick={leave(() => usePanels.getState().showQueue(true))}
      >
        {t.player.bar.queue}
      </MenuItem>
      {/* On a phone the sound desk is a page of its own, not a «…» row. */}
      {!isMobileApp() && (
        <MenuItem
          className={item}
          icon={SlidersVertical}
          onClick={leave(() => usePanels.getState().showSound(true))}
        >
          {t.player.bar.sound}
        </MenuItem>
      )}
      {track && (
        <MenuItem className={item} icon={Sparkles} onClick={leave(() => open.track(track))}>
          {words.openTrack}
        </MenuItem>
      )}
      {track && !isLocal(track) && (
        <MenuItem
          className={item}
          icon={Waves}
          onClick={() => {
            onClose();
            playMixFrom(track);
          }}
        >
          {t.library.menu.fromTrack}
        </MenuItem>
      )}
      {track?.user && (
        <MenuItem
          className={item}
          icon={SquareUserRound}
          onClick={leave(() => track.user && open.artist(track.user))}
        >
          {words.goToArtist}
        </MenuItem>
      )}
    </div>
  );
}

/** A titled row of options, one of them chosen: what the side shows, which light. */
function Choice<Id extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  /** `dim`: there is nothing behind it now (no words for this track): greyed, still pressable. */
  options: { id: Id; name: string; icon?: typeof Heart; dim?: boolean }[];
  value: Id;
  onChange: (id: Id) => void;
}) {
  return (
    <>
      <div className="px-3 pt-2.5 pb-1 font-extrabold text-[12.5px] text-fg-faint">{label}</div>
      {/* biome-ignore lint/a11y/useSemanticElements: options of one menu, not a form */}
      <div
        role="group"
        aria-label={label}
        className="mx-1.5 grid grid-cols-2 gap-1 rounded-xl bg-tint/[0.04] p-1"
      >
        {options.map(({ id, name, icon: Icon, dim }) => (
          <button
            key={id}
            type="button"
            role="menuitemradio"
            aria-checked={value === id}
            onClick={() => onChange(id)}
            className={`flex h-8 items-center justify-center gap-1.5 rounded-lg font-bold text-[13px] transition-colors ${value === id ? "bg-pill text-ink" : "text-fg-muted hover:text-fg"} ${dim ? "opacity-45" : ""}`}
          >
            {Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
            {name}
          </button>
        ))}
      </div>
    </>
  );
}

function MenuItem({
  className,
  icon: Icon,
  onClick,
  children,
}: {
  className: string;
  icon: typeof Heart;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={className}>
      <Icon className="size-[18px] shrink-0" aria-hidden="true" />
      {children}
    </button>
  );
}

/**
 * No words for this track anywhere: LRCLIB has none (or it is an instrumental)
 * and no AI has written any down by ear. While the lookup runs it counts as
 * words, so nothing flickers grey.
 */
function useNoWords(track: Track | null, view: ReturnType<typeof useLyrics>): boolean {
  const kept = useQuery({
    queryKey: ["ai-transcript", track?.id],
    queryFn: () => aiTranscript(track?.id ?? 0),
    enabled: track !== null && view.kind === "none",
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  if (!track) return true;
  if (view.kind === "instrumental") return true;
  if (view.kind !== "none") return false;
  return !kept.isPending && !kept.data?.text.trim();
}
