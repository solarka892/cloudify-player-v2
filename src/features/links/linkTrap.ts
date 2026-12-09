import { useEffect } from "react";
import { create } from "zustand";
import { isAndroidApp } from "@/api/app";
import { clipboardSoundCloudLink } from "@/api/clipboard";
import { openSoundCloudLink } from "@/features/command/link";
import { useOpener } from "@/features/library/nav";
import { usePlayer } from "@/features/player/store";
import { tr } from "@/i18n";

// «Ловушка ссылок»: copied a SoundCloud link in the browser or a chat and came
// back to the window — the player's line offers to open it here. The
// clipboard is read only when the window comes to the front, and only a
// soundcloud.com link gets through (Rust filters it). Links are not kept:
// the last one offered is remembered only while the app runs, so the same
// link is not offered twice. Off with one switch in the settings. Not in the
// Android app: there links come in through Android's share sheet instead.

const KEY = "cloudify.linkTrap";

function savedOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export const useLinkTrap = create<{ on: boolean; setOn: (on: boolean) => void }>()((set) => ({
  on: savedOn(),
  setOn: (on) => {
    set({ on });
    try {
      localStorage.setItem(KEY, on ? "on" : "off");
    } catch {
      // Private storage unavailable: the switch just won't survive a restart.
    }
  },
}));

let lastOffered: string | null = null;
/** The first look only learns what is there: a link copied before the app started is old news. */
let primed = false;

/** The window can watch the clipboard: not in the Android app. */
export const hasLinkTrap = !isAndroidApp();

/** Mounted once by the shell. */
export function useLinkTrapWatch() {
  const opener = useOpener();
  useEffect(() => {
    if (!hasLinkTrap) return;
    let asking = false;
    const look = async () => {
      if (!useLinkTrap.getState().on || asking) return;
      asking = true;
      try {
        const link = await clipboardSoundCloudLink();
        const wasPrimed = primed;
        primed = true;
        if (!link || link === lastOffered) return;
        lastOffered = link;
        if (!wasPrimed) return;
        const words = tr().shell.linkTrap;
        usePlayer.getState().say(words.found, {
          label: words.open,
          run: () => void openSoundCloudLink(link, opener),
        });
      } catch {
        // No clipboard to read here: nothing to offer.
      } finally {
        asking = false;
      }
    };
    void look();
    window.addEventListener("focus", look);
    return () => window.removeEventListener("focus", look);
  }, [opener]);
}
