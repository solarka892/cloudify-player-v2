// Development only: a genre's page, answered from the stand-in library in
// `backend.ts`. A track belongs to a genre or tag when its genre or one of its
// tags says so, in any case; the newest list pages by cursor, the popular one
// by offset and, like SoundCloud's search, finds nothing for a non-Latin tag.

import { ApiError } from "@/api/invoke";
import type { OffsetRequest, Page, PageRequest, SearchPage, Track } from "@/api/types";

function inGenre(tracks: readonly Track[], tag: string): Track[] {
  const wanted = tag.trim().toLowerCase();
  if (!wanted) throw new ApiError("invalid-input", "dev: the genre is empty");
  return tracks.filter(
    (track) =>
      track.genre?.trim().toLowerCase() === wanted ||
      track.tags.some((own) => own.toLowerCase() === wanted),
  );
}

/** Answers the genre commands, or returns `undefined` for any other. */
export function answerGenres(
  tracks: readonly Track[],
  command: string,
  args: Record<string, unknown>,
): unknown {
  const tag = String(args.tag ?? "");
  switch (command) {
    case "genre_recent": {
      const found = inGenre(tracks, tag).sort((a, b) =>
        (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
      );
      const asked = (args.page ?? {}) as PageRequest;
      const from = asked.cursor ? Number(asked.cursor.split(":")[1]) : 0;
      const to = from + Math.min(asked.limit ?? 200, 200);
      const page: Page<Track> = {
        items: found.slice(from, to),
        next: to < found.length ? `genre:${to}` : null,
      };
      return page;
    }
    case "genre_popular": {
      const latin = !/\p{L}/u.test(tag.replace(/\p{Script=Latin}/gu, ""));
      const found = latin
        ? inGenre(tracks, tag).sort((a, b) => (b.playbackCount ?? 0) - (a.playbackCount ?? 0))
        : [];
      const asked = (args.page ?? {}) as OffsetRequest;
      const offset = asked.offset ?? 0;
      const end = offset + Math.min(asked.limit ?? 200, 200);
      const page: SearchPage<Track> = {
        items: found.slice(offset, end),
        total: found.length,
        nextOffset: end < found.length ? end : null,
      };
      return page;
    }
    default:
      return undefined;
  }
}
