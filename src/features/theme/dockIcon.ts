import { create } from "zustand";
import { type DockIcon, isMobileApp, isTauri, setDockIcon } from "@/api/app";

// «Иконка»: which of the app's two pictures the Dock shows — «Ночь» (the
// bundle's own, the default) or «День». A Mac thing: elsewhere there is no
// Dock and the switch is not offered. Kept in the window's storage and put
// back each launch (the Dock forgets it when the app quits).

const KEY = "cloudify.dockIcon";

/** Only the Mac app has a Dock to dress. */
// An iPhone's WebKit also says «like Mac OS X»: it has no Dock.
export const hasDock = isTauri() && !isMobileApp() && /Mac/.test(navigator.userAgent);

/** In the menu's order; their names are `t.shell.icons`. */
export const DOCK_ICONS: readonly DockIcon[] = ["night", "day"];

function read(): DockIcon {
  try {
    return localStorage.getItem(KEY) === "day" ? "day" : "night";
  } catch {
    return "night";
  }
}

export const useDockIcon = create<{ icon: DockIcon; setIcon: (icon: DockIcon) => void }>()(
  (set) => ({
    icon: read(),
    setIcon: (icon) => {
      set({ icon });
      try {
        localStorage.setItem(KEY, icon);
      } catch {
        // Storage unavailable: it holds for this run.
      }
      if (hasDock) void setDockIcon(icon).catch(() => {});
    },
  }),
);

/** Called once at start: the bundle's picture is the night one, so only «День» needs saying. */
export function startDockIcon() {
  if (hasDock && useDockIcon.getState().icon === "day") void setDockIcon("day").catch(() => {});
}
