import { create } from "zustand";
import { type LastfmStatus, lastfmStatus } from "@/api/connect";

// The two optional connections' switches. Last.fm's state is Rust's (the keys
// and the session live in the keychain); the window only knows whether it is
// signed in. Discord's application id is public (not a secret) and is kept
// here with its switch. Both are off until the person turns them on.

const DISCORD_ON = "cloudify.discord.on";
const DISCORD_ID = "cloudify.discord.id";

function read(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: it holds for this run.
  }
}

interface DiscordState {
  on: boolean;
  appId: string;
  setOn: (on: boolean) => void;
  setAppId: (appId: string) => void;
}

export const useDiscord = create<DiscordState>()((set) => ({
  on: read(DISCORD_ON) === "on",
  appId: read(DISCORD_ID),
  setOn: (on) => {
    set({ on });
    write(DISCORD_ON, on ? "on" : "off");
  },
  setAppId: (appId) => {
    const clean = appId.trim();
    set({ appId: clean });
    write(DISCORD_ID, clean);
  },
}));

interface LastfmState {
  status: LastfmStatus | null;
  set: (status: LastfmStatus | null) => void;
  /** Asks Rust again (at the start, and after the person signs in or out). */
  refresh: () => Promise<void>;
}

export const useLastfm = create<LastfmState>()((set) => ({
  status: null,
  set: (status) => set({ status }),
  refresh: async () => {
    try {
      set({ status: await lastfmStatus() });
    } catch {
      set({ status: null });
    }
  },
}));
