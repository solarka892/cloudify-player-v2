import {
  ArrowDownToLine,
  CircleArrowDown,
  CircleX,
  Pause,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { isLocal } from "@/api/localFiles";
import type { Track } from "@/api/types";
import {
  cancelTrack,
  canRetry,
  type DownloadState,
  forgetCopies,
  pauseTrack,
  reasonWords,
  resumeTrack,
  saveTracks,
  useDownloadState,
  useDownloads,
} from "@/features/downloads/store";
import { canPlay } from "@/features/selection/engine";
import { tr, useT, type Words } from "@/i18n";

/** Why a track can never be saved, if it cannot, in the chosen language. */
export function neverSaved(track: Track): string | null {
  const never = tr().downloads.never;
  if (isLocal(track)) return never.local;
  if (track.access.goPlus || track.access.preview) return never.goPlus;
  if (!canPlay(track)) return never.unplayable;
  return null;
}

/** What a press does, said in the button's title. */
function titleOf(t: Words, state: DownloadState): string {
  const words = t.downloads.button;
  switch (state.kind) {
    case "none":
      return words.none;
    case "queued":
      return words.queued;
    case "running":
      return words.running(Math.round(state.progress * 100));
    case "paused":
      return words.paused(Math.round(state.progress * 100));
    case "failed":
      return canRetry(state.reason)
        ? words.retry(reasonWords(state.reason))
        : reasonWords(state.reason);
    case "saved":
      return words.saved;
  }
}

export function pressDownload(track: Track, state: DownloadState) {
  switch (state.kind) {
    case "none":
      void saveTracks([track]);
      return;
    case "queued":
    case "running":
      pauseTrack(track.id);
      return;
    case "paused":
      resumeTrack(track.id);
      return;
    case "failed":
      if (canRetry(state.reason)) resumeTrack(track.id);
      return;
    case "saved":
      forgetCopies([track]);
  }
}

/** How far a download got: a thin ring that fills in the music's colour. */
export function Ring({
  progress,
  size,
  quiet = false,
}: {
  progress: number;
  size: number;
  /** Paused: the filled part in white, not the music's colour. */
  quiet?: boolean;
}) {
  const stroke = Math.max(2, size / 12);
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="absolute inset-0 m-auto -rotate-90"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={stroke}
        className="stroke-tint/[0.16]"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={length}
        strokeDashoffset={length * (1 - Math.max(0.02, Math.min(1, progress)))}
        className={`transition-[stroke-dashoffset] duration-300 ease-out motion-reduce:transition-none ${quiet ? "stroke-tint/45" : "stroke-glow-1"}`}
      />
    </svg>
  );
}

/** The glyph inside the button, for every state; `hover` is the group that swaps it on pointing. */
function Glyph({ state, icon, ring }: { state: DownloadState; icon: string; ring: number }) {
  switch (state.kind) {
    case "none":
      return <ArrowDownToLine className={icon} aria-hidden="true" />;
    case "queued":
      return (
        <>
          <Ring progress={0} size={ring} />
          <ArrowDownToLine className={`${icon} scale-75 opacity-60`} aria-hidden="true" />
        </>
      );
    case "running":
      return (
        <>
          <Ring progress={state.progress} size={ring} />
          <span
            aria-hidden="true"
            className="font-extrabold text-[9.5px] text-fg tabular-nums leading-none group-hover/dl:hidden group-focus-visible/dl:hidden"
          >
            {Math.round(state.progress * 100)}
          </span>
          <Pause
            className="hidden size-3 fill-current stroke-none group-hover/dl:block group-focus-visible/dl:block"
            aria-hidden="true"
          />
        </>
      );
    case "paused":
      return (
        <>
          <Ring progress={state.progress} size={ring} quiet />
          <ArrowDownToLine className={`${icon} scale-75`} aria-hidden="true" />
        </>
      );
    case "failed":
      return <TriangleAlert className={`${icon} text-glow-1`} aria-hidden="true" />;
    case "saved":
      return (
        <>
          <CircleArrowDown
            className={`${icon} fill-glow-1 text-on-glow group-hover/dl:hidden group-focus-visible/dl:hidden`}
            aria-hidden="true"
          />
          <Trash2
            className={`${icon} hidden group-hover/dl:block group-focus-visible/dl:block`}
            aria-hidden="true"
          />
        </>
      );
  }
}

/** Whether the button should stay in sight without pointing at the row: something is going on. */
export function isBusy(state: DownloadState): boolean {
  return state.kind !== "none";
}

const LOOKS = {
  /** In a row, beside the heart: a bare 32 px round. */
  row: {
    button:
      "pointer-events-auto relative grid size-8 place-content-center rounded-full text-fg-muted transition-colors duration-150 hover:bg-tint/[0.08] hover:text-fg disabled:opacity-40 disabled:hover:bg-transparent",
    icon: "size-[18px]",
    ring: 26,
  },
  /** Over a cover, beside its heart and «…»: deep smoke with the rim. */
  tile: {
    button:
      "relative grid size-9 place-content-center rounded-full bg-[var(--color-smoke-deep)] text-fg shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 hover:bg-[var(--color-smoke-hover)] disabled:opacity-50",
    icon: "size-[18px]",
    ring: 28,
  },
  /** Among a page's 54 px rounds on the light. */
  page: {
    button:
      "relative grid size-[var(--round)] place-content-center rounded-full bg-[var(--color-smoke)] text-fg shadow-[inset_0_0_0_1px_var(--color-rim)] backdrop-blur-md transition-[background-color,scale] duration-150 hover:bg-[var(--color-smoke-hover)] active:scale-[0.97] disabled:opacity-50",
    icon: "size-[22px]",
    ring: 38,
  },
} as const;

