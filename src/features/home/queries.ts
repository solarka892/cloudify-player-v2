import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { feed, homeSelections } from "@/api/home";
import { type FeedRow, feedRows } from "@/features/home/feedRows";

// The home page below «Подборка», cached by TanStack Query: SoundCloud's own
// rows, and the feed paged in as it scrolls.

/** Rows change about once a day; asking again on every visit home is not worth it. */
const ROWS_FRESH_MS = 30 * 60_000;

/** A page of the feed: a few screens of rows. */
const FEED_PAGE = 40;

/** SoundCloud's rows for its home page, in its order. */
export function useSelections() {
  return useQuery({
    queryKey: ["home", "selections"],
    queryFn: homeSelections,
    staleTime: ROWS_FRESH_MS,
  });
}

/** The feed as far as it has been paged in, as rows, and the way to the next page. */
export interface Feed {
  rows: FeedRow[];
  pending: boolean;
  error: unknown;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
}

/** The feed from the people you follow, paged by SoundCloud's cursor as it scrolls. */
export function useFeed(): Feed {
  const query = useInfiniteQuery({
    queryKey: ["home", "feed"],
    queryFn: ({ pageParam }) => feed(pageParam ? { cursor: pageParam } : { limit: FEED_PAGE }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
  });
  const pages = query.data?.pages;
  const rows = useMemo(() => feedRows(pages?.flatMap((page) => page.items) ?? []), [pages]);
  const { hasNextPage, isFetchingNextPage, isError, fetchNextPage } = query;
  return {
    rows,
    pending: query.isPending,
    error: isError ? query.error : null,
    hasMore: hasNextPage && !isError,
    loadingMore: isFetchingNextPage,
    loadMore: () => {
      if (hasNextPage && !isFetchingNextPage) void fetchNextPage({ cancelRefetch: false });
    },
  };
}
