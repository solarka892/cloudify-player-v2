import { call } from "@/api/invoke";

// Follows, reposts and playlist likes. Twins: `src-tauri/src/commands/social.rs`.
// Every one is a write that SoundCloud's bot filter may refuse: that comes back
// as an `ApiError` of kind `bot-filtered`, never as success.

export function followUser(userId: number): Promise<void> {
  return call<void>("follow_user", { userId });
}

export function unfollowUser(userId: number): Promise<void> {
  return call<void>("unfollow_user", { userId });
}

export function repostTrack(trackId: number): Promise<void> {
  return call<void>("repost_track", { trackId });
}

export function unrepostTrack(trackId: number): Promise<void> {
  return call<void>("unrepost_track", { trackId });
}

export function repostPlaylist(playlistId: number): Promise<void> {
  return call<void>("repost_playlist", { playlistId });
}

export function unrepostPlaylist(playlistId: number): Promise<void> {
  return call<void>("unrepost_playlist", { playlistId });
}

/** Likes a playlist or an album. */
export function likePlaylist(playlistId: number): Promise<void> {
  return call<void>("like_playlist", { playlistId });
}

export function unlikePlaylist(playlistId: number): Promise<void> {
  return call<void>("unlike_playlist", { playlistId });
}