/** One track's download, in every state, as a round that does the next sensible thing. */
export function DownloadButton({
  track,
  look,
  className = "",
}: {
  track: Track;
  look: keyof typeof LOOKS;
  className?: string;
}) {
  const t = useT();
  const state = useDownloadState(track.id);
  const never = neverSaved(track);
  const { button, icon, ring } = LOOKS[look];
  const title = never && state.kind === "none" ? never : titleOf(t, state);
  const stuck = state.kind === "failed" && !canRetry(state.reason);
  return (
    <button
      type="button"
      disabled={(never !== null && state.kind === "none") || stuck}
      onClick={() => pressDownload(track, state)}
      aria-label={`${title}: ${track.title}`}
      title={title}
      className={`group/dl ${button} ${className}`}
    >
      <Glyph state={state} icon={icon} ring={ring} />
    </button>
  );
}

/**
 * A whole list's download (a playlist, an album), as one round among the
 * page's: «Скачать» while nothing is saved, a ring while it comes in (a press
 * pauses it), the music's colour once every track that can be saved is.
 * While some of it is still on its way or paused, a «✕» beside it cancels
 * what is not in yet; what is saved stays.
 */
export function ListDownloadButton({
  tracks,
  what,
  ready,
}: {
  tracks: readonly Track[];
  /** «из «Ночной плейлист»», for the player's notice. */
  what: string;
  /** Every track of the list is in (a playlist pages in the background). */
  ready: boolean;
}) {
  const t = useT();
  const saved = useDownloads((s) => s.saved);
  const jobs = useDownloads((s) => s.jobs);
  const leaving = useDownloads((s) => s.leaving);
  const savable = tracks.filter((track) => neverSaved(track) === null);
  let have = 0;
  let coming = 0;
  let going = 0;
  const active: number[] = [];
  // Every download of the list not finished yet, paused and failed ones too: what «✕» cancels.
  const unfinished: number[] = [];
  for (const track of savable) {
    if (saved.has(track.id) && !leaving.has(track.id)) {
      have += 1;
      continue;
    }
    const job = jobs.get(track.id);
    if (job) unfinished.push(track.id);
    if (job && (job.status.kind === "running" || job.status.kind === "queued")) {
      coming += job.progress;
      going += 1;
      active.push(track.id);
    }
  }
  const all = savable.length > 0 && have === savable.length;
  const progress = savable.length > 0 ? (have + coming) / savable.length : 0;
  const { button, icon, ring } = LOOKS.page;
  const words = t.downloads.list;
  const title = !ready
    ? words.loading
    : savable.length === 0
      ? words.nothing
      : all
        ? words.all
        : going > 0
          ? t.downloads.button.running(Math.round(progress * 100))
          : have > 0
            ? words.some(have, savable.length)
            : t.downloads.button.none;
  const press = () => {
    if (all) forgetCopies(savable.filter((track) => saved.has(track.id)));
    else if (going > 0) for (const id of active) pauseTrack(id);
    else void saveTracks(tracks, what);
  };
  return (
    <>
      <button
        type="button"
        disabled={!ready || savable.length === 0}
        onClick={press}
        aria-label={title}
        title={title}
        className={`group/dl ${button}`}
      >
        {all ? (
          <>
            <CircleArrowDown
              className={`${icon} fill-glow-1 text-on-glow group-hover/dl:hidden group-focus-visible/dl:hidden`}
              aria-hidden="true"
            />
            <Trash2
              className={`${icon} hidden group-hover/dl:block group-focus-visible/dl:block`}
              aria-hidden="true"
            />
          </>
        ) : going > 0 ? (
          <>
            <Ring progress={progress} size={ring} />
            <span
              aria-hidden="true"
              className="font-extrabold text-[11px] tabular-nums leading-none group-hover/dl:hidden"
            >
              {Math.round(progress * 100)}
            </span>
            <Pause
              className="hidden size-4 fill-current stroke-none group-hover/dl:block"
              aria-hidden="true"
            />
          </>
        ) : (
          <>
            {have > 0 && <Ring progress={progress} size={ring} quiet />}
            <ArrowDownToLine className={have > 0 ? `${icon} scale-90` : icon} aria-hidden="true" />
          </>
        )}
      </button>
      {unfinished.length > 0 && (
        <button
          type="button"
          onClick={() => {
            for (const id of unfinished) cancelTrack(id);
          }}
          aria-label={words.cancel(unfinished.length)}
          title={words.cancel(unfinished.length)}
          className={button}
        >
          <CircleX className={icon} aria-hidden="true" />
        </button>
      )}
    </>
  );
}
