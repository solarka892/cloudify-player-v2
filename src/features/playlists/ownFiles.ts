import type { QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { create } from "zustand";
import { isLocal, localFiles } from "@/api/localFiles";
import type { Playlist, Track } from "@/api/types";
import { LOCAL_KEY, useLocalFiles } from "@/features/local/queries";
import { usePlayer } from "@/features/player/store";
import { tr } from "@/i18n";

// Own files inside your own SoundCloud playlists. SoundCloud cannot hold a
// file of this computer, so the app keeps, per account and playlist, which
// own files are in it and where: each sits right after a SoundCloud track
// (`after`, `null`: before all of them). Anchored to a neighbour, a file keeps
// its place when the playlist changes on SoundCloud; a neighbour gone, it
// moves to the end. Files of one anchor stand in the order kept here.
// Like the own files themselves, this stays on this computer.

export interface OwnInPlaylist {
  trackId: number;
  /** The SoundCloud track it follows; `null`: the playlist's start. */
  after: number | null;
}

type Placed = Readonly<Record<number, readonly OwnInPlaylist[]>>;

const keyOf = (userId: number) => `cloudify.playlist-files.${userId}`;

/** Whatever was stored, made safe to use. */
export function saneMap(value: unknown): Placed {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<number, OwnInPlaylist[]> = {};
  for (const [key, list] of Object.entries(value)) {
    const id = Number(key);
    if (!Number.isSafeInteger(id) || !Array.isArray(list)) continue;
    const entries = list.filter(
      (one): one is OwnInPlaylist =>
        typeof one === "object" &&
        one !== null &&
        Number.isSafeInteger(one.trackId) &&
        (one.after === null || Number.isSafeInteger(one.after)),
    );
    if (entries.length > 0) out[id] = entries.map(({ trackId, after }) => ({ trackId, after }));
  }
  return out;
}

function load(userId: number): Placed {
  try {
    return saneMap(JSON.parse(localStorage.getItem(keyOf(userId)) ?? "{}"));
  } catch {
    return {};
  }
}

function save(userId: number | null, placed: Placed) {
  if (userId === null) return;
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(placed));
  } catch {
    usePlayer.getState().say(tr().playlists.ownFiles.notSaved);
  }
}

interface State {
  userId: number | null;
  placed: Placed;
  attach: (userId: number) => void;
  /** Puts a file at the playlist's end (after `last`); `false` when it is there already. */
  add: (playlistId: number, trackId: number, last: number | null) => boolean;
  /** Takes a file out; returns what puts it back where it was. */
  remove: (playlistId: number, trackId: number) => (() => void) | null;
  /** Re-anchors the playlist's files to the order the page now shows. */
  follow: (playlistId: number, order: readonly Track[]) => void;
}

function withList(placed: Placed, playlistId: number, list: readonly OwnInPlaylist[]): Placed {
  const next = { ...placed };
  if (list.length === 0) delete next[playlistId];
  else next[playlistId] = list;
  return next;
}

export const usePlaylistFiles = create<State>()((set, get) => {
  const put = (placed: Placed) => {
    set({ placed });
    save(get().userId, placed);
  };
  return {
    userId: null,
    placed: {},
    attach: (userId) => {
      if (get().userId === userId) return;
      set({ userId, placed: load(userId) });
    },
    add: (playlistId, trackId, last) => {
      const list = get().placed[playlistId] ?? [];
      if (list.some((one) => one.trackId === trackId)) return false;
      put(withList(get().placed, playlistId, [...list, { trackId, after: last }]));
      return true;
    },
    remove: (playlistId, trackId) => {
      const list = get().placed[playlistId] ?? [];
      const at = list.findIndex((one) => one.trackId === trackId);
      const gone = list[at];
      if (!gone) return null;
      put(
        withList(
          get().placed,
          playlistId,
          list.filter((_, i) => i !== at),
        ),
      );
      return () => {
        const now = get().placed[playlistId] ?? [];
        if (now.some((one) => one.trackId === trackId)) return;
        const back = [...now];
        back.splice(Math.min(at, back.length), 0, gone);
        put(withList(get().placed, playlistId, back));
      };
    },
    follow: (playlistId, order) => {
      if (!get().placed[playlistId]) return;
      put(withList(get().placed, playlistId, anchorsOf(order)));
    },
  };
});

/** Each own file of `order` anchored to the SoundCloud track before it, in that order. */
export function anchorsOf(order: readonly Track[]): OwnInPlaylist[] {
  const out: OwnInPlaylist[] = [];
  let after: number | null = null;
  for (const track of order) {
    if (isLocal(track)) out.push({ trackId: track.id, after });
    else after = track.id;
  }
  return out;
}

/**
 * SoundCloud's tracks with the own files put in their places: after their
 * anchor, or at the end when it is gone. A file no longer on this computer
 * (`files` lacks it) is left out.
 */
export function withOwnFiles(
  tracks: readonly Track[],
  entries: readonly OwnInPlaylist[] | undefined,
  files: readonly Track[] | undefined,
): Track[] {
  if (!entries || entries.length === 0 || !files) return [...tracks];
  const byId = new Map(files.map((file) => [file.id, file]));
  const ids = new Set(tracks.map((track) => track.id));
  const after = new Map<number | null, Track[]>();
  const tail: Track[] = [];
  for (const entry of entries) {
    const file = byId.get(entry.trackId);
    if (!file) continue;
    if (entry.after !== null && !ids.has(entry.after)) {
      tail.push(file);
      continue;
    }
    const list = after.get(entry.after);
    if (list) list.push(file);
    else after.set(entry.after, [file]);
  }
  const out: Track[] = [...(after.get(null) ?? [])];
  for (const track of tracks) {
    out.push(track);
    const mine = after.get(track.id);
    if (mine) {
      out.push(...mine);
      // A track twice in a playlist: its files follow its first copy only.
      after.delete(track.id);
    }
  }
  return [...out, ...tail];
}

/** The playlist's tracks with its own files in place; the same tracks when it has none. */
export function useWithOwnFiles(playlistId: number, tracks: readonly Track[]): readonly Track[] {
  const entries = usePlaylistFiles((s) => s.placed[playlistId]);
  const files = useLocalFiles().data;
  return useMemo(
    () => (entries ? withOwnFiles(tracks, entries, files) : tracks),
    [tracks, entries, files],
  );
}

/** A whole playlist's tracks with its own files in place, for playing it without opening it. */
export async function withOwnTracks(client: QueryClient, playlist: Playlist): Promise<Track[]> {
  const tracks = playlist.tracks ?? [];
  const entries = usePlaylistFiles.getState().placed[playlist.id];
  if (!entries) return tracks;
  const files = await client.ensureQueryData({
    queryKey: LOCAL_KEY,
    queryFn: localFiles,
    staleTime: Number.POSITIVE_INFINITY,
  });
  return withOwnFiles(tracks, entries, files);
}
