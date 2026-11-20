// Development only: a download queue that pretends, so the buttons, rings and
// «Загрузки» can be worked on in a browser tab. Saved tracks are kept in this
// tab's localStorage; «downloading» is a timer that fills the ring.

import { ApiError } from "@/api/invoke";
import type {
  DownloadAsked,
  DownloadEvent,
  DownloadJob,
  DownloadsListing,
  SavedTrack,
  Track,
} from "@/api/types";

const KEY = "cloudify.dev.downloads";
const MAX_RUNNING = 2;

const listeners = new Set<(event: DownloadEvent) => void>();
let jobs: DownloadJob[] = [];
let saved: SavedTrack[] = read();
let timer: ReturnType<typeof setInterval> | null = null;

function read(): SavedTrack[] {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? (kept as SavedTrack[]) : [];
  } catch {
    return [];
  }
}

function keep() {
  localStorage.setItem(KEY, JSON.stringify(saved));
}

function emit(event: DownloadEvent) {
  for (const listener of listeners) listener(event);
}

export function onDevDownloadEvent(listener: (event: DownloadEvent) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Starts waiting jobs while there is room, and moves the running ones along. */
function tick() {
  let running = jobs.filter((job) => job.status.kind === "running").length;
  for (const job of jobs) {
    if (running >= MAX_RUNNING) break;
    if (job.status.kind === "queued") {
      job.status = { kind: "running" };
      running += 1;
      emit({ kind: "job", job: { ...job } });
    }
  }
  for (const job of [...jobs]) {
    if (job.status.kind !== "running") continue;
    // `?fail=downloads` makes every third track fail halfway, as a lost network would.
    if (
      location.search.includes("fail=downloads") &&
      job.track.id % 3 === 0 &&
      job.progress > 0.5
    ) {
      job.status = { kind: "failed", reason: { kind: "network", message: "dev: no network" } };
      emit({ kind: "job", job: { ...job } });
      continue;
    }
    job.progress = Math.min(1, job.progress + 0.07 + Math.random() * 0.05);
    if (job.progress < 1) {
      emit({ kind: "job", job: { ...job } });
      continue;
    }
    jobs = jobs.filter((other) => other !== job);
    const done: SavedTrack = {
      track: job.track,
      format: "m4a",
      bytes: Math.round((job.track.durationMs / 1000) * 20_000),
      seconds: job.track.durationMs / 1000,
      addedAt: Date.now(),
    };
    saved = [done, ...saved.filter((s) => s.track.id !== job.track.id)];
    keep();
    emit({ kind: "saved", saved: done });
  }
  if (!jobs.some((job) => job.status.kind === "running" || job.status.kind === "queued")) {
    if (timer) clearInterval(timer);
    timer = null;
  }
}

function wake() {
  timer ??= setInterval(tick, 350);
}

/** The download commands' answers; `undefined` for any other command. */
export function answerDownloads(command: string, args: Record<string, unknown>): unknown {
  switch (command) {
    case "downloads": {
      const listing: DownloadsListing = { saved, jobs: jobs.map((job) => ({ ...job })) };
      return listing;
    }
    case "download_tracks": {
      const asked: DownloadAsked = { queued: 0, already: 0, refused: [] };
      for (const track of (args.tracks as Track[]) ?? []) {
        if (saved.some((s) => s.track.id === track.id)) {
          asked.already += 1;
          continue;
        }
        const job = jobs.find((other) => other.track.id === track.id);
        if (job) {
          if (job.status.kind === "paused" || job.status.kind === "failed") {
            job.status = { kind: "queued" };
            emit({ kind: "job", job: { ...job } });
            asked.queued += 1;
          } else asked.already += 1;
          continue;
        }
        if (track.access.goPlus || track.access.preview) {
          asked.refused.push({
            trackId: track.id,
            reason: { kind: "go-plus", message: "dev: Go+ is never saved" },
          });
          continue;
        }
        const fresh: DownloadJob = { track, status: { kind: "queued" }, progress: 0 };
        jobs.push(fresh);
        emit({ kind: "job", job: { ...fresh } });
        asked.queued += 1;
      }
      wake();
      return asked;
    }
    case "download_pause": {
      const job = jobs.find((other) => other.track.id === args.trackId);
      if (job && (job.status.kind === "running" || job.status.kind === "queued")) {
        job.status = { kind: "paused" };
        emit({ kind: "job", job: { ...job } });
      }
      return null;
    }
    case "download_pause_all":
      for (const job of jobs) {
        if (job.status.kind === "running" || job.status.kind === "queued") {
          job.status = { kind: "paused" };
          emit({ kind: "job", job: { ...job } });
        }
      }
      return null;
    case "download_resume": {
      const ids = args.trackIds as number[] | null;
      let count = 0;
      for (const job of jobs) {
        if (ids && !ids.includes(job.track.id)) continue;
        const network = job.status.kind === "failed" && job.status.reason.kind === "network";
        const wanted = args.onlyNetwork
          ? network
          : job.status.kind === "paused" || job.status.kind === "failed";
        if (!wanted) continue;
        job.status = { kind: "queued" };
        emit({ kind: "job", job: { ...job } });
        count += 1;
      }
      wake();
      return count;
    }
    case "download_cancel":
      jobs = jobs.filter((job) => job.track.id !== args.trackId);
      emit({ kind: "gone", trackId: Number(args.trackId) });
      return null;
    case "download_delete": {
      const ids = (args.trackIds as number[]) ?? [];
      const before = saved.length;
      saved = saved.filter((s) => !ids.includes(s.track.id));
      keep();
      for (const trackId of ids) emit({ kind: "gone", trackId });
      return before - saved.length;
    }
    case "downloads_size":
      return {
        tracks: saved.length,
        bytes: saved.reduce((sum, s) => sum + s.bytes, 0),
      };
    default:
      if (command.startsWith("download")) throw new ApiError("app", `dev: no ${command}`);
      return undefined;
  }
}
