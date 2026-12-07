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
  /** Copied into the app's own folder, and the room the copies take. */
  copied: number;
  copyBytes: number;
  /** Asked to be copied but could not be (a full disk): remembered where they lie instead. */
  uncopied: number;
}

/** How many own files there are, how many are the app's copies, and what room those take. */
export interface LocalSummary {
  count: number;
  copies: number;
  copyBytes: number;
}

/** One own file as the edit panel shows it. Mirrors `local_files::Info`. */
export interface LocalInfo {
  id: number;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  hasCover: boolean;
  /** The app keeps its own copy. */
  copied: boolean;
  /** Where it was copied from, or where it lies. */
  origin: string;
  /** The file's extension, lowercase. */
  format: string;
  /** `null` when the file is not there any more. */
  bytes: number | null;
  /** Edits can go into the file itself: an `.mp3` copy of the app's own. */
  tagsWritable: boolean;
}

export type CoverEdit =
  | { kind: "keep" }
  | { kind: "remove" }
  /** The picture the file itself carries. */
  | { kind: "fromFile" }
  /** A JPEG or PNG from this computer. */
  | { kind: "image"; path: string };

export interface LocalEdit {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  cover: CoverEdit;
  /** Also into the copy's own tags, where it can be. */
  writeTags: boolean;
}

export interface LocalEdited {
  track: Track;
  /** The edits went into the copy's own tags too. */
  written: boolean;
  /** The cover was to come from the file, and the file has none. */
  noCoverInFile: boolean;
}

/** Every own file, newest first. */
export function localFiles(): Promise<Track[]> {
  return call<Track[]>("local_files");
}

/** Takes files and folders in: as copies in the app's own folder with `copy`, else remembered where they lie. */
export function addLocalFiles(paths: string[], copy: boolean): Promise<LocalAdded> {
  return call<LocalAdded>("add_local_files", { paths, copy });
}

/** Lets files go: the app's own copies are deleted, the person's originals stay where they are. */
export function removeLocalFiles(ids: number[]): Promise<number> {
  return call<number>("remove_local_files", { ids });
}

export function localFilesSummary(): Promise<LocalSummary> {
  return call<LocalSummary>("local_files_summary");
}

export function localFileInfo(id: number): Promise<LocalInfo> {
  return call<LocalInfo>("local_file_info", { id });
}

/** Saves what the person changed: in the app's own data, and in an `.mp3` copy's tags when asked. */
export function editLocalFile(id: number, edit: LocalEdit): Promise<LocalEdited> {
  return call<LocalEdited>("edit_local_file", { id, edit });
}

/** Where the window reads an own file: the app's own protocol, never its path. `null` in a browser tab. */
export function localTrackUrl(trackId: number): string | null {
  return isTauri() ? convertFileSrc(`local/${trackId}`, "cloudify") : null;
}
