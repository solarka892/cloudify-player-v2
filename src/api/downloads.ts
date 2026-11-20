import { convertFileSrc } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { isTauri } from "@/api/app";
import { call } from "@/api/invoke";
import type {
  DownloadAsked,
  DownloadEvent,
  DownloadsListing,
  DownloadsSize,
  Track,
} from "@/api/types";

// Twins of src-tauri/src/commands/downloads.rs.

/** Every saved track (newest first) and every download not finished yet. */
export function downloads(): Promise<DownloadsListing> {
  return call<DownloadsListing>("downloads");
}

/** Puts tracks in the download queue; Go+ and encrypted-only ones come back refused, with why. */
export function downloadTracks(tracks: Track[]): Promise<DownloadAsked> {
  return call<DownloadAsked>("download_tracks", { tracks });
}

export function pauseDownload(trackId: number): Promise<void> {
  return call<void>("download_pause", { trackId });
}

export function pauseAllDownloads(): Promise<void> {
  return call<void>("download_pause_all");
}

/** Lets paused or failed downloads go on: these, or all; `onlyNetwork` takes only those the network stopped. */
export function resumeDownloads(trackIds: number[] | null, onlyNetwork = false): Promise<number> {
  return call<number>("download_resume", { trackIds, onlyNetwork });
}

/** Stops a download and forgets what it fetched. */
export function cancelDownload(trackId: number): Promise<void> {
  return call<void>("download_cancel", { trackId });
}

/** Deletes saved copies; resolves to how many there were. */
export function deleteDownloads(trackIds: number[]): Promise<number> {
  return call<number>("download_delete", { trackIds });
}

export function downloadsSize(): Promise<DownloadsSize> {
  return call<DownloadsSize>("downloads_size");
}

/** Hears every change; returns the way to stop listening. */
export function onDownloadEvent(listener: (event: DownloadEvent) => void): () => void {
  if (isTauri()) {
    const stop = listen<DownloadEvent>("downloads", (event) => listener(event.payload));
    return () => {
      void stop.then((unlisten) => unlisten());
    };
  }
  if (import.meta.env.DEV) {
    let off: (() => void) | null = null;
    let gone = false;
    void import("@/dev/downloads").then(({ onDevDownloadEvent }) => {
      if (!gone) off = onDevDownloadEvent(listener);
    });
    return () => {
      gone = true;
      off?.();
    };
  }
  return () => {};
}

/**
 * Where the window reads a saved track: the app's own protocol, never a path.
 * `null` in a browser tab, where the stand-in streams instead.
 */
export function savedTrackUrl(trackId: number): string | null {
  return isTauri() ? convertFileSrc(`track/${trackId}`, "cloudify") : null;
}

/** The saved cover, for lists that must read without a network; `null` in a browser tab. */
export function savedCoverUrl(trackId: number): string | null {
  return isTauri() ? convertFileSrc(`cover/${trackId}`, "cloudify") : null;
}
