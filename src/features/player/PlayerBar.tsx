import {
  Ellipsis,
  Heart,
  ListMusic,
  LoaderCircle,
  Maximize2,
  MicVocal,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  SlidersVertical,
  ThumbsDown,
  ThumbsUp,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { isMobileApp } from "@/api/app";
import { hasMini } from "@/api/mini";
import { useLikedIds, useToggleLike } from "@/features/library/likes";
import { beat } from "@/features/library/motion";
import { useOpener } from "@/features/library/nav";
import { openMini, useMini } from "@/features/mini/link";
import { ArtistName } from "@/features/names/ArtistName";
import { useNameOf } from "@/features/names/store";
import { MINI_KEYS, onMac } from "@/features/player/hotkeys";
import { usePanels } from "@/features/player/panels";
import { useResume } from "@/features/player/resumeKeeper";
import { CompactSpeedSleep } from "@/features/player/SpeedSleep";
import { useSleep } from "@/features/player/sleep";
import { from } from "@/features/player/source";
import { useSpeed } from "@/features/player/speed";
import { currentTrack, hasNext, usePlayer } from "@/features/player/store";
import { useLoudness } from "@/features/player/useLoudness";
import { VolumeSlider } from "@/features/player/VolumeSlider";
import { WaveformSeek } from "@/features/player/WaveformSeek";
import { moreLikeThis, notThis, useSelectionSession } from "@/features/selection/session";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatSeconds } from "@/ui/format";
import { haptic } from "@/ui/haptics";
import { Panel, panelOption } from "@/ui/Panel";

const iconButton =
  "relative grid size-8 place-content-center rounded-full text-fg-muted transition-colors duration-150 hover:text-fg disabled:cursor-default disabled:opacity-40 disabled:hover:text-fg-muted";
/** A mode that is on takes the cover's colour and a dot under it. */
const modeOn =
  "text-glow-1 hover:text-glow-1 after:absolute after:-bottom-px after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-glow-1";

