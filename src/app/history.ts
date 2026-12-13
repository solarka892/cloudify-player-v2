import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect } from "react";
import { create } from "zustand";
import { isMobileApp } from "@/api/app";
import type { TrackFilters } from "@/api/types";
import { swipeBack, watchSwipes } from "@/app/swipeBack";
import { useCommand } from "@/features/command/store";
import { genreKey } from "@/features/genres/catalog";
import { type LibraryView, useLibraryNav } from "@/features/library/nav";
import { type Category, type Opened, useSearch } from "@/features/search/store";
import { useSettingsNav } from "@/features/settings/nav";
import { closeTopmost } from "@/ui/backStack";
import { crossFade } from "@/ui/transition";

// «Назад» и «Вперёд», as in a browser: Alt + ← / →, the mouse's side buttons,
// a two-finger swipe on a touchpad (`swipeBack.ts`) and the two arrows in the top bar. A place is everything that decides what
// the page shows — the tab, what the library has open, the settings' section,
// the search and what is opened from its results — and each change of it is
// a step.

export type Tab = "home" | "library" | "files" | "diary" | "settings";

/** The window's tab, kept here so going back can change it. */
export const useTab = create<{ tab: Tab; setTab: (tab: Tab) => void }>()((set) => ({
  tab: "home",
  setTab: (tab) => set({ tab }),
}));

interface Place {
  tab: Tab;
  library: LibraryView;
  /** The settings page's section. */
  settings: string;
  search: {
    query: string | null;
    category: Category;
    filters: TrackFilters;
    opened: Opened | null;
  };
}

/** How many steps back are kept. */
const DEPTH = 50;

function here(): Place {
  const { query, category, filters, opened } = useSearch.getState();
  return {
    tab: useTab.getState().tab,
    library: useLibraryNav.getState().view,
    settings: useSettingsNav.getState().section,
    search: { query, category, filters, opened },
  };
}

function viewKey(view: LibraryView): string {
  switch (view.kind) {
    case "section":
      return `section:${view.section}`;
    case "playlist":
      return `playlist:${view.playlist.id}`;
    case "artist":
      return `artist:${view.user.id}`;
    case "track":
      return `track:${view.track.id}`;
    case "genre":
      return `genre:${genreKey(view.genre)}`;
    case "cleanup":
      return "cleanup";
  }
}

function openedKey(opened: Opened | null): string {
  if (!opened) return "-";
  switch (opened.kind) {
    case "artist":
      return `artist:${opened.user.id}`;
    case "playlist":
      return `playlist:${opened.playlist.id}`;
    case "track":
      return `track:${opened.track.id}`;
    case "genre":
      return `genre:${genreKey(opened.genre)}`;
  }
}

/** Two places are one step when they show the same page. */
export function placeKey(place: Place): string {
  const { search } = place;
  if (search.query !== null) {
    return `search|${search.query}|${search.category}|${JSON.stringify(search.filters)}|${openedKey(search.opened)}`;
  }
  if (place.tab === "settings") return `settings|${place.settings}`;
  return place.tab === "library" ? `library|${viewKey(place.library)}` : place.tab;
}

interface History {
  past: Place[];
  future: Place[];
  back: () => void;
  forward: () => void;
}

let current: Place | null = null;
let restoring = false;
let pending = false;
let scroller: HTMLElement | null = null;

function go(place: Place) {
  restoring = true;
  crossFade(() => {
    useTab.setState({ tab: place.tab });
    useLibraryNav.getState().open(place.library);
    useSettingsNav.getState().open(place.settings);
    useSearch.setState(place.search);
    scroller?.scrollTo({ top: 0 });
  });
  current = place;
  // The stores tell their subscribers at once; the step is not a new one.
  queueMicrotask(() => {
    restoring = false;
  });
}

export const useHistory = create<History>()((set, get) => ({
  past: [],
  future: [],
  back: () => {
    const { past, future } = get();
    const to = past.at(-1);
    if (!to || !current) return;
    set({ past: past.slice(0, -1), future: [current, ...future] });
    go(to);
  },
  forward: () => {
    const { past, future } = get();
    const to = future[0];
    if (!to || !current) return;
    set({ past: [...past, current].slice(-DEPTH), future: future.slice(1) });
    go(to);
  },
}));

