import { useMemo, useState } from "react";
import type { Playlist, Track, User } from "@/api/types";
import { shownName } from "@/features/names/store";

// The order a library list is shown in. «Как добавлено» is the list as it
// came (newest first, the way SoundCloud keeps it); the rest sort a copy, so
// what plays from the wall follows what is seen. Each section remembers its
// own choice on this computer.

export const TRACK_SORTS = ["added", "oldest", "title", "artist", "duration"] as const;
export const PLAYLIST_SORTS = ["added", "oldest", "title", "size"] as const;
export const PEOPLE_SORTS = ["added", "name"] as const;

export type TrackSort = (typeof TRACK_SORTS)[number];
export type PlaylistSort = (typeof PLAYLIST_SORTS)[number];
export type PeopleSort = (typeof PEOPLE_SORTS)[number];
export type AnySort = TrackSort | PlaylistSort | PeopleSort;

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

function by<T>(items: readonly T[], key: (item: T) => string): T[] {
  return [...items].sort((a, b) => collator.compare(key(a), key(b)));
}

export function sortTracks(tracks: readonly Track[], sort: TrackSort): readonly Track[] {
  switch (sort) {
    case "added":
      return tracks;
    case "oldest":
      return [...tracks].reverse();
    case "title":
      return by(tracks, (track) => shownName(track).title);
    case "artist":
      // One artist's tracks together, by title inside.
      return by(tracks, (track) => `${shownName(track).artist}\u0000${shownName(track).title}`);
    case "duration":
      return [...tracks].sort((a, b) => a.durationMs - b.durationMs);
  }
}

export function sortPlaylists(playlists: readonly Playlist[], sort: PlaylistSort) {
  switch (sort) {
    case "added":
      return playlists;
    case "oldest":
      return [...playlists].reverse();
    case "title":
      return by(playlists, (playlist) => playlist.title);
    case "size":
      return [...playlists].sort((a, b) => b.trackCount - a.trackCount);
  }
}

export function sortPeople(people: readonly User[], sort: PeopleSort): readonly User[] {
  return sort === "name" ? by(people, (user) => user.username) : people;
}

const KEY = "cloudify.sort";

function saved(): Record<string, string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return value && typeof value === "object" ? (value as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** A section's order, remembered between runs; `place` names the list («likes», «downloads»…). */
export function useSort<S extends AnySort>(place: string, options: readonly S[]) {
  const [sort, setSortState] = useState<S>(() => {
    const value = saved()[place];
    return options.find((option) => option === value) ?? (options[0] as S);
  });
  const setSort = (next: S) => {
    setSortState(next);
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...saved(), [place]: next }));
    } catch {
      // Private storage unavailable: the order just won't survive a restart.
    }
  };
  return { sort, setSort, options };
}

/** The tracks in the chosen order, worked out once per change. */
export function useSortedTracks(tracks: readonly Track[], sort: TrackSort) {
  return useMemo(() => sortTracks(tracks, sort), [tracks, sort]);
}

/** Whether the list still runs by when things were added (the month handle makes sense then). */
export function byDate(sort: AnySort): boolean {
  return sort === "added" || sort === "oldest";
}