/** The bar at the bottom: what plays, its real waveform, and the controls. */
export function PlayerBar() {
  const t = useT();
  const track = usePlayer(currentTrack);
  const source = usePlayer((s) => s.source);
  const playing = usePlayer((s) => s.playing);
  const buffering = usePlayer((s) => s.buffering);
  const position = usePlayer((s) => s.position);
  const duration = usePlayer((s) => s.duration);
  const canNext = usePlayer(hasNext);
  const shuffled = usePlayer((s) => s.original !== null);
  const repeat = usePlayer((s) => s.repeat);
  const endless = usePlayer((s) => Boolean(s.options.refill));
  const fromSelection = source?.kind === "selection";
  // «Больше такого» already pressed on this track: the round stays lit, like a mode that is on.
  const asked = useSelectionSession((s) =>
    track ? s.steers.some((press) => press.kind === "more" && press.track.id === track.id) : false,
  );
  const { toggle, next, previous, seek, toggleShuffle, cycleRepeat } = usePlayer.getState();
  // After a restart: where the track picked up, pinned over the waveform for a few seconds.
  const pickedUp = useResume((s) => s.hint);
  const mark = useMemo(
    () =>
      pickedUp === null
        ? null
        : { at: pickedUp, text: t.player.bar.resumedAt(formatSeconds(pickedUp)) },
    [pickedUp, t],
  );
  const loudness = useLoudness(track);
  const likedIds = useLikedIds();
  const toggleLike = useToggleLike();
  const open = useOpener();
  const name = useNameOf(track);
  // Every like, not only the latest two hundred: a liked track deep in the list still shows.
  const liked = track !== null && likedIds.has(track.id);

  const fromLabel = from(t, source);
  const words = t.player.controls;
  const shuffleName = endless
    ? words.mixShuffled
    : `${shuffled ? words.unshuffle : words.shuffle} (S)`;
  const repeatName = words.repeats[repeat];
  const RepeatIcon = repeat === "one" ? Repeat1 : Repeat;
  // How far a finger has pulled the mini player's track sideways, and whether it is gliding
  // (let go: on its way back, or out to the side for the next track).
  const [drag, setDrag] = useState(0);
  const [glide, setGlide] = useState(false);
  // Which way the last swipe went: the next track comes in from the other side.
  const came = useRef<"left" | "right" | null>(null);
  const swipe = {
    move: (dx: number) => {
      setGlide(false);
      setDrag(dx);
    },
    back: () => {
      setGlide(true);
      setDrag(0);
    },
    away: (side: "left" | "right", then: () => void) => {
      setGlide(true);
      setDrag(side === "left" ? -window.innerWidth : window.innerWidth);
      window.setTimeout(() => {
        came.current = side;
        setGlide(false);
        setDrag(0);
        then();
        // A «back» that only went to the start of the same track brings no new one: forget it.
        window.setTimeout(() => {
          came.current = null;
        }, 400);
      }, 170);
    },
  };

  return (
    // On a phone it is a mini player: the cover, the title and the artist, the like and play, and a
    // thin line of how far it has played. The track itself is a pad (`SwipePad`); a swipe up
    // opens «Сейчас играет», which holds the rest of the controls.
    <footer
      data-player-bar
      className="relative z-30 grid h-[84px] shrink-0 grid-cols-[clamp(180px,24vw,320px)_minmax(0,1fr)_auto] items-center gap-[clamp(16px,2.2vw,30px)] border-line border-t bg-dock pr-7 pl-[18px] max-[1100px]:grid-cols-[180px_minmax(0,1fr)_auto] phone:h-[var(--phone-player)] phone:grid-cols-[minmax(0,1fr)_auto] phone:gap-2 phone:pr-2 phone:pl-3"
    >
      {track && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 hidden h-0.5 phone:block"
        >
          <span
            className="block h-full bg-linear-to-r from-glow-1 to-glow-2"
            style={{ width: `${duration > 0 ? Math.min(100, (position / duration) * 100) : 0}%` }}
          />
        </span>
      )}
      <div className="relative min-w-0 phone:overflow-hidden">
        {/* A new track comes in softly; on a phone, after a swipe, from the side it was swiped from. */}
        <div
          key={track?.id ?? "none"}
          className={`flex min-w-0 items-center gap-3.5 phone:gap-3 ${came.current ? `swipe-in-${came.current}` : ""} ${glide ? "transition-transform duration-[170ms] ease-out" : ""}`}
          style={drag === 0 ? undefined : { transform: `translateX(${drag}px)` }}
          onAnimationEnd={() => {
            came.current = null;
          }}
        >
          <button
            type="button"
            disabled={!track}
            onClick={() => usePanels.getState().showFull(true)}
            aria-label={t.player.bar.fullScreen}
            title={`${t.player.bar.fullScreen} (F)`}
            className="group relative size-14 shrink-0 overflow-hidden rounded-xl disabled:cursor-default phone:size-11 phone:rounded-[10px]"
          >
            <Artwork
              url={track?.artworkUrl ?? null}
              size={100}
              className="size-14 rounded-xl phone:size-11 phone:rounded-[10px]"
            />
            {track && (
              <span
                aria-hidden="true"
                className="absolute inset-0 grid place-content-center bg-black/45 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                <Maximize2 className="size-5" />
              </span>
            )}
          </button>
          <div className={`min-w-0 ${came.current ? "" : "text-in"}`}>
            {track ? (
              // The title is the way to the track's own page.
              <button
                type="button"
                onClick={() => open.track(track)}
                title={t.player.bar.open(name?.title ?? track.title)}
                className="block max-w-full truncate rounded text-left font-extrabold text-[15px] underline-offset-2 hover:underline"
              >
                {name?.title ?? track.title}
              </button>
            ) : (
              <b className="block truncate font-extrabold text-[15px]">{words.nothing}</b>
            )}
            {/* Notices float over the page (`PlayerNotice`): this line is always the artist. */}
            <span className="flex min-w-0 font-bold text-[13px] text-fg-muted">
              {track ? (
                <>
                  {track.user && name && (
                    <ArtistName
                      track={track}
                      name={name}
                      className="max-w-full shrink-0 truncate rounded text-left transition-colors duration-150 hover:text-fg"
                    />
                  )}
                  {/* The artist keeps its room; where the queue came from gives way first. */}
                  {fromLabel && (
                    <span className="min-w-0 truncate whitespace-pre">
                      {track.user ? " · " : ""}
                      {fromLabel}
                    </span>
                  )}
                </>
              ) : (
                <span className="truncate">{t.player.bar.empty}</span>
              )}
            </span>
          </div>
        </div>
        {/* On a phone the whole track is a pad: a tap or a swipe up opens «Сейчас играет», a
            swipe sideways goes to the next or the last track (the cover is that way for the
            keyboard). */}
        {track && <SwipePad swipe={swipe} />}
      </div>

      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-[22px] phone:flex">
        <div className="flex items-center gap-1.5 phone:gap-0">
          {/* On a phone the mini player keeps only the like and play. */}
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
            className={`${iconButton} hidden phone:grid phone:size-11 phone:text-fg`}
          >
            <Heart
              className={`size-[22px] ${liked ? "fill-glow-1 text-glow-1" : ""}`}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={toggleShuffle}
            disabled={!track || endless}
            aria-pressed={shuffled}
            aria-label={shuffleName}
            title={shuffleName}
            className={`${iconButton} ${shuffled ? modeOn : ""} ${endless ? "max-[1100px]:hidden" : ""} phone:hidden`}
          >
            <Shuffle className="size-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={previous}
            disabled={!track}
            aria-label={words.previous}
            title={`${words.previous} (Shift+←)`}
            className={`${iconButton} phone:hidden`}
          >
            <SkipBack className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={toggle}
            disabled={!track}
            aria-label={playing ? words.pause : words.play}
            title={playing ? words.pauseTitle : words.playTitle}
            className="mx-0.5 grid size-11 place-content-center rounded-full bg-pill text-ink transition-transform duration-150 hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100"
          >
            {playing && buffering ? (
              <LoaderCircle className="size-[19px] motion-safe:animate-spin" aria-hidden="true" />
            ) : playing ? (
              <Pause className="size-[19px] fill-current stroke-none" aria-hidden="true" />
            ) : (
              <Play
                className="size-[19px] translate-x-px fill-current stroke-none"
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
            className={`${iconButton} phone:hidden`}
          >
            <SkipForward className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={cycleRepeat}
            disabled={!track}
            aria-label={repeatName}
            title={`${repeatName} (R)`}
            className={`${iconButton} ${repeat !== "off" ? modeOn : ""} phone:hidden`}
          >
            <RepeatIcon className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 font-bold text-[12.5px] text-fg-faint tabular-nums phone:hidden">
          <span
            className={`min-w-[30px] text-right transition-colors duration-300 motion-reduce:transition-none ${mark ? "text-glow-1" : ""}`}
          >
            {formatSeconds(position)}
          </span>
          <WaveformSeek
            loudness={loudness}
            position={position}
            duration={duration}
            onSeek={seek}
            disabled={!track}
            mark={track ? mark : null}
          />
          <span className="min-w-[30px]">{formatSeconds(duration)}</span>
        </div>
      </div>

      {/* In a narrow window the waveform keeps its room: the gaps tighten. */}
      <div className="flex items-center justify-end gap-2.5 max-[1100px]:gap-1.5 phone:hidden">
        {fromSelection && track && (
          <>
            <button
              type="button"
              onClick={notThis}
              aria-label={t.player.bar.notThis}
              title={t.player.bar.notThisHint}
              className={iconButton}
            >
              <ThumbsDown className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={moreLikeThis}
              aria-label={t.player.bar.more}
              aria-pressed={asked}
              title={asked ? t.player.bar.moreAsked : t.player.bar.moreHint}
              className={`${iconButton} ${asked ? modeOn : ""}`}
            >
              <ThumbsUp className="size-5" aria-hidden="true" />
            </button>
            <span
              aria-hidden="true"
              className="mx-0.5 h-5 w-px bg-tint/[0.12] max-[1100px]:hidden"
            />
          </>
        )}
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
          className={iconButton}
        >
          <Heart
            className={`size-5 ${liked ? "fill-glow-1 text-glow-1" : ""}`}
            aria-hidden="true"
          />
        </button>
        <MoreMenu hasTrack={track !== null} />
      </div>
    </footer>
  );
}

/** How far a finger must travel for a swipe, in pixels. */
const SWIPE = 48;
/** Up to this far it is still a tap. */
const TAP = 10;

/**
 * The phone's mini player as one pad: a tap or a swipe up opens «Сейчас
 * играет», a swipe left goes to the next track, right to the last one.
 * While a finger moves sideways the track follows it (`swipe.move`).
 * The tap is the pad's own click, not its lifted finger: opened on the finger,
 * «Сейчас играет» would be under it when the click lands and take it as a
 * press on its own play button.
 */
function SwipePad({
  swipe,
}: {
  swipe: {
    move: (dx: number) => void;
    back: () => void;
    away: (side: "left" | "right", then: () => void) => void;
  };
}) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const swiped = useRef(false);
  const finish = (dx: number, dy: number) => {
    const player = usePlayer.getState();
    const sideways = Math.abs(dx) > Math.abs(dy);
    swiped.current = Math.abs(dx) >= TAP || Math.abs(dy) >= TAP;
    if (sideways && dx <= -SWIPE && hasNext(player)) {
      haptic("tap");
      swipe.away("left", () => player.next("skip"));
    } else if (sideways && dx >= SWIPE) {
      haptic("tap");
      swipe.away("right", () => player.previous());
    } else {
      swipe.back();
      if (!sideways && dy <= -SWIPE) usePanels.getState().showFull(true);
    }
  };
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 hidden touch-none phone:block"
      onClick={() => {
        if (swiped.current) swiped.current = false;
        else usePanels.getState().showFull(true);
      }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        swiped.current = false;
        start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
      }}
      onPointerMove={(event) => {
        const from = start.current;
        if (!from || from.id !== event.pointerId) return;
        const dx = event.clientX - from.x;
        const dy = event.clientY - from.y;
        // Past the swipe the track gives less and less, like a rubber band.
        const pull =
          Math.sign(dx) * Math.min(Math.abs(dx), 60 + Math.max(0, Math.abs(dx) - 60) * 0.35);
        swipe.move(Math.abs(dx) > Math.abs(dy) ? pull : 0);
      }}
      onPointerUp={(event) => {
        const from = start.current;
        start.current = null;
        if (!from || from.id !== event.pointerId) return;
        finish(event.clientX - from.x, event.clientY - from.y);
      }}
      onPointerCancel={() => {
        start.current = null;
        swipe.back();
      }}
    />
  );
}

