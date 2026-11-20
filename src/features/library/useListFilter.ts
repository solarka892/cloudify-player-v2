import { type RefObject, useDeferredValue, useMemo, useState } from "react";
import { useScrollRoot } from "@/app/scrollRoot";
import { makeFilter, queryWords } from "@/features/library/filter";
import { covered } from "@/features/library/Stage";

/**
 * A stage's filter over `items`. Typing keeps up even over thousands of rows
 * (the list follows a moment later), and a page scrolled deep into the list
 * comes back to where the results start. `text` should be a stable function.
 */
export function useListFilter<T>(
  items: readonly T[],
  text: (item: T) => string,
  listStart: RefObject<HTMLElement | null>,
) {
  const scroller = useScrollRoot();
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const filter = useMemo(() => makeFilter(items, text), [items, text]);
  const shown = useMemo(() => filter(deferred), [filter, deferred]);

  const onQuery = (value: string) => {
    setQuery(value);
    const node = listStart.current;
    if (!node || !scroller) return;
    const top =
      node.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    const above = covered();
    if (scroller.scrollTop > top - above) scroller.scrollTo({ top: top - above });
  };

  return { query, onQuery, shown, filtering: queryWords(deferred).length > 0 };
}
