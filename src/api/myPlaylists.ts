import { call } from "@/api/invoke";
import type { Playlist } from "@/api/types";

// Your own playlists: make, rename, add to, arrange, delete. Twins:
// `src-tauri/src/commands/my_playlists.rs`. Every one is a write SoundCloud's
// bot filter may refuse (`bot-filtered`).

/** A new playlist, with `trackIds` in it; public or only for you. */
export function createPlaylist(
  title: string,
  isPublic: boolean,
  trackIds: number[],
): Promise<Playlist> {
  return call<Playlist>("create_playlist", { title, public: isPublic, trackIds });
}

/** A new name; the tracks are left alone. */
export function renamePlaylist(playlistId: number, title: string): Promise<void> {
  return call<void>("rename_playlist", { playlistId, title });
}

/** Adds a track at the end; `false` when it was in the playlist already. */
export function addToPlaylist(playlistId: number, trackId: number): Promise<boolean> {
  return call<boolean>("add_to_playlist", { playlistId, trackId });
}

/**
 * Takes `removed` out and puts the tracks named in `order` in that order;
 * answers with every track id as the playlist now stands on SoundCloud. Made
 * on the list SoundCloud holds, read whole first (refused when it comes back
 * short): a track not named in `order` keeps its place, one no longer there
 * is not brought back.
 */
export function arrangePlaylist(
  playlistId: number,
  order: readonly number[],
  removed: readonly number[],
): Promise<number[]> {
  return call<number[]>("arrange_playlist", { playlistId, order, removed });
}

export function deletePlaylist(playlistId: number): Promise<void> {
  return call<void>("delete_playlist", { playlistId });
}
