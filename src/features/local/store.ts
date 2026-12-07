import type { QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import type { Track } from "@/api/types";
import { LOCAL_KEY } from "@/features/local/queries";
import { type QueueEntry, usePlayer } from "@/features/player/store";

// What «Мои файлы» keeps besides the files: whether new files are copied into
// the app's own folder (on unless switched off, remembered on this computer),
// and which own file the edit panel is open for.

const COPY_KEY = "cloudify.local.copy";

function readCopy(): boolean {
  try {
    return localStorage.getItem(COPY_KEY) !== "0";
  } catch {
    return true;
  }
}

export const useLocalPrefs = create<{ copy: boolean; setCopy: (copy: boolean) => void }>()(
  (set) => ({
    copy: readCopy(),
    setCopy: (copy) => {
      try {
        localStorage.setItem(COPY_KEY, copy ? "1" : "0");
      } catch {
        // Storage unavailable: it holds for this run.
      }
      set({ copy });
    },
  }),
);

/** The own track the edit panel is open for; `null` while it is closed. */
export const useLocalEditor = create<{
  track: Track | null;
  open: (track: Track) => void;
  close: () => void;
}>()((set) => ({
  track: null,
  open: (track) => set({ track }),
  close: () => set({ track: null }),
}));

/** The list with the edited track in its place; the same list when it is not there. */
export function withTrack(list: readonly Track[], track: Track): readonly Track[] {
  return list.some((one) => one.id === track.id)
    ? list.map((one) => (one.id === track.id ? track : one))
    : list;
}

/** Queue entries with the edited track in place; entries keep their keys, so nothing reloads. */
export function withEntryTrack(
  entries: readonly QueueEntry[],
  track: Track,
): readonly QueueEntry[] {
  return entries.some((entry) => entry.track.id === track.id)
    ? entries.map((entry) => (entry.track.id === track.id ? { ...entry, track } : entry))
    : entries;
}

/**
 * An edited own file, everywhere it is shown at once: the walls (from the
 * list), and the player's queue — the bar, the queue sheet, «Сейчас играет»,
 * the lock screen and the mini player all read it from there.
 */
export function showEdited(client: QueryClient, track: Track) {
  client.setQueryData<Track[]>(LOCAL_KEY, (old) => (old ? [...withTrack(old, track)] : old));
  usePlayer.setState((s) => ({
    queue: withEntryTrack(s.queue, track),
    original: s.original && withEntryTrack(s.original, track),
  }));
}
