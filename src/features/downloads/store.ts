import { useMemo } from "react";
import { create } from "zustand";
import {
  cancelDownload,
  deleteDownloads,
  downloads,
  downloadTracks,
  onDownloadEvent,
  pauseAllDownloads,
  pauseDownload,
  resumeDownloads,
} from "@/api/downloads";
import { ApiError } from "@/api/invoke";
import type {
  DownloadEvent,
  DownloadJob,
  DownloadReason,
  DownloadsListing,
  SavedTrack,
  Track,
} from "@/api/types";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useConnection, useProblems } from "@/features/problems/store";
import { formatCount, plural } from "@/ui/format";

// Saved tracks and the download queue, as Rust reports them: the whole
// picture once at start, then every change through the `downloads` event.

/** How long «Вернуть» is offered after a copy is deleted; the file goes after it. */
const TAKE_BACK_MS = 7000;

interface DownloadsState {
  ready: boolean;
  /** Newest first. */
  saved: ReadonlyMap<number, SavedTrack>;
  /** In the order they were asked for. */
  jobs: ReadonlyMap<number, DownloadJob>;
  /** Copies deleted while «Вернуть» is still on offer: shown as gone, deleted when it runs out. */
  leaving: ReadonlySet<number>;
  load: (listing: DownloadsListing) => void;
  apply: (event: DownloadEvent) => void;
}

export const useDownloads = create<DownloadsState>()((set) => ({
  ready: false,
  saved: new Map(),
  jobs: new Map(),
  leaving: new Set(),
  load: (listing) =>
    set({
      ready: true,
      saved: new Map(listing.saved.map((saved) => [saved.track.id, saved])),
      jobs: new Map(listing.jobs.map((job) => [job.track.id, job])),
    }),
  apply: (event) =>
    set((s) => {
      switch (event.kind) {
        case "job": {
          const jobs = new Map(s.jobs);
          jobs.set(event.job.track.id, event.job);
          return { jobs };
        }
        case "saved": {
          const id = event.saved.track.id;
          const jobs = new Map(s.jobs);
          jobs.delete(id);
          const others = [...s.saved].filter(([key]) => key !== id);
          return { jobs, saved: new Map([[id, event.saved], ...others]) };
        }
        case "gone": {
          if (!s.jobs.has(event.trackId) && !s.saved.has(event.trackId)) return s;
          const jobs = new Map(s.jobs);
          jobs.delete(event.trackId);
          const saved = new Map(s.saved);
          saved.delete(event.trackId);
          return { jobs, saved };
        }
      }
    }),
}));

/** Where one track stands. */
export type DownloadState =
  | { kind: "none" }
  | { kind: "saved"; saved: SavedTrack }
  | { kind: "queued" | "running" | "paused"; progress: number }
  | { kind: "failed"; reason: DownloadReason; progress: number };

const NONE: DownloadState = { kind: "none" };

function stateOf(saved: SavedTrack | undefined, job: DownloadJob | undefined): DownloadState {
  if (saved) return { kind: "saved", saved };
  if (!job) return NONE;
  if (job.status.kind === "failed") {
    return { kind: "failed", reason: job.status.reason, progress: job.progress };
  }
  return { kind: job.status.kind, progress: job.progress };
}

/** Where a track stands, for its button. */
export function useDownloadState(trackId: number): DownloadState {
  const saved = useDownloads((s) => (s.leaving.has(trackId) ? undefined : s.saved.get(trackId)));
  const job = useDownloads((s) => s.jobs.get(trackId));
  return useMemo(() => stateOf(saved, job), [saved, job]);
}

/** The saved copy the player may play instead of streaming. */
export function savedCopy(trackId: number): SavedTrack | null {
  const s = useDownloads.getState();
  return s.leaving.has(trackId) ? null : (s.saved.get(trackId) ?? null);
}

/** Saved tracks, newest first, without those on their way out. */
export function useSavedTracks(): SavedTrack[] {
  const saved = useDownloads((s) => s.saved);
  const leaving = useDownloads((s) => s.leaving);
  return useMemo(
    () => [...saved.values()].filter((one) => !leaving.has(one.track.id)),
    [saved, leaving],
  );
}

