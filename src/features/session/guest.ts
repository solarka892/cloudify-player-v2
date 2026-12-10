import { create } from "zustand";
import type { Me } from "@/api/types";

// «Войти без аккаунта»: the app without SoundCloud — own files, saved tracks, the
// diary. Remembered on this phone until the person signs in (or leaves it from the
// avatar's menu). For now on the iPhone only (docs/android-todo.md).

const KEY = "cloudify.guest";

/** Nobody's id on SoundCloud: what is kept per account is kept for the guest apart. */
export const GUEST_ID = 0;

function saved(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export const useGuest = create<{ on: boolean; set: (on: boolean) => void }>()((set) => ({
  on: saved(),
  set: (on) => {
    set({ on });
    try {
      if (on) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {
      // Storage unavailable: it holds for this run.
    }
  },
}));

export function isGuest(me: Me | null | undefined): boolean {
  return me?.user.id === GUEST_ID;
}

/** Who the window says is here: nobody, in the interface's word. */
export function guestMe(name: string): Me {
  return {
    plan: "free",
    user: {
      id: GUEST_ID,
      urn: "soundcloud:users:0",
      username: name,
      fullName: null,
      permalinkUrl: null,
      avatarUrl: null,
      bannerUrl: null,
      description: null,
      city: null,
      countryCode: null,
      followersCount: null,
      followingsCount: null,
      trackCount: null,
      playlistCount: null,
      likesCount: null,
      verified: false,
    },
  };
}
