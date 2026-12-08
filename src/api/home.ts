import { call } from "@/api/invoke";
import type { FeedItem, Page, PageRequest, Playlist, Selection } from "@/api/types";

/** SoundCloud's rows for its home page, in its order and its (English) words. */
export function homeSelections(): Promise<Selection[]> {
  return call<Selection[]>("home_selections");
}

/** One of SoundCloud's own playlists with every track, complete and in order; opened by URN. */
export function systemPlaylist(urn: string): Promise<Playlist> {
  return call<Playlist>("system_playlist", { urn });
}

/** New posts and reposts from the people the user follows, newest first. */
export function feed(page?: PageRequest): Promise<Page<FeedItem>> {
  return call<Page<FeedItem>>("feed", { page: page ?? null });
}

/**
 * One of SoundCloud's own playlists (genre trends, stations, mixes): it has no
 * id, so it opens by URN with `systemPlaylist`. Twin of `Playlist::is_system`.
 */
export function isSystemPlaylist(playlist: Pick<Playlist, "urn">): boolean {
  return /^soundcloud:system-playlists:./.test(playlist.urn);
}
