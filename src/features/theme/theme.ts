import { create } from "zustand";
import { paintSystemBars } from "@/ui/systemBars";
import { crossFade } from "@/ui/transition";

// The theme: dark (as the app was designed), light, or as the system is. The
// choice is kept in the window's storage; the page itself always carries the
// one it resolves to (`data-theme="dark" | "light"` on <html>), set before the
// first frame so the window never flashes the other one. «Как в системе»
// follows macOS / Windows as they change, without a restart.

export type Theme = "dark" | "light" | "system";

const KEY = "cloudify.theme";

/** In the menu's order; their names are `t.shell.themes`. */
export const THEMES: readonly Theme[] = ["dark", "light", "system"];

function read(): Theme {
  try {
    const kept = localStorage.getItem(KEY);
    return kept === "light" || kept === "system" ? kept : "dark";
  } catch {
    return "dark";
  }
}

const systemLight = () => matchMedia("(prefers-color-scheme: light)").matches;

/** The theme the page is drawn in for a choice. */
export function resolveTheme(theme: Theme, light = systemLight()): "dark" | "light" {
  return theme === "system" ? (light ? "light" : "dark") : theme;
}

function apply(theme: Theme) {
  const resolved = resolveTheme(theme);
  document.documentElement.dataset.theme = resolved;
  paintSystemBars(resolved);
}

export const useTheme = create<{ theme: Theme; setTheme: (theme: Theme) => void }>()((set) => ({
  theme: read(),
  setTheme: (theme) => {
    set({ theme });
    crossFade(() => apply(theme));
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      // Storage unavailable: it holds for this run.
    }
  },
}));

/** Called once before the first render. */
export function startTheme() {
  apply(useTheme.getState().theme);
  const follow = () => {
    if (useTheme.getState().theme === "system") apply("system");
  };
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", follow);
  // Coming back from the system's settings looks again, in case the change was missed.
  window.addEventListener("focus", follow);
}
