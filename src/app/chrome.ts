import { isMobileApp, isTauri } from "@/api/app";

/**
 * On macOS the window has no title bar: the system's close / minimise / zoom
 * buttons sit inside our own top bar (see `tauri.conf.json`), so the bar keeps
 * room for them. Elsewhere, and in a plain browser tab, it does not — unless the
 * development stand-in is opened with `?mac`, for screenshots framed as the Mac window.
 * An iPhone's WebKit also says «like Mac OS X», so a phone is ruled out by name.
 */
export const roomForTrafficLights =
  (isTauri() && !isMobileApp() && /Mac/.test(navigator.userAgent)) ||
  (import.meta.env.DEV &&
    !isTauri() &&
    typeof location !== "undefined" &&
    new URLSearchParams(location.search).has("mac"));
