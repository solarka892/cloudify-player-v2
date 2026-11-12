import { type RefObject, useEffect, useRef } from "react";
import { useScrollRoot } from "@/app/scrollRoot";

/**
 * Pages the next part of a list in while `end` (a mark after its last row) is
 * still a couple of screens away, so scrolling never runs into the bottom.
 * A list that scrolls inside a box of its own (a panel) passes that box as
 * `within`, with a margin to suit its height.
 */
export function useLoadMore(
  end: RefObject<HTMLElement | null>,
  list: { hasMore: boolean; loadingMore: boolean; loadMore: () => void },
  within?: RefObject<HTMLElement | null>,
  margin = 1200,
) {
  const page = useScrollRoot();
  const load = useRef(list.loadMore);
  load.current = list.loadMore;
  const { hasMore, loadingMore } = list;

  useEffect(() => {
    const node = end.current;
    const root = within ? within.current : page;
    if (!node || !root || !hasMore || loadingMore) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) load.current();
      },
      { root, rootMargin: `0px 0px ${margin}px 0px` },
    );
    watch.observe(node);
    return () => watch.disconnect();
  }, [end, within, page, hasMore, loadingMore, margin]);
}
