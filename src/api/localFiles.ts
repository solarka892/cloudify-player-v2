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
  /** How it is played: its trim, fades and gain. */
  sound: LocalSound;
  /** The whole file's length in seconds, as its tags tell it (0 when unknown). */
  seconds: number;
}

/**
 * How an own file is played, without touching the file: from `start` to
 * `end` (seconds into the file; `null`: its end), fading in and out over so
 * many seconds, louder or quieter by `gainDb`. Mirrors `local_files::SoundEdit`.
 */
export interface LocalSound {
  start: number;
  end: number | null;
  fadeIn: number;
  fadeOut: number;
  gainDb: number;
}

/** One own file's sound edit, for the player. Mirrors `local_files::SoundOf`. */
export interface LocalSoundOf {
  trackId: number;
  sound: LocalSound;
}

/** An own file's outline. Mirrors `sound::Peaks`. */
export interface LocalWaveform {
  /** The file's length, as decoded. */
  seconds: number;
  /** The loudest sample at each even step, 0…1. */
  peaks: number[];
}

export type CoverEdit =
  | { kind: "keep" }
  | { kind: "remove" }
  /** The picture the file itself carries. */
  | { kind: "fromFile" }
  /** A JPEG or PNG from this computer. */
  | { kind: "image"; path: string }
  /** A picture cropped in the window: a JPEG or PNG, in base64. */
  | { kind: "data"; data: string };

export interface LocalEdit {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  cover: CoverEdit;
  /** Also into the copy's own tags, where it can be. */
  writeTags: boolean;
  /** How it is to be played; left out, that stays as it is. */
  sound?: LocalSound;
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

/**
 * The phone's file picker (Android's, the iPhone's «Files»): the chosen files as
 * paths (copies in the app's cache), ready for `addLocalFiles` or `localPicture`.
 */
export function pickFiles(kind: "audio" | "picture", multiple: boolean): Promise<string[]> {
  return call<string[]>("pick_files", { kind, multiple });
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

/** How every own file that is trimmed, faded or made louder is played. */
export function localSounds(): Promise<LocalSoundOf[]> {
  return call<LocalSoundOf[]>("local_sounds");
}

/** An own file's outline, decoded from the file itself. */
export function localWaveform(id: number): Promise<LocalWaveform> {
  return call<LocalWaveform>("local_waveform", { id });
}

/** A cover's bytes, to crop: the one saved for the track, or the file's own (`fromFile`). */
export async function localCoverBytes(id: number, fromFile: boolean): Promise<Uint8Array> {
  return new Uint8Array(await call<ArrayBuffer>("local_cover_bytes", { id, fromFile }));
}

/** A JPEG or PNG from this computer, as bytes to crop. */
export async function localPicture(path: string): Promise<Uint8Array> {
  return new Uint8Array(await call<ArrayBuffer>("local_picture", { path }));
}
