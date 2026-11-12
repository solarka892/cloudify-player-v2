import { type QueryKey, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  conversationMessages,
  conversations,
  notifications,
  unreadConversations,
} from "@/api/inbox";
import { ApiError } from "@/api/invoke";
import { session } from "@/api/session";
import type { Page, PageRequest } from "@/api/types";

// The inbox, cached by TanStack Query. The panels page their lists in as they
// scroll; the dots on the two buttons come from small questions asked every
// few minutes, which stay quiet when they fail (see `partOf` in
// features/problems/words.ts) — a dot is a convenience, not a part of the page.

/** How often the dots ask again, and how long an answer counts as fresh. */
const POLL_MS = 5 * 60_000;
/** A panel opened again after this long shows its list afresh. */
const PANEL_FRESH_MS = 30_000;
const PAGE = 30;
const THREAD_PAGE = 50;

/**
 * These routes were never seen signed in, so one refusing the session is not
 * taken at its word: the smallest question — who is signed in — decides. Still
 * signed in, only that route refused, and only its part says so («SoundCloud
 * не дал к этому доступа»); the window is not told the sign-in is over, and
 * the dots asking every few minutes cannot keep sending it to «Вход устарел».
 */
export async function asked<T>(ask: () => Promise<T>): Promise<T> {
  try {
    return await ask();
  } catch (error) {
    const failed = ApiError.from(error);
    if (failed.kind !== "unauthorized") throw error;
    const state = await session().catch(() => null);
    if (state?.state !== "signed-in") throw error;
    const refused = new ApiError("forbidden", failed.message, failed.status);
    refused.command = failed.command;
    throw refused;
  }
}

/** A cursor-paged list as far as it has been paged in. */
export interface PagedList<T> {
  items: T[];
  /** Nothing is in yet. */
  pending: boolean;
  error: unknown;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
}

function usePaged<T extends { id: string }>(
  key: QueryKey,
  fetchPage: (page: PageRequest) => Promise<Page<T>>,
  limit: number,
  enabled = true,
): PagedList<T> {
  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) =>
      asked(() => fetchPage(pageParam ? { cursor: pageParam } : { limit })),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    staleTime: PANEL_FRESH_MS,
    enabled,
  });
  const pages = query.data?.pages;
  // Pages of a list that moves (something new arrives) can share an entry.
  const items = useMemo(() => {
    const seen = new Set<string>();
    return (pages ?? []).flatMap((page) =>
      page.items.filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      }),
    );
  }, [pages]);
  const { hasNextPage, isFetchingNextPage, fetchNextPage, isError } = query;
  return {
    items,
    pending: query.isPending,
    error: isError ? query.error : null,
    hasMore: hasNextPage && !isError,
    loadingMore: isFetchingNextPage,
    loadMore: () => {
      if (hasNextPage && !isFetchingNextPage && !isError)
        void fetchNextPage({ cancelRefetch: false });
    },
  };
}

/** The notifications, newest first, paged in while the panel scrolls. */
export function useNotifications() {
  return usePaged(["inbox", "notifications"], notifications, PAGE);
}

/** The conversations, paged in while the panel scrolls. */
export function useConversations() {
  return usePaged(["inbox", "conversations"], conversations, PAGE);
}

/** One conversation's messages; older ones page in as the thread scrolls up. */
export function useThread(userId: number) {
  return usePaged(
    ["inbox", "thread", userId],
    (page) => conversationMessages(userId, page),
    THREAD_PAGE,
  );
}

const polled = {
  staleTime: POLL_MS,
  refetchInterval: POLL_MS,
  // Back at the window after a while: the dots catch up at once.
  refetchOnWindowFocus: true,
} as const;

/** The newest notifications, for the bell's dot. */
export function useNewestNotifications() {
  return useQuery({
    queryKey: ["inbox", "newest-notifications"],
    queryFn: () => asked(() => notifications({ limit: 5 })),
    ...polled,
  });
}

/** The latest conversations, for the speech bubble's dot. */
export function useLatestConversations() {
  return useQuery({
    queryKey: ["inbox", "latest-conversations"],
    queryFn: () => asked(() => conversations({ limit: 20 })),
    ...polled,
  });
}

/** SoundCloud's own unread count: asked only while the conversations say nothing about it. */
export function useUnreadCount(enabled: boolean) {
  return useQuery({
    queryKey: ["inbox", "unread"],
    queryFn: () => asked(unreadConversations),
    enabled,
    ...polled,
  });
}
