import { CircleX, Pause, Play } from "lucide-react";
import { useMemo, useRef } from "react";
import type { DownloadJob, Me } from "@/api/types";
import { DownloadButton } from "@/features/downloads/DownloadButton";
import {
  cancelTrack,
  forgetCopies,
  pauseAll,
  reasonWords,
  resumeAll,
  useDownloadJobs,
  useSavedTracks,
} from "@/features/downloads/store";
import { CoverWall } from "@/features/library/CoverWall";
import { playInOrder, playShuffled, trackText } from "@/features/library/play";
import { foundLine, NoMatch, StageNote } from "@/features/library/Stage";
import { useListFilter } from "@/features/library/useListFilter";
import { SectionTitle, SectionTop } from "@/features/library/views/actions";
import { Artwork } from "@/ui/Artwork";
import { formatBytes, formatCount, plural } from "@/ui/format";

const TRACKS = ["трек", "трека", "треков"] as const;
/** The queue shows its head; the rest is counted. */
const SHOWN_JOBS = 40;

const quietPill =
  "inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-3.5 font-bold text-[13px] text-fg transition-colors duration-150 hover:bg-white/[0.16] disabled:opacity-40";

/** One download on its way: its cover, its name, how far it got or why it stopped. */
function JobRow({ job }: { job: DownloadJob }) {
  const { track, status } = job;
  const percent = Math.round(job.progress * 100);
  const line =
    status.kind === "running"
      ? `Скачивается · ${percent} %`
      : status.kind === "queued"
        ? "Ждёт очереди"
        : status.kind === "paused"
          ? `На паузе · ${percent} %`
          : reasonWords(status.reason);
  return (
    <li className="flex h-14 items-center gap-3 rounded-xl px-2.5 transition-colors duration-150 hover:bg-white/5">
      <Artwork url={track.artworkUrl} size={100} className="size-11 shrink-0 rounded-[9px]" />
      <span className="min-w-0 flex-1">
        <b
          title={track.title}
          className="block truncate font-extrabold text-[14.5px] leading-tight"
        >
          {track.title}
        </b>
        <span
          title={line}
          className={`mt-0.5 block truncate font-bold text-[13px] ${status.kind === "failed" ? "text-fg-muted" : "text-fg-faint"}`}
        >
          {track.user ? `${track.user.username} · ` : ""}
          {line}
        </span>
      </span>
      <DownloadButton track={track} look="row" />
      <button
        type="button"
        onClick={() => cancelTrack(track.id)}
        aria-label={`Отменить загрузку: ${track.title}`}
        title="Отменить загрузку"
        className="grid size-8 place-content-center rounded-full text-fg-muted transition-colors duration-150 hover:bg-white/[0.08] hover:text-fg"
      >
        <CircleX className="size-[18px]" aria-hidden="true" />
      </button>
    </li>
  );
}

/**
 * «Загрузки»: what is on its way, then every saved track as covers. They play
 * without a network, and they are only on this computer.
 */
export function DownloadsView({ me }: { me: Me }) {
  const saved = useSavedTracks();
  const jobs = useDownloadJobs();
  const tracks = useMemo(() => saved.map((one) => one.track), [saved]);
  const start = useRef<HTMLDivElement>(null);
  const { query, onQuery, shown, filtering } = useListFilter(tracks, trackText, start);
  const source = { kind: "downloads" } as const;
  const bytes = saved.reduce((sum, one) => sum + one.bytes, 0);
  const going = jobs.filter((job) => job.status.kind === "running" || job.status.kind === "queued");
  const stopped = jobs.filter(
    (job) => job.status.kind === "paused" || job.status.kind === "failed",
  );

  return (
    <>
      <SectionTop
        me={me}
        shuffle={{
          label: filtering ? "Перемешать найденное" : "Перемешать загрузки",
          run: () => playShuffled(shown, source),
          disabled: shown.length === 0,
        }}
        query={query}
        onQuery={onQuery}
        placeholder="Найти в загрузках"
        found={foundLine(filtering, shown.length, tracks.length)}
      />
      <div ref={start} />
      {jobs.length > 0 && !filtering && (
        <section aria-labelledby="downloads-going" className="mb-10">
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <SectionTitle
              id="downloads-going"
              title="Скачивается"
              count={`${formatCount(jobs.length)} ${plural(jobs.length, TRACKS)}`}
            />
            <span className="mb-[18px] flex gap-2">
              {going.length > 0 && (
                <button type="button" onClick={pauseAll} className={quietPill}>
                  <Pause className="size-4" aria-hidden="true" />
                  Пауза всем
                </button>
              )}
              {stopped.length > 0 && (
                <button type="button" onClick={resumeAll} className={quietPill}>
                  <Play className="size-4" aria-hidden="true" />
                  Продолжить все
                </button>
              )}
            </span>
          </div>
          <ul aria-label="Скачивается" className="max-w-[860px]">
            {jobs.slice(0, SHOWN_JOBS).map((job) => (
              <JobRow key={job.track.id} job={job} />
            ))}
          </ul>
          {jobs.length > SHOWN_JOBS && (
            <p className="mt-2 px-2.5 font-bold text-[13px] text-fg-faint">
              и ещё {formatCount(jobs.length - SHOWN_JOBS)} в очереди
            </p>
          )}
        </section>
      )}
      <section aria-labelledby="downloads-saved">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <SectionTitle
            id="downloads-saved"
            title="Скачано"
            count={
              filtering
                ? `нашлось ${formatCount(shown.length)}`
                : tracks.length > 0
                  ? `${formatCount(tracks.length)} ${plural(tracks.length, TRACKS)} · ${formatBytes(bytes)} · только на этом компьютере`
                  : null
            }
          />
          {tracks.length > 0 && !filtering && (
            <button
              type="button"
              onClick={() => forgetCopies(tracks)}
              className="mb-[18px] font-bold text-[13px] text-fg-muted underline-offset-2 transition-colors hover:text-fg hover:underline"
            >
              Удалить все копии
            </button>
          )}
        </div>
        {tracks.length === 0 ? (
          <StageNote text="Здесь будет то, что ты скачаешь: нажми ↓ у трека или «Скачать» у плейлиста — и он будет играть без интернета." />
        ) : shown.length === 0 ? (
          <NoMatch query={query} />
        ) : (
          <CoverWall
            tracks={shown}
            label="Загрузки"
            source={source}
            onPlay={(track) => playInOrder(shown, source, track)}
          />
        )}
      </section>
    </>
  );
}
