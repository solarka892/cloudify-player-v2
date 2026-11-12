import { call } from "@/api/invoke";
import type {
  Page,
  PageRequest,
  Playlist,
  Repost,
  Track,
  TrackOrPlaylist,
  User,
} from "@/api/types";

/** An artist's most played tracks, most played first. */
export function artistTopTracks(userId: number, page?: PageRequest): Promise<Page<Track>> {
  return call<Page<Track>>("artist_top_tracks", { userId, page: page ?? null });
}

/** The person as SoundCloud has them now, counts and description included. */
export function artist(userId: number): Promise<User> {
  return call<User>("artist", { userId });
}

/** Everything the artist uploaded, newest first. */
export function artistTracks(userId: number, page?: PageRequest): Promise<Page<Track>> {
  return call<Page<Track>>("artist_tracks", { userId, page: page ?? null });
}

export function artistAlbums(userId: number, page?: PageRequest): Promise<Page<Playlist>> {
  return call<Page<Playlist>>("artist_albums", { userId, page: page ?? null });
}

/** The artist's playlists, albums left out. */
export function artistPlaylists(userId: number, page?: PageRequest): Promise<Page<Playlist>> {
  return call<Page<Playlist>>("artist_playlists", { userId, page: page ?? null });
}

/** Tracks and playlists the artist reposted, latest first. */
export function artistReposts(userId: number, page?: PageRequest): Promise<Page<Repost>> {
  return call<Page<Repost>>("artist_reposts", { userId, page: page ?? null });
}

/** What the artist pinned to the top of their profile. */
export function artistSpotlight(userId: number): Promise<TrackOrPlaylist[]> {
  return call<TrackOrPlaylist[]>("artist_spotlight", { userId });
}

/** "Fans also like": artists like this one. */
export function relatedArtists(userId: number): Promise<User[]> {
  return call<User[]>("related_artists", { userId });
}
