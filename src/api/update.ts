import { listen } from "@tauri-apps/api/event";
import { isTauri } from "@/api/app";
import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/update.rs: a newer Cloudify from GitHub.

export interface UpdateInfo {
  version: string;
  current: string;
  notes: string | null;
}

export interface UpdateProgress {
  downloaded: number;
  total: number | null;
}

/** A newer release, or `null` when this one is the newest. */
export function updateCheck(): Promise<UpdateInfo | null> {
  return call<UpdateInfo | null>("update_check");
}

/** Downloads and installs what the last check found; the app restarts into it. */
export function updateInstall(): Promise<void> {
  return call<void>("update_install");
}

/** Hears how far the download is; returns the way to stop listening. */
export function onUpdateProgress(listener: (progress: UpdateProgress) => void): () => void {
  if (!isTauri()) return () => {};
  const stop = listen<UpdateProgress>("update-progress", (event) => listener(event.payload));
  return () => {
    void stop.then((unlisten) => unlisten());
  };
}
