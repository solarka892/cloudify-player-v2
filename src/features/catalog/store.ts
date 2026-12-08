import { useEffect } from "react";
import { create } from "zustand";
import { catalogOriginal, type Original } from "@/api/catalog";
import { isLocal } from "@/api/localFiles";
import type { Track } from "@/api/types";
import { doubtful, useAiNames } from "@/features/ai/names";
import type { CleanName } from "@/features/names/clean";

// «Оригинал перезалива»: the real name, album and cover of a re-upload, from
// the public catalogs of iTunes, Deezer and MusicBrainz. Off until the person
// turns it on (`cloudify.catalog`): then only the artist's and the song's
// names and the length go out, once per track (Rust keeps the answer). A
// sure answer for an upload the rules were unsure about is shown like any
// real name, so «как загружено» takes it back the same way.

const KEY = "cloudify.catalog";
/** Between two tracks asked about: the catalogs are free and ask for manners. */
const PAUSE_MS = 1500;
/** Doubtful uploads remembered for when the lookup gets turned on later. */
const REMEMBERED = 500;

function savedOn(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

interface CatalogState {
  on: boolean;
  setOn: (on: boolean) => void;
  /** What the catalogs said, by track (only the tracks that were found). */
  originals: ReadonlyMap<number, Original>;
}

export const useCatalog = create<CatalogState>()((set) => ({
  on: savedOn(),
  setOn: (on) => {
    set({ on });
    try {
      localStorage.setItem(KEY, on ? "on" : "off");
    } catch {
      // Storage unavailable: the switch holds for this run.
    }
    if (on) for (const ask of doubts.values()) enqueue(ask);
  },
  originals: new Map(),
}));

interface Ask {
  track: Track;
  uploader: string;
  /** Who sings it, when the upload says; empty when it does not. */
  artist: string;
  title: string;
}

const doubts = new Map<number, Ask>();
const queued = new Set<number>();
const done = new Set<number>();
const waiting: Ask[] = [];
let running = false;

function enqueue(ask: Ask) {
  const id = ask.track.id;
  if (!useCatalog.getState().on || queued.has(id) || done.has(id)) return;
  queued.add(id);
  waiting.push(ask);
  if (!running) void drain();
}

async function drain() {
  running = true;
  try {
    while (waiting.length > 0 && useCatalog.getState().on) {
      const ask = waiting.shift();
      if (!ask) break;
      queued.delete(ask.track.id);
      const found = await catalogOriginal(
        ask.track.id,
        ask.artist,
        ask.title,
        ask.track.fullDurationMs / 1000,
      ).catch(() => undefined);
      // An error (no network, a catalog down) is asked again another time.
      if (found === undefined) continue;
      done.add(ask.track.id);
      if (found) keep(ask, found);
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
  } finally {
    running = false;
  }
}

function keep(ask: Ask, found: Original) {
  const originals = new Map(useCatalog.getState().originals);
  originals.set(ask.track.id, found);
  useCatalog.setState({ originals });
  // A sure one names the upload where the rules were unsure: through the same
  // door a model's guess uses, with the same bar (`TRUST`).
  if (doubts.has(ask.track.id)) {
    useAiNames.getState().add(
      [
        {
          trackId: ask.track.id,
          artist: found.artist,
          title: found.title,
          tags: [],
          confidence: found.confidence,
        },
      ],
      [{ trackId: ask.track.id, title: ask.track.title, uploader: ask.uploader }],
    );
  }
}

/**
 * The names store tells this about every name the rules made (once per
 * upload): a doubtful one is looked up when the lookup is on. Never waits.
 */
export function noticeOriginal(track: Track, uploader: string, clean: CleanName) {
  if (isLocal(track) || doubts.has(track.id)) return;
  if (!doubtful(track.title, uploader, clean)) return;
  if (doubts.size >= REMEMBERED) {
    const oldest = doubts.keys().next().value;
    if (oldest !== undefined) doubts.delete(oldest);
  }
  const ask = { track, uploader, artist: "", title: clean.title };
  doubts.set(track.id, ask);
  enqueue(ask);
}

/**
 * The original of a track whose name was cleaned, for its page: asked once
 * when the lookup is on, `null` while unknown or when no catalog has it.
 */
export function useOriginal(
  track: Track,
  real: { artist: string; title: string; fixed: boolean },
): Original | null {
  const on = useCatalog((s) => s.on);
  const found = useCatalog((s) => s.originals.get(track.id) ?? null);
  const { artist, title, fixed } = real;
  useEffect(() => {
    if (!on || !fixed || isLocal(track)) return;
    enqueue({ track, uploader: track.user?.username ?? "", artist, title });
  }, [on, fixed, track, artist, title]);
  return on ? found : null;
}
