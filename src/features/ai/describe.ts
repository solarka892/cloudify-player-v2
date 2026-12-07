import { useEffect } from "react";
import { create } from "zustand";
import { aiDescribe, aiDescriptions, type DescribeAsk, type TrackDescription } from "@/api/ai";
import { isLocal } from "@/api/localFiles";
import type { Track } from "@/api/types";
import { aiReady, ensureAi, useAi } from "@/features/ai/store";
import type { Pool } from "@/features/selection/engine";
import { useSelectionSession } from "@/features/selection/session";

// «Описание треков»: a fresh upload has no plays to learn from and, until it
// is measured, no sound either — only the words around it. When the model
// may, the selection's fresh candidates get a short description from those
// words (energy, darkness, language, genre, mood), kept on this computer.
// Nothing here changes what plays: the selection can read it as one more
// signal (`descriptionOf`, `loadDescriptions`), and its own code decides.

/** A track with fewer plays on SoundCloud than this is fresh: nothing else says what it is. */
export const FRESH_PLAYS = 1000;
/** At most this many are described per new set of candidates. */
const PER_ROUND = 30;
const WAIT_MS = 5000;

/** The selection's candidates worth describing: fresh, not own files, not measured, not asked yet. */
export function freshCandidates(
  pools: readonly Pool[],
  measured: ReadonlyMap<number, unknown> | undefined,
  asked: ReadonlySet<number>,
  limit = PER_ROUND,
): Track[] {
  const picked = new Map<number, Track>();
  for (const pool of pools) {
    for (const track of pool.tracks) {
      if (picked.size >= limit) return [...picked.values()];
      if (picked.has(track.id) || asked.has(track.id) || isLocal(track)) continue;
      if (measured?.has(track.id)) continue;
      if ((track.playbackCount ?? 0) >= FRESH_PLAYS) continue;
      picked.set(track.id, track);
    }
  }
  return [...picked.values()];
}

/** What goes out for a track: what SoundCloud says about it, nothing about the listener. */
export function askOf(track: Track): DescribeAsk {
  return {
    trackId: track.id,
    title: track.title,
    uploader: track.user?.username ?? "",
    genre: track.genre,
    tags: track.tags.slice(0, 10),
    description: track.description,
  };
}

interface DescriptionsState {
  known: ReadonlyMap<number, TrackDescription>;
  add: (found: readonly TrackDescription[]) => void;
  clear: () => void;
}

export const useDescriptions = create<DescriptionsState>()((set, get) => ({
  known: new Map(),
  add: (found) => {
    if (found.length === 0) return;
    const known = new Map(get().known);
    for (const one of found) known.set(one.trackId, one);
    set({ known });
  },
  clear: () => set({ known: new Map() }),
}));

/**
 * A track's description, if one is known in this run — for the selection to
 * lean on: `energy` (0 calm … 1 intense) and `darkness` (0 light … 1 dark)
 * line up with its two mood sliders; weigh it by `confidence`, and prefer a
 * measured sound where there is one.
 */
export function descriptionOf(trackId: number): TrackDescription | undefined {
  return useDescriptions.getState().known.get(trackId);
}

/** Reads the kept descriptions of these tracks from this computer (no model, no network). */
export async function loadDescriptions(
  trackIds: readonly number[],
): Promise<ReadonlyMap<number, TrackDescription>> {
  const missing = trackIds.filter((id) => !useDescriptions.getState().known.has(id));
  if (missing.length > 0) {
    const found = await aiDescriptions(missing).catch(() => []);
    useDescriptions.getState().add(found);
  }
  return useDescriptions.getState().known;
}

const asked = new Set<number>();

async function describeRound(
  pools: readonly Pool[],
  measured: ReadonlyMap<number, unknown> | undefined,
) {
  const view = await ensureAi();
  const fresh = freshCandidates(pools, measured, asked);
  if (fresh.length === 0) return;
  // What was described before comes from this computer, whatever the setup is now.
  await loadDescriptions(fresh.map((track) => track.id));
  if (!aiReady(view, "describe")) return;
  const unknown = fresh.filter((track) => !useDescriptions.getState().known.has(track.id));
  if (unknown.length === 0) return;
  for (const track of unknown) asked.add(track.id);
  const answer = await aiDescribe(unknown.map(askOf)).catch(() => null);
  if (answer?.status === "ok") useDescriptions.getState().add(answer.value);
  // Not answered (cap, offline, a bad answer): asked again in a later run.
  else for (const track of unknown) asked.delete(track.id);
}

/**
 * Describes the selection's fresh candidates in the background, a few
 * seconds after they change. Mounted once by the shell.
 */
export function useDescribeInBackground() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const later = () => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        const base = useSelectionSession.getState().base;
        if (base) void describeRound(base.pools, base.sounds);
      }, WAIT_MS);
    };
    const offSession = useSelectionSession.subscribe((now, before) => {
      if (now.base?.pools !== before.base?.pools) later();
    });
    // Allowed just now: the candidates as they are get their turn.
    const offAi = useAi.subscribe((now, before) => {
      if (aiReady(now.view, "describe") && !aiReady(before.view, "describe")) later();
    });
    later();
    return () => {
      offSession();
      offAi();
      if (timer !== null) clearTimeout(timer);
    };
  }, []);
}
