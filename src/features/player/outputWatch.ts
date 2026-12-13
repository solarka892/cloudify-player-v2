import { listen } from "@tauri-apps/api/event";
import { isMobileApp, isTauri } from "@/api/app";
import { usePlayer } from "@/features/player/store";
import { usePrefs } from "@/features/settings/prefs";
import { tr } from "@/i18n";

// Headphones pulled out on a computer: Rust watches the system's sound output
// (`crates/outputs`) and says `output-gone` when the one that played went away;
// the music pauses, unless that is turned off in «Звук». A phone pauses through
// its own system (the plugin's `media-action`), always.

/** What to do when the output went away; exported for the tests. */
export function onOutputGone() {
  if (!usePrefs.getState().pauseOnUnplug) return;
  const player = usePlayer.getState();
  if (!player.playing) return;
  player.setPlaying(false);
  player.say(tr().player.says.outputGone);
}

/** Starts listening; returns the function that stops it. Nothing happens off the desktop app. */
export function startOutputWatch(): () => void {
  if (!isTauri() || isMobileApp()) return () => {};
  let stop: (() => void) | null = null;
  let stopped = false;
  void listen("output-gone", onOutputGone).then((unlisten) => {
    if (stopped) unlisten();
    else stop = unlisten;
  });
  return () => {
    stopped = true;
    stop?.();
  };
}
