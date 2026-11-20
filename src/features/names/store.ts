import { useMemo } from "react";
import { create } from "zustand";
import type { Track } from "@/api/types";
import { type CleanName, cleanName, skeleton } from "@/features/names/clean";

// Which name a track is shown by: its real one (on by default), or the one
// it was uploaded with — for every track (the switch) or for one track
// («Как загружено» in its menu). Nothing changes on SoundCloud; the
// upload's own name is always one press away.

const KEY = "cloudify.names";

interface Kept {
  on: boolean;
  /** Tracks shown as uploaded, by hand. */
  asUploaded: number[];
}

function read(): Kept {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    return {
      on: typeof kept?.on === "boolean" ? kept.on : true,
      asUploaded: Array.isArray(kept?.asUploaded)
        ? kept.asUploaded.filter((id): id is number => typeof id === "number")
        : [],
    };
  } catch {
    return { on: true, asUploaded: [] };
  }
}

interface NamesState {
  on: boolean;
  asUploaded: ReadonlySet<number>;
  /** Artists the library knows, by their skeleton: a re-upload's artist keeps that spelling. */
  known: ReadonlyMap<string, string>;
  setOn: (on: boolean) => void;
  /** Shows one track as uploaded, or its real name again. */
  setUploaded: (trackId: number, uploaded: boolean) => void;
  learnArtists: (names: Iterable<string>) => void;
}

function save(state: Pick<NamesState, "on" | "asUploaded">) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ on: state.on, asUploaded: [...state.asUploaded] }));
  } catch {
    // Storage unavailable: it holds for this run.
  }
}

const first = read();

export const useNames = create<NamesState>()((set, get) => ({
  on: first.on,
  asUploaded: new Set(first.asUploaded),
  known: new Map(),
  setOn: (on) => {
    set({ on });
    save(get());
  },
  setUploaded: (trackId, uploaded) => {
    const asUploaded = new Set(get().asUploaded);
    if (uploaded) asUploaded.add(trackId);
    else asUploaded.delete(trackId);
    set({ asUploaded });
    save(get());
  },
  learnArtists: (names) => {
    const known = new Map(get().known);
    let grew = false;
    for (const name of names) {
      const key = skeleton(name);
      if (key && !known.has(key)) {
        known.set(key, name);
        grew = true;
      }
    }
    if (grew) set({ known });
  },
}));

/** How a track is shown, and how it was uploaded. */
export interface ShownName {
  title: string;
  artist: string;
  /** The shown name is not the upload's own. */
  fixed: boolean;
  /** The real name differs from the upload's (whether or not it is shown). */
  fixable: boolean;
  uploaded: { title: string; artist: string };
}

const cleaned = new Map<string, CleanName>();

function cleanOf(track: Track, known: ReadonlyMap<string, string>): CleanName {
  const uploader = track.user?.username ?? "";
  const key = `${track.id}|${track.title}|${uploader}|${known.size}`;
  let name = cleaned.get(key);
  if (!name) {
    name = cleanName(track.title, uploader, known);
    if (cleaned.size > 20_000) cleaned.clear();
    cleaned.set(key, name);
  }
  return name;
}

/** The name to show, read from the store as it is now (for code outside React). */
export function shownName(track: Track): ShownName {
  const { on, asUploaded, known } = useNames.getState();
  return nameWith(track, on, asUploaded, known);
}

function nameWith(
  track: Track,
  on: boolean,
  asUploaded: ReadonlySet<number>,
  known: ReadonlyMap<string, string>,
): ShownName {
  const uploaded = { title: track.title, artist: track.user?.username ?? "" };
  const clean = cleanOf(track, known);
  const fixed = on && clean.changed && !asUploaded.has(track.id);
  return {
    title: fixed ? clean.title : uploaded.title,
    artist: fixed ? clean.artist : uploaded.artist,
    fixed,
    fixable: clean.changed,
    uploaded,
  };
}

/** The name to show, following the switch and the track's own choice. */
export function useShownName(track: Track): ShownName {
  const on = useNames((s) => s.on);
  const own = useNames((s) => s.asUploaded.has(track.id));
  const known = useNames((s) => s.known);
  return useMemo(
    () => nameWith(track, on, own ? new Set([track.id]) : new Set(), known),
    [track, on, own, known],
  );
}

/** The same for a track that may be missing (nothing plays): `null` then. */
export function useNameOf(track: Track | null): ShownName | null {
  const on = useNames((s) => s.on);
  const own = useNames((s) => (track ? s.asUploaded.has(track.id) : false));
  const known = useNames((s) => s.known);
  return useMemo(
    () => (track ? nameWith(track, on, own ? new Set([track.id]) : new Set(), known) : null),
    [track, on, own, known],
  );
}
