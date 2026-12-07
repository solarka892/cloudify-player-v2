import { create } from "zustand";
import { isTauri } from "@/api/app";
import { ApiError } from "@/api/invoke";
import {
  type CloudKind,
  type CloudPlace,
  onSyncProgress,
  type SyncPart,
  type SyncProgress,
  type SyncResult,
  type SyncStatus,
  syncClouds,
  syncConnect,
  syncDisconnect,
  syncRun,
  syncStatus,
} from "@/api/sync";
import { queryClient } from "@/app/queryClient";
import { useLater } from "@/features/later/store";
import { usePlayer } from "@/features/player/store";
import { useProblems } from "@/features/problems/store";
import { takeLateSettings } from "@/features/sync/first";
import { applySettings, snapshot } from "@/features/sync/keys";
import { tr } from "@/i18n";

// «Синхронизация»: the window's side. Rust does the syncing (src-tauri/src/
// cloud_sync); the window decides when — at start, a moment after a setting,
// the Later list or an own file changes, when the window comes to the front
// and every minute (that is how changes from the other computers are
// noticed) — and hands in what only it keeps: the settings and the Later list.

/** A change here is synced this long after the last one. */
const SOON_MS = 3_000;
/** The folder is looked at again this often, for the other computers' changes. */
const EVERY_MS = 60_000;
/** Settings are compared with the last sync this often (they live in many stores). */
const LOOK_MS = 5_000;
const PROBLEM_ID = "sync";

interface SyncState {
  status: SyncStatus | null;
  clouds: CloudPlace[] | null;
  running: boolean;
  progress: SyncProgress | null;
  /** Own files known but not brought down by the cloud yet. */
  waiting: number;
  load: () => Promise<void>;
  connect: (folder: string, cloud: CloudKind | null, name: string) => Promise<void>;
  disconnect: () => Promise<void>;
  /** Syncs now (or, if one is going, right after it). */
  run: () => Promise<void>;
  /** Syncs a moment from now; more changes before then wait together. */
  soon: () => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;
let again = false;
/** The settings as handed over last time: a change since is a reason to sync. */
let lastSettings = "";
/** Until then, a refresh of the own files is this module's own doing, not a change. */
let quietUntil = 0;

export const useSync = create<SyncState>()((set, get) => ({
  status: null,
  clouds: null,
  running: false,
  progress: null,
  waiting: 0,

  load: async () => {
    const [status, clouds] = await Promise.all([syncStatus(), syncClouds()]);
    set({ status, clouds });
  },

  connect: async (folder, cloud, name) => {
    try {
      const status = await syncConnect(folder, cloud);
      set({ status });
      usePlayer.getState().say(tr().sync.connected(name));
      await get().run();
    } catch (error) {
      const refused = ApiError.from(error);
      const words = tr().sync.problem;
      useProblems.getState().add({
        id: PROBLEM_ID,
        kind: "action",
        title: words.connect,
        text: `${words.connect}: ${refused.message}`,
        short: words.short,
        error: refused,
        cause: error,
      });
    }
  },

  disconnect: async () => {
    const status = await syncDisconnect();
    set({ status, progress: null, waiting: 0 });
    useProblems.getState().resolve(PROBLEM_ID);
    usePlayer.getState().say(tr().sync.disconnected);
  },

  run: async () => {
    if (!get().status?.folder) return;
    if (get().running) {
      again = true;
      return;
    }
    set({ running: true, progress: null });
    const later = useLater.getState();
    const settings = snapshot();
    try {
      const result = await syncRun({
        settings,
        ...(later.userId !== null ? { later: { account: later.userId, items: later.items } } : {}),
      });
      lastSettings = JSON.stringify(snapshot());
      if (result.busy) again = true;
      else take(result);
      set({ status: result.status, waiting: result.filesWaiting });
    } catch (error) {
      fail(error, ["folder"]);
    } finally {
      set({ running: false, progress: null });
      if (again) {
        again = false;
        get().soon();
      }
    }
  },

  soon: () => {
    if (!get().status?.folder) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void get().run();
    }, SOON_MS);
  },
}));

/** What another computer changed, put in place here. */
function take(result: SyncResult) {
  const words = tr().sync;
  // (Settings the window started too early to read count too.)
  if (applySettings(result.settings) > 0 || takeLateSettings()) {
    lastSettings = JSON.stringify(snapshot());
    // Each part of the app read its setting at start: the new ones show after a reload.
    usePlayer.getState().say(words.reload, {
      label: words.reloadNow,
      run: () => window.location.reload(),
    });
  }
  if (result.later) useLater.getState().adopt(result.later);
  if (result.filesChanged > 0) {
    quietUntil = Date.now() + 10_000;
    void queryClient.invalidateQueries({ queryKey: ["local-files"] });
  }
  if (result.diaryChanged > 0) void queryClient.invalidateQueries({ queryKey: ["diary"] });
  if (result.problems.length > 0) {
    fail(
      new ApiError("storage", result.problems.map((p) => p.message).join("; ")),
      result.problems.map((p) => p.part),
    );
  } else {
    useProblems.getState().resolve(PROBLEM_ID);
  }
}

/** Files a sync that did not go through with «Что не так», asking again from there. */
function fail(error: unknown, parts: readonly SyncPart[]) {
  const words = tr().sync;
  const refused = ApiError.from(error);
  const named = [...new Set(parts)].map((part) => words.parts[part]).join(", ");
  useProblems.getState().add({
    id: PROBLEM_ID,
    kind: "load",
    title: words.problem.title,
    text: words.problem.text(named, refused.message),
    short: words.problem.short,
    error: refused,
    cause: error,
    retry: () => void useSync.getState().run(),
  });
}

let started = false;

/** Starts syncing for the window's life: now, after changes, on focus, every minute. */
export function startSync() {
  if (started || !isTauri()) return;
  started = true;
  const sync = useSync.getState();
  onSyncProgress((progress) => useSync.setState({ progress }));
  void sync.load().then(() => useSync.getState().run());

  setInterval(() => void useSync.getState().run(), EVERY_MS);
  setInterval(() => {
    if (!useSync.getState().status?.folder) return;
    const now = JSON.stringify(snapshot());
    if (now !== lastSettings) useSync.getState().soon();
  }, LOOK_MS);
  window.addEventListener("focus", () => useSync.getState().soon());
  // The list changed, or the account it belongs to became known.
  useLater.subscribe((state, before) => {
    if (state.items !== before.items || state.userId !== before.userId) useSync.getState().soon();
  });
  // An own file added, edited or let go refreshes the list of them.
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    if (event.query.queryKey[0] !== "local-files" || Date.now() < quietUntil) return;
    useSync.getState().soon();
  });
}
