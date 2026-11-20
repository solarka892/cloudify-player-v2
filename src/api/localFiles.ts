import { convertFileSrc } from "@tauri-apps/api/core";
import { isTauri } from "@/api/app";
import { call } from "@/api/invoke";
import type { Track } from "@/api/types";

// Twins of src-tauri/src/commands/local_files.rs.

/** Own files' ids start here, far above any SoundCloud id. Mirrors `local_files::LOCAL_BASE`. */
export const LOCAL_BASE = 1_000_000_000_000_000;

/** Whether a track is one of the person's own files, not SoundCloud's. */
export function isLocal(track: Pick<Track, "id" | "urn">): boolean {
  return track.id >= LOCAL_BASE || track.urn.startsWith("local:");
}

export interface LocalAdded {
  added: Track[];
  /** In the library already. */
  already: number;
  /** Could not be read as audio. */
  unreadable: string[];
}

/** Every own file, newest first. */
export function localFiles(): Promise<Track[]> {
  return call<Track[]>("local_files");
}

/** Takes files and folders into the library. */
export function addLocalFiles(paths: string[]): Promise<LocalAdded> {
  return call<LocalAdded>("add_local_files", { paths });
}

/** Lets files go from the library; the files themselves stay where they are. */
export function removeLocalFiles(ids: number[]): Promise<number> {
  return call<number>("remove_local_files", { ids });
}

/** Where the window reads an own file: the app's own protocol, never its path. `null` in a browser tab. */
export function localTrackUrl(trackId: number): string | null {
  return isTauri() ? convertFileSrc(`local/${trackId}`, "cloudify") : null;
}
