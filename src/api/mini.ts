import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "@/api/app";
import type { Lang } from "@/i18n/lang";

// The mini player's window and the keys that work from anywhere. Twins:
// `src-tauri/src/commands/mini.rs`, `src-tauri/src/mini.rs` and
// `src-tauri/src/global_keys.rs`. The two windows talk through events only:
// the main one (where the music plays) tells the mini one what plays, and
// hears its presses back. The mini window never asks SoundCloud anything.

/** Where the mini window stands, in points. Mirrors `mini::Place`. */
export interface MiniPlace {
  x: number;
  y: number;
  width: number;
}

/** What the mini window shows: everything it knows, sent whole each time. */
export interface MiniState {
  track: {
    id: number;
    /** As the app shows them (real names). */
    title: string;
    artist: string;
    artwork: string | null;
  } | null;
  playing: boolean;
  buffering: boolean;
  /** Seconds; sent about once a second while it plays, and at once on a seek. */
  position: number;
  duration: number;
  liked: boolean;
  canNext: boolean;
  /** The main window's three light colours as CSS, or `null` while it has none of its own yet. */
  glow: readonly [string, string, string] | null;
  theme: "dark" | "light";
  lang: Lang;
}

/** A press in the mini window, for the main one to do. */
export type MiniCommand = "toggle" | "next" | "previous" | "like";

/** A key pressed anywhere, as Rust names it (`global_keys.rs`). */
export type GlobalKey = "play" | "next" | "previous" | "mini";

export const MINI_LABEL = "mini";
/** Main → mini: the whole `MiniState`. */
export const STATE_EVENT = "mini-state";
/** Mini → main: a `MiniCommand`. */
export const COMMAND_EVENT = "mini-command";
/** Mini → main: drawn and listening, send the state. */
export const READY_EVENT = "mini-ready";
/** Rust → main: the mini window moved or was resized (`MiniPlace`). */
export const PLACE_EVENT = "mini-place";
/** Rust → main: the mini window is gone. */
export const CLOSED_EVENT = "mini-closed";
/** Rust → main: a `GlobalKey`. */
export const GLOBAL_KEY_EVENT = "global-key";

/** The window this page is drawn in: `main`, `mini`, or `null` in a plain browser tab. */
export function windowLabel(): string | null {
  if (!isTauri()) return null;
  const internals = (
    window as unknown as {
      __TAURI_INTERNALS__?: { metadata?: { currentWindow?: { label?: string } } };
    }
  ).__TAURI_INTERNALS__;
  return internals?.metadata?.currentWindow?.label ?? null;
}

/** The app on a computer: a phone has no mini window and no keys from anywhere. */
export function hasMini(): boolean {
  return isTauri() && !/Android|iPhone|iPad/i.test(navigator.userAgent);
}

export function miniOpen(place: MiniPlace | null): Promise<void> {
  return invoke<void>("mini_open", { place });
}

/** `true` when the mini window is now open. */
export function miniToggle(place: MiniPlace | null): Promise<boolean> {
  return invoke<boolean>("mini_toggle", { place });
}

export function miniClose(): Promise<void> {
  return invoke<void>("mini_close");
}

export function miniBack(): Promise<void> {
  return invoke<void>("mini_back");
}

/** Takes the keys that work from anywhere (`on`), or gives them back to the system. */
export function setGlobalKeys(on: boolean): Promise<void> {
  return invoke<void>("global_keys", { on });
}

/** Whether this window is minimized (in the Dock or the taskbar). */
export function isMinimized(): Promise<boolean> {
  return getCurrentWindow().isMinimized();
}
