import { isAndroidApp } from "@/api/app";
import { type MediaState, mediaStop, mediaUpdate, onMediaAction } from "@/api/media";
import { shownName } from "@/features/names/store";
import { currentTrack, hasNext, usePlayer } from "@/features/player/store";
import { tr } from "@/i18n";
import { artworkUrl } from "@/ui/artworkUrl";

// Android's lock screen and notification: what plays goes there, and presses
// there come back as the player's own moves. (On the desktop the engine's
// Media Session does this; the system shows it itself.) The lock screen
// counts the position on from where it was told, so it is told again only
// when something changes: the track, playing or paused, a seek.

type PlayerState = ReturnType<typeof usePlayer.getState>;

function stateOf(s: PlayerState): MediaState | null {
  const track = currentTrack(s);
  if (!track) return null;
  const name = shownName(track);
  const words = tr().player.lockScreen;
  return {
    title: name.title,
    artist: name.artist,
    artwork: track.artworkUrl ? artworkUrl(track.artworkUrl, 500) : null,
    durationMs: Math.round((s.duration || track.durationMs / 1000) * 1000),
    positionMs: Math.round(s.position * 1000),
    playing: s.playing,
    hasPrevious: s.index > 0,
    hasNext: hasNext(s),
    channelName: words.channel,
    playWord: words.play,
    pauseWord: words.pause,
    previousWord: words.previous,
    nextWord: words.next,
  };
}

/** Starts telling the lock screen; returns the function that stops it. Nothing happens off Android. */
export function startLockScreen(): () => void {
  if (!isAndroidApp()) return () => {};
  let shown = false;
  const tell = (s: PlayerState) => {
    const state = stateOf(s);
    if (state) {
      shown = true;
      void mediaUpdate(state).catch(() => {});
    } else if (shown) {
      shown = false;
      void mediaStop().catch(() => {});
    }
  };
  tell(usePlayer.getState());
  const unsubscribe = usePlayer.subscribe((s, prev) => {
    if (
      currentTrack(s) !== currentTrack(prev) ||
      s.playing !== prev.playing ||
      s.seekId !== prev.seekId ||
      (s.duration !== prev.duration && prev.duration === 0)
    ) {
      tell(s);
    }
  });
  let stopListening: (() => void) | null = null;
  let stopped = false;
  void onMediaAction(({ action, positionMs }) => {
    const player = usePlayer.getState();
    if (action === "play") player.setPlaying(true);
    else if (action === "pause" || action === "stop") player.setPlaying(false);
    else if (action === "next") player.next("skip");
    else if (action === "previous") player.previous();
    else if (action === "seek" && positionMs !== undefined) player.seek(positionMs / 1000);
  }).then((unlisten) => {
    if (stopped) unlisten();
    else stopListening = unlisten;
  });
  return () => {
    stopped = true;
    unsubscribe();
    stopListening?.();
    if (shown) void mediaStop().catch(() => {});
  };
}