/**
 * The bar's rarer controls behind one round: the lyrics, the sound desk, the
 * mix's desk, the queue and the volume. Their keys (L, E, Q, M) still work
 * without it.
 */
function MoreMenu({ hasTrack }: { hasTrack: boolean }) {
  const t = useT();
  const words = t.player.bar;
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const panels = usePanels();
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const { setVolume, toggleMute } = usePlayer.getState();
  const shownVolume = muted ? 0 : volume;
  const VolumeIcon = shownVolume === 0 ? VolumeX : shownVolume < 0.5 ? Volume1 : Volume2;
  const anyOpen = panels.queue || panels.desk || panels.sound || panels.lyrics;
  // A speed other than normal, or a sleep timer, is a mode that is on: the round says so.
  const fast = useSpeed((s) => s.speed !== 1);
  const asleep = useSleep((s) => s.sleep !== null);
  const modeSet = fast || asleep;
  const miniOpen = useMini((s) => s.open);

  const rows = [
    {
      icon: MicVocal,
      label: words.lyrics,
      key: "L",
      on: panels.lyrics,
      show: panels.showLyrics,
      needsTrack: true,
    },
    {
      icon: SlidersVertical,
      label: words.sound,
      key: "E",
      on: panels.sound,
      show: panels.showSound,
      needsTrack: false,
    },
    {
      icon: SlidersHorizontal,
      label: words.tuneMix,
      key: "",
      on: panels.desk,
      show: panels.showDesk,
      needsTrack: false,
    },
    {
      icon: ListMusic,
      label: words.queue,
      key: "Q",
      on: panels.queue,
      show: panels.showQueue,
      needsTrack: false,
    },
    // A small window above all the others; the big one steps aside (not on a phone).
    ...(hasMini()
      ? [
          {
            icon: PictureInPicture2,
            label: t.player.mini.open,
            key: MINI_KEYS.join(onMac ? "" : "+"),
            on: miniOpen,
            show: () => openMini(),
            needsTrack: false,
          },
        ]
      : []),
  ];

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((was) => !was)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={words.moreControls}
        title={words.moreControls}
        className={`${iconButton} ${open || anyOpen ? "bg-tint/10 text-fg" : ""} ${modeSet ? modeOn : ""}`}
      >
        <Ellipsis className="size-5" aria-hidden="true" />
      </button>
      {open && button.current && (
        <Panel
          anchor={button.current}
          label={words.moreControls}
          onClose={() => setOpen(false)}
          width={280}
        >
          {/* Counts as the bar, so an open sheet or desk does not close itself on a press here. */}
          <div data-player-bar className="flex flex-col">
            {rows.map((row) => (
              <button
                key={row.label}
                type="button"
                disabled={row.needsTrack && !hasTrack}
                aria-pressed={row.on}
                onClick={() => {
                  row.show(!row.on);
                  setOpen(false);
                }}
                className={`${panelOption} disabled:opacity-40 disabled:hover:bg-transparent ${row.on ? "bg-tint/10 text-fg" : ""}`}
              >
                <row.icon className="size-[18px] shrink-0" aria-hidden="true" />
                <span className="flex-1 truncate">{row.label}</span>
                {row.key && !isMobileApp() && (
                  <kbd className="font-bold font-sans text-[12px] text-fg-faint">{row.key}</kbd>
                )}
              </button>
            ))}
            <span aria-hidden="true" className="mx-3 my-1.5 h-px bg-tint/[0.08]" />
            <CompactSpeedSleep />
            <span aria-hidden="true" className="mx-3 mt-2.5 mb-1.5 h-px bg-tint/[0.08]" />
            <div className="flex h-10 items-center gap-2.5 px-1.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? words.unmute : words.mute}
                title={`${muted ? words.unmute : words.mute} (M)`}
                className={iconButton}
              >
                <VolumeIcon className="size-[18px]" aria-hidden="true" />
              </button>
              <div className="flex-1 pr-2.5">
                <VolumeSlider value={shownVolume} onChange={setVolume} />
              </div>
            </div>
          </div>
        </Panel>
      )}
    </>
  );
}
