import { create } from "zustand";
import { isTauri } from "@/api/app";
import { type LocalSound, localSounds } from "@/api/localFiles";
import { isPlain } from "@/features/sound/cut";

// How each own file is played (its trim, fades and gain), as kept in the
// stash beside the file: read once at the start, changed by the edit panel.
// The player reads it here as it loads a track; the bar's waveform too.

interface Cuts {
  /** Own tracks played otherwise than as the file is, by track id. */
  byTrack: ReadonlyMap<number, LocalSound>;
  /** The stash has answered (or there is no stash: a browser tab). */
  loaded: boolean;
  /** One track's edit, as just saved; a plain one is forgotten. */
  set: (trackId: number, sound: LocalSound) => void;
}

export const useCuts = create<Cuts>()((set) => ({
  byTrack: new Map(),
  loaded: false,
  set: (trackId, sound) =>
    set((s) => {
      const byTrack = new Map(s.byTrack);
      if (isPlain(sound)) byTrack.delete(trackId);
      else byTrack.set(trackId, sound);
      return { byTrack };
    }),
}));

let loading: Promise<void> | null = null;

/** Reads every edit from the stash, once; later calls wait for the same answer. */
export function loadCuts(): Promise<void> {
  if (loading) return loading;
  loading = (isTauri() ? localSounds() : Promise.resolve([]))
    .catch(() => [])
    .then((list) => {
      const byTrack = new Map(useCuts.getState().byTrack);
      for (const { trackId, sound } of list) if (!byTrack.has(trackId)) byTrack.set(trackId, sound);
      useCuts.setState({ byTrack, loaded: true });
    });
  return loading;
}

/** A track's edit now, or `null` when it plays as the file is. */
export function cutNow(trackId: number): LocalSound | null {
  return useCuts.getState().byTrack.get(trackId) ?? null;
}

/** A track's edit, once the stash has answered. */
export async function cutFor(trackId: number): Promise<LocalSound | null> {
  if (!useCuts.getState().loaded) await loadCuts();
  return cutNow(trackId);
}