/** Downloads not finished yet, in order. */
export function useDownloadJobs(): DownloadJob[] {
  const jobs = useDownloads((s) => s.jobs);
  return useMemo(() => [...jobs.values()], [jobs]);
}

/** Plain words for why a download stopped. */
export function reasonWords(reason: DownloadReason): string {
  switch (reason.kind) {
    case "go-plus":
      return "Go+ не скачивается: без подписки это 30 секунд, а с ней файл пережил бы подписку";
    case "encrypted":
      return "SoundCloud отдаёт этот трек только зашифрованным — сохранить его нельзя";
    case "network":
      return "Пропала сеть — продолжу сам, когда она вернётся";
    case "not-available":
      return "SoundCloud не отдаёт этот трек здесь";
    case "forbidden":
    case "bot-filtered":
      return "SoundCloud не дал скачать этот трек";
    case "not-found":
      return "Трека больше нет на SoundCloud";
    case "rate-limited":
      return "SoundCloud просит подождать — попробуй чуть позже";
    case "unauthorized":
      return "Вход устарел — войди заново, и загрузка пойдёт дальше";
    case "storage":
      return "Не получилось записать файл: может, на диске нет места";
    case "decode":
      return "SoundCloud прислал звук в незнакомом виде";
    default:
      return "Загрузка не удалась";
  }
}

/** Whether pressing again could help. */
export function canRetry(reason: DownloadReason): boolean {
  return reason.kind !== "go-plus" && reason.kind !== "encrypted" && reason.kind !== "not-found";
}

const tracksWord = (n: number) => `${formatCount(n)} ${plural(n, ["трек", "трека", "треков"])}`;

function say(text: string) {
  usePlayer.getState().say(text);
}

function failed(title: string, error: unknown) {
  const refused = ApiError.from(error);
  useProblems.getState().add({
    id: "downloads",
    kind: "action",
    title,
    text: `${title}: ${refused.kind === "storage" ? "папка загрузок не открылась." : refused.message}`,
    short: title,
    error: refused,
    cause: error,
  });
}

/**
 * Puts tracks in the queue and says what happened in the player's notice;
 * `what` names the list they came from («из «Ночной плейлист»»).
 */
export async function saveTracks(tracks: readonly Track[], what?: string): Promise<void> {
  const { saved, jobs, leaving } = useDownloads.getState();
  // A copy on its way out comes back instead of being fetched again.
  const back = tracks.filter((track) => leaving.has(track.id));
  if (back.length > 0) restore(back.map((track) => track.id));
  const wanted = tracks.filter((track) => !saved.has(track.id) || leaving.has(track.id));
  const fresh = wanted.filter((track) => !leaving.has(track.id));
  if (fresh.length === 0) {
    if (back.length === 0) {
      const busy = tracks.some((track) => jobs.has(track.id));
      say(tracks.length === 1 ? (busy ? "Уже скачивается" : "Уже скачано") : "Всё уже скачано");
    }
    return;
  }
  try {
    const asked = await downloadTracks(fresh);
    const first = fresh[0];
    const refused = asked.refused.length;
    if (fresh.length === 1 && first) {
      const reason = asked.refused[0]?.reason;
      say(
        reason
          ? `«${first.title}» — ${reasonWords(reason).toLowerCase()}`
          : asked.queued > 0
            ? `Скачиваю «${first.title}»`
            : "Уже скачивается",
      );
      return;
    }
    const parts = [
      asked.queued > 0 ? `Скачиваю ${tracksWord(asked.queued)}${what ? ` ${what}` : ""}` : null,
      refused > 0 ? `${tracksWord(refused)} не скачать (Go+ или под замком)` : null,
      asked.queued === 0 && refused === 0 ? "Всё уже скачано или скачивается" : null,
    ];
    say(parts.filter(Boolean).join(" · "));
  } catch (error) {
    failed("Не получилось скачать", error);
  }
}

/** Pauses a running or waiting download. */
export function pauseTrack(trackId: number) {
  pauseDownload(trackId).catch((error) => failed("Загрузка не встала на паузу", error));
}

/** Lets a paused or failed download go on. */
export function resumeTrack(trackId: number) {
  resumeDownloads([trackId]).catch((error) => failed("Загрузка не пошла дальше", error));
}

export function pauseAll() {
  pauseAllDownloads().catch((error) => failed("Загрузки не встали на паузу", error));
}

