import { type QueryClient, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  type EarStatus,
  earStatus,
  onEarDownload,
  type SoundAlike,
  soundAlike,
  soundTwins,
} from "@/api/sound";
import type { Track } from "@/api/types";
import { type SessionPlay, type Steer, sessionAlikeRequest } from "@/features/selection/engine";
import { alikeRequest, type Twins, twinsOf } from "@/features/selection/sound";
import type { Taste } from "@/features/selection/taste";

// What the app hears in the tracks, for «Подборка»: where a desktop build can
// hear (built for a target that has it, with its model file), each heard
// track has a print, and these hooks ask how alike the candidates sound to what
// you keep and leave. Without hearing they ask one cheap question — is it
// there? — and nothing else, and the selection is exactly what it was.

/** A short key for a list of ids: the same ids give the same key. */
export function idsKey(ids: readonly number[]): string {
  return `${ids.length}:${ids.reduce((sum, id) => (sum + id) % 1e15, 0)}`;
}

/** A short key for weighed tracks: changes when a track or its weight does. */
function weighedKey(list: readonly { trackId: number; weight: number }[]): string {
  const sum = list.reduce(
    (acc, one) => (acc + one.trackId * Math.round(one.weight * 100)) % 1e15,
    0,
  );
  return `${list.length}:${sum}`;
}

const NOT_HEARING: EarStatus = {
  built: false,
  ready: false,
  model: null,
  prints: 0,
  waiting: 0,
  problem: null,
  present: false,
  download: { state: "idle" },
  bytes: 0,
  licence: "",
  source: "",
};
const NO_TWINS: Twins = new Map();
const NOTHING_ALIKE: SoundAlike = { kept: 0, left: 0, tracks: [] };
/** The session's weights fade: asked again this often while it has signals. */
const SESSION_EVERY_MS = 60_000;

/** The status's query key: one for the selection and «Настройки» alike. */
export const EAR_STATUS_KEY = ["ear", "status"] as const;

/** Whether the app can hear: asked once (and again when the model comes or goes), a refusal means no. */
export function useEarStatus(): EarStatus {
  const status = useQuery({
    queryKey: EAR_STATUS_KEY,
    queryFn: () => earStatus().catch(() => NOT_HEARING),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  return status.data ?? NOT_HEARING;
}

/**
 * How many tracks were heard, kept current while a screen shows it. Asks
 * only when hearing is ready.
 */
export function useHeardCount(): number | null {
  const ready = useEarStatus().ready;
  const status = useQuery({
    queryKey: ["ear", "count"],
    queryFn: earStatus,
    enabled: ready,
    staleTime: 0,
    refetchInterval: 30_000,
    retry: false,
  });
  if (!ready) return null;
  return status.data?.prints ?? null;
}

/**
 * Follows the model's download for the whole window: its progress goes into
 * the status, and at its end everything about hearing is asked again — so
 * «Подборка» starts hearing at once, wherever the window is.
 */
export function watchEarDownload(client: QueryClient): () => void {
  return onEarDownload((download) => {
    client.setQueryData<EarStatus>(EAR_STATUS_KEY, (old) => (old ? { ...old, download } : old));
    if (download.state !== "downloading") void client.invalidateQueries({ queryKey: ["ear"] });
  });
}

export interface Hearing {
  /** The long memory's answer, the session's, and the twins; nothing where the app cannot hear. */
  alike: SoundAlike | null;
  sessionAlike: SoundAlike | null;
  twins: Twins;
}

/**
 * The prints' answers for these candidates: against the diary's long memory,
 * against this session's presses and plays, and which of them are one recording.
 */
export function useHearing(
  ids: readonly number[],
  taste: Taste | null,
  steers: readonly Steer[],
  heard: readonly SessionPlay[],
  likes: readonly Track[],
): Hearing {
  const ready = useEarStatus().ready;
  const idKey = useMemo(() => idsKey(ids), [ids]);

  const request = useMemo(() => alikeRequest(taste), [taste]);
  const tasteKey = useMemo(
    () => `${weighedKey(request.kept)}/${weighedKey(request.left)}`,
    [request],
  );
  const long = useQuery({
    queryKey: ["ear", "alike", idKey, tasteKey],
    queryFn: () => soundAlike([...ids], request.kept, request.left),
    enabled: ready && ids.length > 0 && request.kept.length > 0,
    staleTime: 5 * 60_000,
    placeholderData: (previous) => previous,
    retry: false,
  });

  const twins = useQuery({
    queryKey: ["ear", "twins", idKey],
    queryFn: async () => twinsOf(await soundTwins([...ids])),
    enabled: ready && ids.length > 0,
    staleTime: 5 * 60_000,
    placeholderData: (previous) => previous,
    retry: false,
  });

  // The session: which presses and plays there are. Their weights fade, so the
  // request is made when asked, with the engine's own numbers for that moment.
  const signalsKey = useMemo(
    () =>
      [
        ...steers.map((steer) => `${steer.kind}${steer.track.id}@${steer.at}`),
        ...heard.map((play) => `${play.how}${play.track.id}@${play.at}`),
      ].join(","),
    [steers, heard],
  );
  const likedIds = useMemo(() => new Set(likes.map((track) => track.id)), [likes]);
  const hasSignals = steers.length > 0 || heard.length > 0;
  const session = useQuery({
    queryKey: ["ear", "session", idKey, signalsKey],
    queryFn: () => {
      const asked = sessionAlikeRequest(steers, heard, Date.now(), likedIds);
      // Everything faded: nothing to compare with, so nothing is asked.
      if (asked.kept.length === 0 && asked.left.length === 0) return NOTHING_ALIKE;
      return soundAlike([...ids], asked.kept, asked.left);
    },
    enabled: ready && ids.length > 0 && hasSignals,
    staleTime: SESSION_EVERY_MS,
    refetchInterval: SESSION_EVERY_MS,
    placeholderData: (previous) => previous,
    retry: false,
  });

  return {
    alike: ready ? (long.data ?? null) : null,
    sessionAlike: ready && hasSignals ? (session.data ?? null) : null,
    twins: ready ? (twins.data ?? NO_TWINS) : NO_TWINS,
  };
}
