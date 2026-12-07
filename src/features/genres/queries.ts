import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { genrePopular, genreRecent } from "@/api/genres";
import type { Track } from "@/api/types";

// A genre page's lists, cached by TanStack Query under `["genre", key, …]`,
// paged in as the page scrolls.

/** A page of tracks: a few screens of covers, and a queue to start with. */
const PAGE = 48;

/** A genre's list as far as it has been paged in, and the way to the next page. */
export interface GenreList {
  tracks: Track[];
  /** SoundCloud's estimate of all the tracks; only the popular list has one. */
  total: number | null;
  pending: boolean;
  error: unknown;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
}

/** Each track once: neighbouring pages can share one (and the newest list moves while paging). */
export function uniqueTracks(pages: readonly (readonly Track[])[]): Track[] {
  const seen = new Set<number>();
  return pages.flatMap((page) =>
    page.filter((track) => {
      if (seen.has(track.id)) return false;
      seen.add(track.id);
      return true;
    }),
  );
}

function listOf(
  query: {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: (options: { cancelRefetch: boolean }) => Promise<unknown>;
  },
  tracks: Track[],
  total: number | null,
): GenreList {
  const { hasNextPage, isFetchingNextPage, isError, fetchNextPage } = query;
  return {
    tracks,
    total,
    pending: query.isPending,
    error: isError ? query.error : null,
    hasMore: hasNextPage && !isError,
    loadingMore: isFetchingNextPage,
    loadMore: () => {
      if (hasNextPage && !isFetchingNextPage) void fetchNextPage({ cancelRefetch: false });
    },
  };
}

/** The newest tracks of a genre or tag, newest first, by SoundCloud's cursor. */
export function useGenreRecent(key: string, enabled = true): GenreList {
  const query = useInfiniteQuery({
    queryKey: ["genre", key, "recent"],
    queryFn: ({ pageParam }) =>
      genreRecent(key, pageParam ? { cursor: pageParam } : { limit: PAGE }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    // New tracks come every minute; a page opened again later asks again.
    staleTime: 60_000,
    enabled,
  });
  const pages = query.data?.pages;
  const tracks = useMemo(() => uniqueTracks((pages ?? []).map((page) => page.items)), [pages]);
  return listOf(query, tracks, null);
}

/** The most played tracks of a genre or tag, by offset. */
export function useGenrePopular(key: string, enabled = true): GenreList {
  const query = useInfiniteQuery({
    queryKey: ["genre", key, "popular"],
    queryFn: ({ pageParam }) => genrePopular(key, { offset: pageParam, limit: PAGE }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset ?? undefined,
    staleTime: 10 * 60_000,
    enabled,
  });
  const pages = query.data?.pages;
  const tracks = useMemo(() => uniqueTracks((pages ?? []).map((page) => page.items)), [pages]);
  return listOf(query, tracks, pages?.[0]?.total ?? null);
}
