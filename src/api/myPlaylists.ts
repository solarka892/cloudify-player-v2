import { call } from "@/api/invoke";
import type { Playlist } from "@/api/types";

// Your own playlists: make, rename, add to, delete. Twins:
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

export function deletePlaylist(playlistId: number): Promise<void> {
  return call<void>("delete_playlist", { playlistId });
}
