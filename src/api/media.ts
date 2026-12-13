import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

// The lock screen and the notification on Android, through the app's Rust
// (the `cloudify-mobile` plugin). Twins: `src-tauri/src/commands/media.rs`.
// On the desktop the window's own Media Session does this, and these are
// never called.

/** What the lock screen shows. Mirrors `tauri_plugin_cloudify_mobile::MediaState`. */
export interface MediaState {
  title: string;
  artist: string;
  artwork: string | null;
  durationMs: number;
  positionMs: number;
  playing: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
  /** The words, in the window's language. */
  channelName: string;
  playWord: string;
  pauseWord: string;
  previousWord: string;
  nextWord: string;
}

/** A press there. Mirrors `tauri_plugin_cloudify_mobile::MediaAction`. */
export interface MediaAction {
  action: "play" | "pause" | "next" | "previous" | "stop" | "seek";
  // (`link` never reaches here: Rust sends it as `incoming-link`.)
  positionMs?: number;
}

export function mediaUpdate(state: MediaState): Promise<void> {
  return invoke<void>("media_update", { state });
}

export function mediaStop(): Promise<void> {
  return invoke<void>("media_stop");
}

export function onMediaAction(handler: (action: MediaAction) => void): Promise<UnlistenFn> {
  return listen<MediaAction>("media-action", (event) => handler(event.payload));
}
