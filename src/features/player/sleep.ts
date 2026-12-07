import { create } from "zustand";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useSound } from "@/features/sound/settings";
import { tr } from "@/i18n";

// «Таймер сна»: the music stops by itself after a while, or when the playing
// track ends. It pauses (nothing is lost: play goes on from there) and says so.
// Not kept across restarts — a timer from yesterday means nothing today.

export const SLEEP_MINUTES = [15, 30, 45, 60] as const;

export type Sleep =
  | { kind: "minutes"; minutes: number; until: number }
  | { kind: "track"; trackId: number }
  | null;

interface SleepState {
  sleep: Sleep;
  /** Minutes from now, or «at the end of this track»; `null` turns it off. */
  setSleep: (choice: number | "track" | null) => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;
let stopWatching: (() => void) | null = null;

const clear = () => {
  if (timer) clearTimeout(timer);
  timer = null;
  stopWatching?.();
  stopWatching = null;
};

const fallAsleep = () => {
  clear();
  useSleep.setState({ sleep: null });
  const player = usePlayer.getState();
  if (player.playing) player.setPlaying(false);
  player.say(tr().player.sleep.stopped);
};

export const useSleep = create<SleepState>()((set) => ({
  sleep: null,
  setSleep: (choice) => {
    clear();
    const words = tr().player.sleep;
    if (choice === null) {
      set({ sleep: null });
      usePlayer.getState().say(words.off);
      return;
    }
    if (choice === "track") {
      const track = currentTrack(usePlayer.getState());
      if (!track) return;
      set({ sleep: { kind: "track", trackId: track.id } });
      // Stops just before the next track would start: before a crossfade begins, or at the end.
      stopWatching = usePlayer.subscribe((s) => {
        const playing = currentTrack(s);
        if (playing?.id !== track.id) {
          fallAsleep();
          return;
        }
        const lead = Math.max(0.6, useSound.getState().settings.crossfade + 0.4);
        if (s.duration > 0 && s.duration - s.position <= lead) fallAsleep();
      });
      usePlayer.getState().say(words.setTrack);
      return;
    }
    const until = Date.now() + choice * 60_000;
    set({ sleep: { kind: "minutes", minutes: choice, until } });
    timer = setTimeout(fallAsleep, choice * 60_000);
    usePlayer.getState().say(words.setMinutes(choice));
  },
}));

/** Whole minutes left on a minutes timer, rounded up: «через 12 мин». */
export function minutesLeft(sleep: Sleep, now: number): number | null {
  if (sleep?.kind !== "minutes") return null;
  return Math.max(1, Math.ceil((sleep.until - now) / 60_000));
}
