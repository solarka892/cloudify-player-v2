import { call } from "@/api/invoke";
import type { Comment, Page, PageRequest, Playlist, Track, User } from "@/api/types";

// One track's own page. Twins: `src-tauri/src/commands/tracks.rs`.

/** The track as SoundCloud has it now, description, tags and counts included. */
export function track(trackId: number): Promise<Track> {
  return call<Track>("track", { trackId });
}

/** Comments, newest first; a timed one says where in the track it was left. */
export function trackComments(trackId: number, page?: PageRequest): Promise<Page<Comment>> {
  return call<Page<Comment>>("track_comments", { trackId, page: page ?? null });
}

/** Who liked the track, the latest first. */
export function trackLikers(trackId: number, page?: PageRequest): Promise<Page<User>> {
  return call<Page<User>>("track_likers", { trackId, page: page ?? null });
}

/** Who reposted the track, the latest first. */
export function trackReposters(trackId: number, page?: PageRequest): Promise<Page<User>> {
  return call<Page<User>>("track_reposters", { trackId, page: page ?? null });
}

/** The playlists the track is in. */
export function trackInPlaylists(trackId: number, page?: PageRequest): Promise<Page<Playlist>> {
  return call<Page<Playlist>>("track_in_playlists", { trackId, page: page ?? null });
}
