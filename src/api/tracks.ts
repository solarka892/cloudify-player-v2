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

/** The longest comment SoundCloud is sent, in characters (Rust: `MAX_COMMENT_CHARS`). */
export const COMMENT_MAX = 1000;

/**
 * Leaves a comment on the track, `timestampMs` into it when given. A write
 * SoundCloud's bot filter may refuse (`bot-filtered`); `null` when it was
 * taken but SoundCloud sent nothing usable back.
 */
export function postComment(
  trackId: number,
  body: string,
  timestampMs: number | null,
): Promise<Comment | null> {
  return call<Comment | null>("post_comment", { trackId, body, timestampMs });
}

/** Deletes one of your own comments; a write, like posting one. */
export function deleteComment(commentId: number): Promise<void> {
  return call<void>("delete_comment", { commentId });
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
