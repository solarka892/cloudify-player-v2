import { call } from "@/api/invoke";
import type { OffsetRequest, Page, PageRequest, SearchPage, Track } from "@/api/types";

// A genre's or a tag's own page. Twins: `src-tauri/src/commands/genres.rs`.
// Its trending playlist is one of SoundCloud's own: `systemPlaylist` in `home.ts`.

/** The newest tracks of a genre or tag, newest first; any case, any script. */
export function genreRecent(tag: string, page?: PageRequest): Promise<Page<Track>> {
  return call<Page<Track>>("genre_recent", { tag, page: page ?? null });
}

/** The most played tracks of a genre or tag. Latin tags only: another script finds nothing. */
export function genrePopular(tag: string, page?: OffsetRequest): Promise<SearchPage<Track>> {
  return call<SearchPage<Track>>("genre_popular", { tag, page: page ?? null });
}
