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
import { useEffect, useMemo, useRef, useState } from "react";
import { hasMini } from "@/api/mini";
import { useLikedIds, useToggleLike } from "@/features/library/likes";
import { useOpener } from "@/features/library/nav";
import { openMini, useMini } from "@/features/mini/link";
import { ArtistName } from "@/features/names/ArtistName";
import { useNameOf } from "@/features/names/store";
import { MINI_KEYS, onMac } from "@/features/player/hotkeys";
import { usePanels } from "@/features/player/panels";
import { useResume } from "@/features/player/resumeKeeper";
import { SpeedSleep } from "@/features/player/SpeedSleep";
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
  const notice = usePlayer((s) => s.notice);
  const noticeAction = usePlayer((s) => s.noticeAction);
  const noticeShort = usePlayer((s) => s.noticeShort);
  const canNext = usePlayer(hasNext);
  const shuffled = usePlayer((s) => s.original !== null);
  const repeat = usePlayer((s) => s.repeat);
  const endless = usePlayer((s) => Boolean(s.options.refill));
  const fromSelection = source?.kind === "selection";
  // «Больше такого» already pressed on this track: the round stays lit, like a mode that is on.
  const asked = useSelectionSession((s) =>
    track ? s.steers.some((press) => press.kind === "more" && press.track.id === track.id) : false,
  );
  const { toggle, next, previous, seek, toggleShuffle, cycleRepeat, say } = usePlayer.getState();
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

  // A notice is news, not a state: it steps aside after a while.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => say(null), 7000);
    return () => clearTimeout(timer);
  }, [notice, say]);

  const fromLabel = from(t, source);
  const words = t.player.controls;
  const shuffleName = endless
    ? words.mixShuffled
    : `${shuffled ? words.unshuffle : words.shuffle} (S)`;
  const repeatName = words.repeats[repeat];
  const RepeatIcon = repeat === "one" ? Repeat1 : Repeat;

  return (
    // On a phone it is a mini player: the cover, the title and the artist, play and next, and
    // a thin line of how far it has played. A press anywhere on the track opens «Сейчас
    // играет», which holds the rest of the controls.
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
      <div className="flex min-w-0 items-center gap-3.5 phone:relative phone:gap-3">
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
        {/* A new track's words come in softly, with its cover. */}
        <div key={track?.id ?? "none"} className="text-in min-w-0">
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
          {/* In a narrow window a notice keeps its words: its «Вернуть» moves to the line below.
              On a phone there is room for one line: the short words, «Вернуть» beside them. */}
          <span
            role="status"
            className={`flex min-w-0 font-bold text-[13px] max-[1100px]:flex-wrap phone:flex-nowrap ${notice ? "text-fg" : "text-fg-muted"}`}
          >
            {notice ? (
              <>
                <span
                  className="truncate max-[1100px]:line-clamp-2 max-[1100px]:basis-full max-[1100px]:whitespace-normal max-[1100px]:leading-tight phone:line-clamp-1 phone:basis-auto"
                  title={notice}
                >
                  {noticeShort ? (
                    <>
                      <span className="max-[1100px]:hidden">{notice}</span>
                      <span className="hidden max-[1100px]:inline">{noticeShort}</span>
                    </>
                  ) : (
                    notice
                  )}
                </span>
                {noticeAction && (
                  <button
                    type="button"
                    onClick={() => {
                      noticeAction.run();
                      say(null);
                    }}
                    className="ml-2 shrink-0 font-extrabold text-glow-1 underline-offset-2 hover:underline max-[1100px]:ml-0 phone:relative phone:z-10 phone:ml-2"
                  >
                    {noticeAction.label}
                  </button>
                )}
              </>
            ) : track ? (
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
        {/* On a phone the whole track is the way to «Сейчас играет» (the cover is that way for
            the keyboard); only a notice's «Вернуть» stays its own. */}
        {track && (
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => usePanels.getState().showFull(true)}
            className="absolute inset-0 hidden phone:block"
          />
        )}
      </div>

      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-[22px] phone:flex">
        <div className="flex items-center gap-1.5 phone:gap-0">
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
            className={`${iconButton} phone:size-11 phone:text-fg`}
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
          onClick={() => track && toggleLike(track, liked)}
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
                {row.key && (
                  <kbd className="font-bold font-sans text-[12px] text-fg-faint">{row.key}</kbd>
                )}
              </button>
            ))}
            <span aria-hidden="true" className="mx-3 my-1.5 h-px bg-tint/[0.08]" />
            <SpeedSleep />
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
