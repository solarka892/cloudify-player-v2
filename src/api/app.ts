import { invoke } from "@tauri-apps/api/core";

/** What the Rust side reports about itself. Mirrors `commands::app::AppInfo`. */
export interface AppInfo {
  name: string;
  version: string;
}

export function appInfo(): Promise<AppInfo> {
  return invoke<AppInfo>("app_info");
}

/** True inside the Tauri window, false in a plain browser tab (e.g. `pnpm dev`). */
export function isTauri(): boolean {
  // No window at all in the tests (Node).
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * The phone app, on Android or on an iPhone/iPad (not a phone-sized browser
 * tab). Hides what means nothing on a phone: the mini window, keys, Discord,
 * local AI, the Dock icon.
 */
export function isMobileApp(): boolean {
  return isAndroidApp() || isIosApp();
}

/** The Android app: Google Drive sync and the system's «back» are its own. */
export function isAndroidApp(): boolean {
  return isTauri() && /Android/i.test(navigator.userAgent);
}

/** The iPhone/iPad app. iPadOS's page says «Macintosh», but a Mac has no touch screen. */
export function isIosApp(): boolean {
  if (!isTauri()) return false;
  const agent = navigator.userAgent;
  return (
    /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
  );
}

/** The Dock's two pictures. Mirrors `dock_icon::DockIcon`. */
export type DockIcon = "night" | "day";

/** Shows the chosen picture in the Dock (macOS; elsewhere nothing happens). */
export function setDockIcon(icon: DockIcon): Promise<void> {
  return invoke<void>("set_dock_icon", { icon });
}

/** The project's own pages. Mirrors `commands::app::ProjectPage`. */
export type ProjectPage =
  | "home"
  | "issues"
  | "license"
  | "telegram"
  | "tiktok"
  | "site"
  | "developer";

/** Opens one of the project's pages in the default browser (a plain tab while developing). */
export function openProjectPage(page: ProjectPage): Promise<void> {
  if (!isTauri()) {
    const repo = "https://github.com/solarka892/cloudify-player-v2";
    const urls: Record<ProjectPage, string> = {
      home: repo,
      issues: `${repo}/issues`,
      license: `${repo}/blob/main/LICENSE`,
      telegram: "https://t.me/cloudify_player",
      tiktok: "https://www.tiktok.com/@cloudify_player",
      site: "https://cloudify-player-v2.vercel.app",
      developer: "https://s01ar.dev",
    };
    window.open(urls[page], "_blank", "noopener");
    return Promise.resolve();
  }
  return invoke<void>("open_project_page", { page });
}

/** How WebView2 puts its picture on the screen (Windows). Mirrors `window_output::Mode`. */
export type WindowOutput = "usual" | "plain" | "processor";
export const WINDOW_OUTPUTS: readonly WindowOutput[] = ["usual", "plain", "processor"];

/** The way this run shows its picture; `null` off Windows (nothing to choose there). */
export function windowOutput(): Promise<WindowOutput | null> {
  if (!isTauri()) return Promise.resolve(null);
  return invoke<WindowOutput | null>("window_output");
}

/** Keeps another way and starts the app again with it. */
export function setWindowOutput(mode: WindowOutput): Promise<void> {
  return invoke<void>("set_window_output", { mode });
}