/** One page change can touch several stores at once: they make one step, a moment later. */
function noteChange() {
  if (restoring || pending) return;
  pending = true;
  queueMicrotask(() => {
    pending = false;
    if (restoring) return;
    const now = here();
    if (current && placeKey(now) === placeKey(current)) {
      current = now;
      return;
    }
    if (current) {
      const was = current;
      useHistory.setState((s) => ({ past: [...s.past, was].slice(-DEPTH), future: [] }));
    }
    current = now;
  });
}

/** Watches the places and listens for the keys and the mouse's side buttons; mounted once by the shell. */
export function useNavigationHistory(page: HTMLElement | null) {
  useEffect(() => {
    scroller = page;
  }, [page]);

  useEffect(() => {
    current = here();
    useHistory.setState({ past: [], future: [] });
    const stops = [
      useTab.subscribe(noteChange),
      useLibraryNav.subscribe(noteChange),
      useSettingsNav.subscribe(noteChange),
      // Only what the page shows counts; the recent searches changing is not a step.
      useSearch.subscribe((now, before) => {
        if (
          now.query !== before.query ||
          now.category !== before.category ||
          now.filters !== before.filters ||
          now.opened !== before.opened
        ) {
          noteChange();
        }
      }),
    ];

    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || useCommand.getState().open) return;
      const target = event.target instanceof Element ? event.target : null;
      // In a field, Alt + arrow moves by a word.
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      const alt = event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey;
      // ⌘[ and ⌘] on a Mac, as in Safari and Finder.
      const bracket = event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey;
      const step =
        (alt && event.code === "ArrowLeft") || (bracket && event.code === "BracketLeft")
          ? "back"
          : (alt && event.code === "ArrowRight") || (bracket && event.code === "BracketRight")
            ? "forward"
            : null;
      if (!step) return;
      event.preventDefault();
      useHistory.getState()[step]();
    };
    // The side buttons: 3 is back, 4 is forward. The webview would do nothing with them.
    const onMouse = (event: MouseEvent) => {
      if (event.button !== 3 && event.button !== 4) return;
      event.preventDefault();
      if (event.type !== "mouseup") return;
      useHistory.getState()[event.button === 3 ? "back" : "forward"]();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onMouse);
    window.addEventListener("mouseup", onMouse);
    // A phone has its own «back» (`useAndroidBack`) and no touchpad.
    const stopSwipes = isMobileApp()
      ? () => {}
      : watchSwipes(window, {
          canBack: () => useHistory.getState().past.length > 0,
          canForward: () => useHistory.getState().future.length > 0,
          back: () => swipeBack(() => useHistory.getState().back()),
          forward: () => useHistory.getState().forward(),
        });
    return () => {
      stopSwipes();
      for (const stop of stops) stop();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onMouse);
      window.removeEventListener("mouseup", onMouse);
    };
  }, []);
}

/**
 * The phone's «back» — Android's gesture or button, the iPhone's swipe from
 * the left edge: closes what is open on top, else steps back a page; with
 * nothing to go back to, Android steps aside to the home screen and the music
 * plays on (closing it would stop the music); an iPhone stays where it is. Mounted once by the shell, and
 * by the sign-in screens with `pages: false`.
 */
export function useAndroidBack({ pages = true }: { pages?: boolean } = {}) {
  useEffect(() => {
    if (!isMobileApp()) return;
    let stop: (() => void) | null = null;
    let gone = false;
    void listen("android-back", () => {
      if (closeTopmost()) return;
      // A screen with no pages behind it (signing in): back steps aside at once.
      if (!pages) {
        void invoke("app_leave");
        return;
      }
      if (useHistory.getState().past.length > 0) {
        useHistory.getState().back();
        return;
      }
      // A section other than home is a page of its own: back goes home first.
      if (useTab.getState().tab !== "home") {
        useTab.getState().setTab("home");
        return;
      }
      void invoke("app_leave");
    }).then((unlisten) => {
      if (gone) unlisten();
      else stop = unlisten;
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [pages]);
}
