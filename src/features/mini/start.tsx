import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MiniPlayer } from "@/features/mini/MiniPlayer";
import { resolveTheme, useTheme } from "@/features/theme/theme";
import { startLang } from "@/i18n/lang";

/**
 * Draws the mini player instead of the app, in the window called `mini`. The
 * page is see-through around its rounded body; until the main window has
 * spoken it takes the theme and language kept on this computer.
 */
export function startMini(root: HTMLElement) {
  const html = document.documentElement;
  html.dataset.window = "mini";
  html.dataset.theme = resolveTheme(useTheme.getState().theme);
  startLang();
  createRoot(root).render(
    <StrictMode>
      <MiniPlayer />
    </StrictMode>,
  );
}
