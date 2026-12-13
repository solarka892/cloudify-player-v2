import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { isLocal } from "@/api/localFiles";
import type { Me } from "@/api/types";
import { type Tab, useAndroidBack, useNavigationHistory, useTab } from "@/app/history";
import { queryClient } from "@/app/queryClient";
import { SwipeHint } from "@/app/SwipeHint";
import { PageOverlay, ScrollRoot } from "@/app/scrollRoot";
import { TabBar } from "@/app/TabBar";
import { TopBar } from "@/app/TopBar";
import { useDescribeInBackground } from "@/features/ai/describe";
import { AssistantPanel } from "@/features/assistant/AssistantPanel";
import { startConnectWatcher } from "@/features/connect/watch";
import { DiaryPage } from "@/features/diary/DiaryPage";
import { startDiaryRecorder } from "@/features/diary/record";
import { startDownloads } from "@/features/downloads/store";
import { FullPlayer } from "@/features/fullscreen/FullPlayer";
import { HomePage } from "@/features/home/HomePage";
import { useLater } from "@/features/later/store";
import { WallSkeleton } from "@/features/library/CoverWall";
import { LibraryPage } from "@/features/library/LibraryPage";
import { useUnlikesOnExit } from "@/features/library/likes";
import { mirrorLibrary } from "@/features/library/mirror";
import {
  type Opener,
  OpenerContext,
  type SectionId,
  sectionOf,
  useLibraryNav,
} from "@/features/library/nav";
import { useLikesInBackground } from "@/features/library/play";
import { useIncomingLinks } from "@/features/links/incoming";
import { useLinkTrapWatch } from "@/features/links/linkTrap";
import { LocalEditor } from "@/features/local/LocalEditor";
import { MyFilesPage } from "@/features/local/MyFilesPage";
import { LyricsSheet } from "@/features/lyrics/LyricsSheet";
import { useMiniLink } from "@/features/mini/link";
import { useLearnArtists } from "@/features/names/learn";
import { useCoverGlow } from "@/features/player/coverGlow";
import { startAudioEngine } from "@/features/player/engine";
import { useHotkeys } from "@/features/player/hotkeys";
import { KeysHelp } from "@/features/player/KeysHelp";
import { startLockScreen } from "@/features/player/lockScreen";
import { startOutputWatch } from "@/features/player/outputWatch";
import { PlayerBar } from "@/features/player/PlayerBar";
import { PlayerNotice } from "@/features/player/PlayerNotice";
import { usePanelsCloseOnBack } from "@/features/player/panels";
import { QueueSheet } from "@/features/player/QueueSheet";
import { startResume } from "@/features/player/resumeKeeper";
import { currentTrack, usePlayer } from "@/features/player/store";
import { usePlaylistFiles } from "@/features/playlists/ownFiles";
import { Part } from "@/features/problems/Part";
import { useConnection, useLightsOut } from "@/features/problems/store";
import { requestFailed, watchConnection } from "@/features/problems/watch";
import type { Part as Named } from "@/features/problems/words";
import { SearchPage } from "@/features/search/SearchPage";
import { type Opened, useSearch } from "@/features/search/store";
import { watchEarDownload } from "@/features/selection/hearing";
import { moodById } from "@/features/selection/moods";
import { SelectionDesk } from "@/features/selection/SelectionDesk";
import { useSelection, useSelectionFeed } from "@/features/selection/useSelection";
import { sessionKey } from "@/features/session/useSession";
import { useMiniOnMinimize } from "@/features/settings/miniOnMinimize";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { SoundDesk } from "@/features/sound/SoundDesk";
import { startUpdateChecks } from "@/features/update/store";
import { useT } from "@/i18n";
import { stillMotion } from "@/ui/motion";
import { crossFade } from "@/ui/transition";

/**
 * The window's parts that may break on their own, each with the form its
 * Russian name takes in a sentence («Очередь сломалась»); the names are in
 * `shell.parts`.
 */
const FORMS = {
  page: "f",
  player: "m",
  queue: "f",
  lyrics: "m",
  keys: "f",
  desk: "n",
  sound: "m",
  command: "f",
  full: "n",
  editor: "n",
} as const satisfies Record<string, Named["form"]>;

/** A page's shape while it cannot show itself: where the light and the covers would be. */
function PageFrames() {
  return (
    <div className="px-14 pt-[164px] pb-14 phone:px-4 phone:pt-[calc(var(--phone-top)+14px)]">
      <WallSkeleton count={12} />
    </div>
  );
}

