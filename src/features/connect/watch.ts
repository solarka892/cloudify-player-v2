import { isAndroidApp } from "@/api/app";
import {
  discordClear,
  discordSet,
  type Heard,
  lastfmNowPlaying,
  lastfmScrobble,
} from "@/api/connect";
import { isLocal } from "@/api/localFiles";
import type { Track } from "@/api/types";
import { useDiscord, useLastfm } from "@/features/connect/store";
import { shownName } from "@/features/names/store";
import { currentTrack, usePlayer } from "@/features/player/store";
import { tr } from "@/i18n";
import { artworkUrl } from "@/ui/artworkUrl";

// What the optional connections hear of the playing track. Last.fm gets
// «now playing» with the first sound and a scrobble once the track has really
// been heard — half of it or four minutes, whichever comes first, and only for
// tracks of 30 seconds or more (Last.fm's own rule). Discord shows the track
// while it plays and takes the status away when it stops. Names are the
// shown (real) ones. Nothing leaves while both are off.

/** A step of the position bigger than this is a seek, not sound being heard. */
const MAX_STEP_S = 1.5;
const MIN_TRACK_S = 30;
const MAX_NEEDED_S = 240;
/** The status moves when the start differs by more than this (a seek). */
const DRIFT_S = 3;

type State = ReturnType<typeof usePlayer.getState>;

interface Listen {
  loadId: number;
  track: Track;
  position: number;
  listened: number;
  /** Unix seconds the first sound began. */
  startedAt: number | null;
  scrobbled: boolean;
}

/** The track as Last.fm and Discord should name it; `null` for an unnamed own file. */
function heardOf(track: Track): Heard | null {
  const name = shownName(track);
  if (!name.artist || (isLocal(track) && name.artist === tr().local.ownFile)) return null;
  return {
    artist: name.artist,
    title: name.title,
    album: null,
    seconds: Math.round(track.fullDurationMs / 1000),
  };
}

export function startConnectWatcher(clock: () => number = Date.now): () => void {
  let listen: Listen | null = null;
  let shown: { trackId: number; start: number } | null = null;
  let chain: Promise<unknown> = Promise.resolve();
  const later = (job: () => Promise<unknown>) => {
    chain = chain.then(job).catch(() => undefined);
  };

  void useLastfm.getState().refresh();

  const connected = () => useLastfm.getState().status?.connected === true;

  const toLastfm = (l: Listen) => {
    if (!connected() || l.scrobbled) return;
    const heard = heardOf(l.track);
    if (!heard || heard.seconds < MIN_TRACK_S) return;
    if (l.listened < Math.min(heard.seconds / 2, MAX_NEEDED_S)) return;
    l.scrobbled = true;
    const at = l.startedAt ?? Math.round(clock() / 1000);
    later(async () => {
      try {
        await lastfmScrobble(heard, at);
      } catch {
        // A refused sign-in: the status says so next time it is read.
        void useLastfm.getState().refresh();
      }
    });
  };

  const toDiscord = (s: State) => {
    // The Android app has no Discord beside it; a status turned on elsewhere stays off.
    const on = useDiscord.getState().on && !isAndroidApp();
    const { appId } = useDiscord.getState();
    const track = currentTrack(s);
    const heard = track ? heardOf(track) : null;
    if (!on || !appId || !track || !heard || !s.playing) {
      if (shown) {
        shown = null;
        later(() => discordClear());
      }
      return;
    }
    const start = Math.round(clock() / 1000 - s.position);
    if (shown && shown.trackId === track.id && Math.abs(start - shown.start) <= DRIFT_S) return;
    shown = { trackId: track.id, start };
    later(() =>
      discordSet({
        appId,
        title: heard.title,
        artist: heard.artist,
        cover: track.artworkUrl ? artworkUrl(track.artworkUrl, 500) : null,
        start,
        end: start + heard.seconds,
      }),
    );
  };

  const watch = (s: State) => {
    const track = currentTrack(s);
    if (!track) {
      listen = null;
      toDiscord(s);
      return;
    }
    if (!listen || listen.loadId !== s.loadId || listen.track.id !== track.id) {
      listen = {
        loadId: s.loadId,
        track,
        position: s.position,
        listened: 0,
        startedAt: null,
        scrobbled: false,
      };
    }
    const l = listen;
    const step = s.position - l.position;
    if (s.playing && step > 0 && step <= MAX_STEP_S) {
      if (l.startedAt === null) {
        l.startedAt = Math.round(clock() / 1000);
        const heard = connected() ? heardOf(track) : null;
        if (heard) {
          later(async () => {
            try {
              await lastfmNowPlaying(heard);
            } catch {
              void useLastfm.getState().refresh();
            }
          });
        }
      }
      l.listened += step;
      toLastfm(l);
    }
    l.position = s.position;
    toDiscord(s);
  };

  const stopWatching = usePlayer.subscribe(watch);
  // Turned off, or the id changed: the status goes at once.
  const stopDiscord = useDiscord.subscribe((now, before) => {
    // Another application id is another status: the old one goes first.
    if (shown && (now.appId !== before.appId || now.on !== before.on)) {
      shown = null;
      later(() => discordClear());
    }
    toDiscord(usePlayer.getState());
  });
  return () => {
    stopWatching();
    stopDiscord();
    if (shown) later(() => discordClear());
    shown = null;
  };
}