export function resumeAll() {
  resumeDownloads(null).catch((error) => failed("Загрузки не пошли дальше", error));
}

/** Stops a download and forgets what it fetched. */
export function cancelTrack(trackId: number) {
  cancelDownload(trackId).catch((error) => failed("Загрузка не отменилась", error));
}

const pending = new Map<number, ReturnType<typeof setTimeout>>();

function restore(ids: readonly number[]) {
  for (const id of ids) {
    clearTimeout(pending.get(id));
    pending.delete(id);
  }
  useDownloads.setState((s) => {
    const leaving = new Set(s.leaving);
    for (const id of ids) leaving.delete(id);
    return { leaving };
  });
}

/** The copy goes; the player lets go of it first if it is playing it right now. */
function deleteNow(ids: readonly number[]) {
  const playing = currentTrack(usePlayer.getState())?.id;
  const later = ids.filter((id) => id === playing);
  const now = ids.filter((id) => id !== playing);
  for (const id of ids) pending.delete(id);
  if (now.length > 0) {
    deleteDownloads(now)
      .catch((error) => failed("Скачанное не удалилось", error))
      .finally(() => restore(now));
  }
  for (const id of later) {
    const stop = usePlayer.subscribe((s) => {
      if (currentTrack(s)?.id === id) return;
      stop();
      deleteNow([id]);
    });
  }
}

/**
 * Deletes saved copies with «Вернуть»: they leave every list at once, and the
 * files go only when «Вернуть» is no longer offered.
 */
export function forgetCopies(tracks: readonly Pick<Track, "id" | "title">[]) {
  const ids = tracks.map((track) => track.id);
  if (ids.length === 0) return;
  useDownloads.setState((s) => ({ leaving: new Set([...s.leaving, ...ids]) }));
  for (const id of ids) {
    clearTimeout(pending.get(id));
    pending.set(
      id,
      setTimeout(() => deleteNow([id]), TAKE_BACK_MS),
    );
  }
  const first = tracks[0];
  usePlayer
    .getState()
    .say(
      tracks.length === 1 && first
        ? `Удалил скачанное: «${first.title}»`
        : `Удалил скачанное: ${tracksWord(tracks.length)}`,
      { label: "Вернуть", run: () => restore(ids) },
      "Удалил скачанное",
    );
}

/** A window that goes away still deletes what it promised to. */
function deleteLeavingNow() {
  const ids = [...pending.keys()];
  for (const id of ids) clearTimeout(pending.get(id));
  pending.clear();
  if (ids.length > 0) void deleteDownloads(ids).catch(() => {});
}

/**
 * Started once by the shell: reads the picture, follows its changes, and
 * lets what a lost network stopped go on when it comes back.
 */
export function startDownloads(): () => void {
  let alive = true;
  const stopEvents = onDownloadEvent((event) => {
    useDownloads.getState().apply(event);
    if (event.kind === "job" && event.job.status.kind === "failed") {
      const { reason } = event.job.status;
      if (reason.kind !== "network") {
        const failedJobs = [...useDownloads.getState().jobs.values()].filter(
          (job) => job.status.kind === "failed" && job.status.reason.kind !== "network",
        ).length;
        useProblems.getState().add({
          id: "downloads-failed",
          kind: "action",
          title: failedJobs > 1 ? `Не скачались ${tracksWord(failedJobs)}` : "Трек не скачался",
          text: `«${event.job.track.title}»: ${reasonWords(reason)}. Причина каждого — в «Загрузках».`,
          short: "Не скачалось",
          error: new ApiError(
            reason.kind === "go-plus" || reason.kind === "encrypted"
              ? "not-available"
              : reason.kind,
            reason.message,
          ),
          cause: reason,
        });
      }
    }
  });
  downloads()
    .then((listing) => {
      if (alive) useDownloads.getState().load(listing);
    })
    .catch((error) => {
      if (alive) failed("Загрузки не открылись", error);
    });
  const stopConnection = useConnection.subscribe((s, before) => {
    if (before.offline && !s.offline) void resumeDownloads(null, true).catch(() => {});
  });
  window.addEventListener("pagehide", deleteLeavingNow);
  return () => {
    alive = false;
    stopEvents();
    stopConnection();
    window.removeEventListener("pagehide", deleteLeavingNow);
  };
}