/** The signed-in window: the page under the floating top bar, the player at the bottom. */
export function Shell({
  me,
  offline,
  guest = false,
}: {
  me: Me;
  offline?: unknown;
  guest?: boolean;
}) {
  const t = useT();
  const part = (id: keyof typeof FORMS): Named => ({ name: t.shell.parts[id], form: FORMS[id] });
  // Opened without SoundCloud: straight to what plays without it.
  const tab = useTab((s) => s.tab);
  // Only the way the window opened decides this: a later change of `offline` opens nothing.
  const openedOffline = useRef(Boolean(offline));
  const openedAsGuest = useRef(guest);
  useLayoutEffect(() => {
    // Without an account: one's own files, which need none.
    if (openedAsGuest.current) {
      useTab.setState({ tab: "files" });
      return;
    }
    useTab.setState({ tab: openedOffline.current ? "library" : "home" });
    if (openedOffline.current) {
      useLibraryNav.getState().open({ kind: "section", section: "downloads" });
    }
  }, []);
  const [scrolled, setScrolled] = useState(false);
  const page = useRef<HTMLElement>(null);
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [overlay, setOverlay] = useState<HTMLElement | null>(null);
  const searching = useSearch((s) => s.query !== null);
  const lightsOut = useLightsOut();

  useEffect(() => {
    setScroller(page.current);
    setOverlay(layer.current);
  }, []);

  // A SoundCloud link copied elsewhere is offered when the window comes back.
  useLinkTrapWatch();
  // On Android, links come from «Share → Cloudify» and opened soundcloud.com links.
  useIncomingLinks();
  // «Назад» и «Вперёд»: Alt + ← / →, the mouse's side buttons, the arrows in the top bar.
  useNavigationHistory(scroller);
  useAndroidBack();
  usePanelsCloseOnBack();
  useEffect(() => startAudioEngine(), []);
  // Android's lock screen and notification (nothing happens elsewhere).
  useEffect(() => startLockScreen(), []);
  // Headphones pulled out on a computer: the music pauses.
  useEffect(() => startOutputWatch(), []);
  // A newer Cloudify on GitHub: the top bar offers it.
  useEffect(() => startUpdateChecks(), []);
  // Saved tracks and the download queue: the picture once, then every change.
  useEffect(() => startDownloads(), []);
  // The queue the last run left comes back paused, before the first frame; from here on it is kept.
  useLayoutEffect(() => startResume(me.user.id), [me.user.id]);
  // «Слушать позже» is kept per account, on this computer.
  useLayoutEffect(() => useLater.getState().attach(me.user.id), [me.user.id]);
  // Own files put in your playlists, likewise per account, on this computer.
  useLayoutEffect(() => usePlaylistFiles.getState().attach(me.user.id), [me.user.id]);
  // The library as it last came: shown without a network, searched offline, kept as it changes.
  useLayoutEffect(() => mirrorLibrary(queryClient, me.user.id), [me.user.id]);
  // Every play goes into the listening diary, on this computer only.
  useEffect(() => startDiaryRecorder(), []);
  useEffect(() => startConnectWatcher(), []);
  // A lost network is watched for its return; what could not load then loads by itself.
  useEffect(() => watchConnection(queryClient), []);
  // «Слух»: the model's download, heard wherever the window is.
  useEffect(() => watchEarDownload(queryClient), []);
  // Opened offline: the window says so, and asks who is signed in again once SoundCloud answers.
  const startedOffline = useRef(offline);
  useEffect(() => {
    if (!startedOffline.current) return;
    requestFailed(startedOffline.current);
    return useConnection.subscribe((now, before) => {
      if (before.offline && !now.offline)
        void queryClient.invalidateQueries({ queryKey: sessionKey });
    });
  }, []);
  // Space, the arrows, M, S, R, Q and ? — the same everywhere in the window.
  useHotkeys();
  // The mini player above all windows, and play, pause, next, previous from anywhere.
  useMiniLink();
  // «Сворачивать в мини-плеер»: the window minimized while a track is on opens the mini player.
  useMiniOnMinimize();
  // Every like, loading from the start: the library and its shuffle need all of them.
  useLikesInBackground();
  // A like taken off just before the window goes is still sent.
  useUnlikesOnExit();
  // The library's artists spell re-uploads' names.
  useLearnArtists();
  // «Описание треков»: only when an AI is set up and allowed to.
  useDescribeInBackground();

  // «Подборка» is gathered here once, from the library and the diary, for every screen.
  useSelectionFeed();
  // The light takes its colours from what plays, or from what the selection would play.
  const selection = useSelection();
  const playing = usePlayer(currentTrack);
  const fromSelection = usePlayer((s) => s.source === null || s.source.kind === "selection");
  const glowTrack = playing ?? selection.preview;
  useCoverGlow(
    glowTrack?.artworkUrl ?? null,
    fromSelection ? moodById(selection.mood).light.hueShift : 0,
  );

  const open = useCallback((next: Tab) => {
    const search = useSearch.getState();
    const library = useLibraryNav.getState();
    const again = search.query === null && useTab.getState().tab === next;
    // The current tab pressed again goes back to its start, a step at a time: first up to the
    // top of the page, then (in the library) out of what was opened in it, then to its first
    // section, as a phone's tab bar does.
    if (again) {
      const scroller = page.current;
      if (scroller && scroller.scrollTop > 8) {
        scroller.scrollTo({ top: 0, behavior: stillMotion() ? "auto" : "smooth" });
        return;
      }
      const { view } = library;
      if (next !== "library" || (view.kind === "section" && view.section === "all")) return;
      crossFade(() => {
        library.open(
          view.kind !== "section"
            ? { kind: "section", section: sectionOf(view) }
            : { kind: "section", section: "all" },
        );
        page.current?.scrollTo({ top: 0 });
      });
      return;
    }
    crossFade(() => {
      // A tab leaves the search; the field's recent searches bring it back.
      search.close();
      useTab.setState({ tab: next });
      // A section always opens at its top.
      page.current?.scrollTo({ top: 0 });
    });
  }, []);
  const openLibrary = useCallback(
    (section: SectionId) => {
      useLibraryNav.getState().open({ kind: "section", section });
      open("library");
    },
    [open],
  );
  // ⌘, (Ctrl + , elsewhere) opens the settings, as in any app; from a field too.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.code !== "Comma") return;
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      open("settings");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /**
   * An artist's or a playlist's page, from anywhere — a name in the player, on
   * the home screen, on a tile: in place of the results while searching (and
   * «Поиск» brings them back), else in the library, from its open section.
   */
  const opener = useMemo<Opener>(() => {
    const show = (item: Opened) =>
      crossFade(() => {
        const search = useSearch.getState();
        if (search.query !== null) {
          search.open(item);
          return;
        }
        const nav = useLibraryNav.getState();
        const from = sectionOf(nav.view);
        // An opened thing is the same in both places, with where it was opened from.
        nav.open({ ...item, from });
        useTab.setState({ tab: "library" });
        page.current?.scrollTo({ top: 0 });
      });
    return {
      artist: (user) => show({ kind: "artist", user }),
      playlist: (playlist) => show({ kind: "playlist", playlist }),
      track: (track) => {
        if (!isLocal(track)) {
          show({ kind: "track", track });
          return;
        }
        // An own file has no page on SoundCloud: it opens «Мои файлы».
        crossFade(() => {
          useSearch.getState().close();
          useTab.setState({ tab: "files" });
          page.current?.scrollTo({ top: 0 });
        });
      },
      genre: (genre) => show({ kind: "genre", genre }),
    };
  }, []);

  return (
    <OpenerContext value={opener}>
      <div data-light={lightsOut ? "out" : undefined} className="flex h-full flex-col">
        <div className="relative min-h-0 flex-1">
          <TopBar
            me={me}
            tab={searching ? null : tab}
            onTab={open}
            onProfile={() => {
              // Your page opens in the library, not over search results.
              useSearch.getState().close();
              opener.artist(me.user);
            }}
            scrolled={scrolled}
          />
          <main
            ref={page}
            onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 8)}
            // A phone's rubber band would pull the page off its light and show the bare
            // ground above it: the page stops at its top instead.
            className="h-full overflow-y-auto overscroll-contain phone:overscroll-none"
          >
            <ScrollRoot value={scroller}>
              <PageOverlay value={overlay}>
                {/* A page that breaks is only that page: another tab opens it afresh. */}
                <Part key={searching ? "search" : tab} name={part("page")} frames={<PageFrames />}>
                  {searching ? (
                    <SearchPage me={me} />
                  ) : tab === "home" ? (
                    <HomePage me={me} onOpenLibrary={openLibrary} />
                  ) : tab === "library" ? (
                    <LibraryPage me={me} />
                  ) : tab === "files" ? (
                    <MyFilesPage me={me} />
                  ) : tab === "settings" ? (
                    <SettingsPage />
                  ) : (
                    <DiaryPage />
                  )}
                </Part>
              </PageOverlay>
            </ScrollRoot>
          </main>
          {/* What a long list keeps at the window's edge, still while the page scrolls. */}
          <div ref={layer} className="pointer-events-none absolute inset-0 z-[21]" />
          {/* What the player says, just above it, over the page. */}
          <PlayerNotice />
          {/* The arrow at the edge while a touchpad swipe goes back or forward. */}
          <SwipeHint />
        </div>
        {/* A phone's keyboard up (`data-keyboard`): the mini player and the sections step away, the page keeps the room. */}
        <div data-dock="" className="contents [:root[data-keyboard]_&]:hidden">
          <Part
            name={part("player")}
            frames={
              <div className="h-[84px] shrink-0 border-line border-t bg-dock phone:h-[var(--phone-player)]" />
            }
          >
            <PlayerBar />
          </Part>
          {/* A phone's sections, under the mini player, where the thumb is. */}
          <TabBar tab={searching ? null : tab} onTab={open} />
        </div>
        <Part name={part("queue")} frames={null}>
          <QueueSheet />
        </Part>
        <Part name={part("lyrics")} frames={null}>
          <LyricsSheet />
        </Part>
        <Part name={part("keys")} frames={null}>
          <KeysHelp />
        </Part>
        <Part name={part("desk")} frames={null}>
          <SelectionDesk />
        </Part>
        <Part name={part("sound")} frames={null}>
          <SoundDesk />
        </Part>
        <Part name={part("desk")} frames={null}>
          <AssistantPanel />
        </Part>
        <Part name={part("full")} frames={null}>
          <FullPlayer />
        </Part>
        <Part name={part("editor")} frames={null}>
          <LocalEditor />
        </Part>
      </div>
    </OpenerContext>
  );
}
