import { useMemo } from "react";
import { create } from "zustand";
import type { Track } from "@/api/types";
import { aiNameFor, noticeName, trusted, useAiNames } from "@/features/ai/names";
import { noticeOriginal } from "@/features/catalog/store";
import { type CleanName, cleanName, skeleton } from "@/features/names/clean";
import { tr, useT } from "@/i18n";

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

/** Who every own file is listed under (`local_files::local_track` in Rust). */
const OWN_FILES = "local:artist";
/**
 * What an own file without an artist tag was stored with before the app spoke
 * more than one language; one added since is stored with no name at all.
 */
const STORED_UNNAMED = "Свой файл";

/**
 * Who uploaded a track, as shown. An own file whose tags name no artist has
 * no name of its own: it is shown as `ownFile` («Свой файл» / "My file"), in
 * the language chosen now.
 */
export function uploaderName(user: Track["user"], ownFile: string = tr().local.ownFile): string {
  if (!user) return "";
  const unnamed =
    user.urn === OWN_FILES && (user.username.trim() === "" || user.username === STORED_UNNAMED);
  return unnamed ? ownFile : user.username;
}

const cleaned = new Map<string, CleanName>();

function cleanOf(track: Track, uploader: string, known: ReadonlyMap<string, string>): CleanName {
  const key = `${track.id}|${track.title}|${uploader}|${known.size}`;
  let name = cleaned.get(key);
  if (!name) {
    name = cleanName(track.title, uploader, known);
    if (cleaned.size > 20_000) cleaned.clear();
    cleaned.set(key, name);
    // Where the rules are unsure, the AI layer (if set up and allowed) is asked, once.
    noticeName(track, uploader, name);
    // The same, for the public catalogs (when the person allowed them).
    noticeOriginal(track, uploader, name);
  }
  return name;
}

/** The name to show, read from the store as it is now (for code outside React). */
export function shownName(track: Track): ShownName {
  const { on, asUploaded, known } = useNames.getState();
  const ownFile = tr().local.ownFile;
  const ai = aiNameFor(track.id, track.title, uploaderName(track.user, ownFile));
  return nameWith(track, on, asUploaded, known, ownFile, ai);
}

function nameWith(
  track: Track,
  on: boolean,
  asUploaded: ReadonlySet<number>,
  known: ReadonlyMap<string, string>,
  ownFile: string,
  /** A model's guess the rules were unsure about, when it is sure enough. */
  ai: { artist: string; title: string } | null = null,
): ShownName {
  const uploader = uploaderName(track.user, ownFile);
  const uploaded = { title: track.title, artist: uploader };
  const rules = cleanOf(track, uploader, known);
  const clean = ai
    ? {
        ...ai,
        changed: ai.title !== uploaded.title.trim() || ai.artist !== uploaded.artist,
      }
    : rules;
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
  const ownFile = useT().local.ownFile;
  const guess = useAiNames((s) => s.names.get(track.id));
  return useMemo(() => {
    const ai = trusted(guess, track.title, uploaderName(track.user, ownFile));
    return nameWith(track, on, own ? new Set([track.id]) : new Set(), known, ownFile, ai);
  }, [track, on, own, known, ownFile, guess]);
}

/** The same for a track that may be missing (nothing plays): `null` then. */
export function useNameOf(track: Track | null): ShownName | null {
  const on = useNames((s) => s.on);
  const own = useNames((s) => (track ? s.asUploaded.has(track.id) : false));
  const known = useNames((s) => s.known);
  const ownFile = useT().local.ownFile;
  const guess = useAiNames((s) => (track ? s.names.get(track.id) : undefined));
  return useMemo(() => {
    if (!track) return null;
    const ai = trusted(guess, track.title, uploaderName(track.user, ownFile));
    return nameWith(track, on, own ? new Set([track.id]) : new Set(), known, ownFile, ai);
  }, [track, on, own, known, ownFile, guess]);
}
