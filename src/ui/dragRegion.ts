import { isAndroidApp } from "@/api/app";

/**
 * What makes a bar move the window when dragged: spread on the element. The
 * Android app has no window to move, so there the bar is a plain bar.
 */
export const dragRegion: { "data-tauri-drag-region"?: true } = isAndroidApp()
  ? {}
  : { "data-tauri-drag-region": true };
