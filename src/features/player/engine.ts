import type Hls from "hls.js";
import { savedTrackUrl } from "@/api/downloads";
import { ApiError } from "@/api/invoke";
import { stream as resolveStream } from "@/api/player";
import type { Stream, Track } from "@/api/types";
import { savedCopy } from "@/features/downloads/store";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useProblems } from "@/features/problems/store";
import { requestFailed, requestSucceeded } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { artworkUrl } from "@/ui/artworkUrl";

type State = ReturnType<typeof usePlayer.getState>;

/** Five unplayable tracks in a row is a pattern, not bad luck: stop instead of racing through the queue. */
const MAX_FAILURES_IN_A_ROW = 5;

/**
 * Plays the player store's current track through one `<audio>` element and
 * reports back what really happens. A track's stream is resolved (as the
 * signed-in user) only when it is about to play: the signed URL is short-lived.
 * HLS plays natively where the webview can (WKWebView on macOS) and through
 * hls.js elsewhere. Also wires the OS media keys and "Now Playing" (Media Session).
 *
 * Returns the function that stops it.
 */
export function startAudioEngine(): () => void {
  const audio = new Audio();
  audio.preload = "auto";
  let hls: Hls | null = null;
  /** Which `loadId:trackId` the element currently holds; `null` when empty. */
  let loadedKey: string | null = null;
  /** Each load gets a number; an answer for an older one is dropped. */
  let loadToken = 0;
  let failures = 0;
  /** The element plays the track's saved copy, not its stream. */
  let fromCopy = false;
  const media = "mediaSession" in navigator ? navigator.mediaSession : null;
  const state = () => usePlayer.getState();
  const keyOf = (s: State) => `${s.loadId}:${currentTrack(s)?.id ?? "-"}`;

  const destroyHls = () => {
    hls?.destroy();
    hls = null;
  };

  const empty = () => {
    loadToken += 1;
    loadedKey = null;
    destroyHls();
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  };

  const seekWhenReady = (seconds: number) => {
    if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
      audio.currentTime = seconds;
      return;
    }
    const token = loadToken;
    audio.addEventListener(
      "loadedmetadata",
      () => {
        // A newer track may have taken the element meanwhile; this seek was for the old one.
        if (token === loadToken) audio.currentTime = seconds;
      },
      { once: true },
    );
  };

  const fail = (error: unknown) => {
    const s = state();
    const track = currentTrack(s);
    const { kind } = ApiError.from(error);
    loadedKey = null;
    s.report({ buffering: false });
    // No network and no sign-in are the whole window's news: the status button and the light say them.
    requestFailed(error);
    if (kind === "network") {
      s.setPlaying(false);
      if (track) {
        useProblems.getState().add({
          id: "stream",
          kind: "action",
          title: "Трек не загрузился",
          text: `Нет сети, и «${track.title}» не загрузился, поэтому плеер на паузе. Включи снова, когда интернет вернётся.`,
          short: "Трек не загрузился",
          error: ApiError.from(error),
          cause: error,
        });
      }
      return;
    }
    if (kind === "unauthorized") {
      s.setPlaying(false);
      return;
    }
    failures += 1;
    if (failures >= MAX_FAILURES_IN_A_ROW) {
      failures = 0;
      s.setPlaying(false);
      s.say("Несколько треков подряд здесь не играют — остановился.");
      // Five in a row is a pattern: maybe SoundCloud changed how it hands out sound.
      useProblems.getState().add({
        id: "streams",
        kind: "action",
        ...actionWords(
          "Треки подряд не играют",
          "Пять треков подряд не заиграли, поэтому плеер остановился.",
          error,
        ),
        error: ApiError.from(error),
        cause: error,
      });
      return;
    }
    s.say(track ? `«${track.title}» здесь не играет — включаю следующий` : null);
    s.next("unavailable");
  };

  const playNow = async () => {
    try {
      await audio.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        state().setPlaying(false);
        state().say("Система не дала включить звук сама — нажми «Играть».");
        return;
      }
      fail(new ApiError("not-available", String(error)));
    }
  };

  const attach = async (source: Stream) => {
    destroyHls();
    if (source.protocol === "hls" && !audio.canPlayType("application/vnd.apple.mpegurl")) {
      const { default: HlsPlayer } = await import("hls.js");
      if (!HlsPlayer.isSupported()) {
        throw new ApiError("not-available", "this webview cannot play HLS");
      }
      // No worker: the app's content security policy allows no blob: scripts.
      const instance = new HlsPlayer({ enableWorker: false });
      instance.on(HlsPlayer.Events.ERROR, (_event, data) => {
        if (data.fatal) fail(new ApiError("not-available", data.details));
      });
      instance.loadSource(source.url);
      instance.attachMedia(audio);
      hls = instance;
    } else {
      audio.src = source.url;
    }
  };

  /**
   * Loads a track: its saved copy when there is one (no network needed), or
   * its stream, resolved now. `copy: false` skips the copy (it failed to read).
   */
  const load = async (track: Track, key: string, startAt: number, copy = true) => {
    empty();
    const token = loadToken;
    loadedKey = key;
    fromCopy = false;
    state().report({ buffering: true, position: startAt });
    try {
      const saved = copy ? savedCopy(track.id) : null;
      const local = saved ? savedTrackUrl(track.id) : null;
      let source: Stream;
      if (saved && local) {
        source = {
          url: local,
          protocol: "progressive",
          mimeType: saved.format === "mp3" ? "audio/mpeg" : "audio/mp4",
          preview: false,
        };
        fromCopy = true;
      } else {
        source = await resolveStream(track.id);
        requestSucceeded();
      }
      if (token !== loadToken) return;
      await attach(source);
      if (token !== loadToken) return;
      if (startAt > 0) seekWhenReady(startAt);
      if (source.preview) {
        state().say(`«${track.title}» — Go+: SoundCloud даёт послушать только 30 секунд`);
      }
      if (state().playing) await playNow();
    } catch (error) {
      if (token === loadToken) fail(error);
    }
  };

  const describe = (track: Track | null) => {
    if (!media) return;
    if (!track || typeof MediaMetadata === "undefined") {
      media.metadata = null;
      return;
    }
    media.metadata = new MediaMetadata({
      title: track.title,
      artist: track.user?.username ?? "",
      album: "Cloudify",
      artwork: track.artworkUrl
        ? [{ src: artworkUrl(track.artworkUrl, 500), sizes: "500x500" }]
        : [],
    });
  };

  const sync = (s: State, prev: State) => {
    const track = currentTrack(s);
    const key = keyOf(s);
    if (s.volume !== prev.volume || s.muted !== prev.muted) {
      audio.volume = s.volume;
      audio.muted = s.muted;
    }
    if (!track) {
      if (loadedKey) empty();
      describe(null);
    } else if (key !== keyOf(prev)) {
      describe(track);
      // A new track, or the same one again: load it now if sound is wanted, else on play.
      if (s.playing) void load(track, key, s.startAt);
      else empty();
    } else if (s.playing !== prev.playing) {
      if (!s.playing) audio.pause();
      else if (loadedKey === key) void playNow();
      else void load(track, key, s.position);
    }
    if (track && s.seekId !== prev.seekId && loadedKey === key) seekWhenReady(s.position);
    if (media) media.playbackState = track ? (s.playing ? "playing" : "paused") : "none";
  };

  const report = (patch: Parameters<State["report"]>[0]) => {
    if (loadedKey && loadedKey === keyOf(state())) state().report(patch);
  };

  const listeners: [keyof HTMLMediaElementEventMap, () => void][] = [
    ["timeupdate", () => report({ position: audio.currentTime })],
    [
      "durationchange",
      () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          report({ duration: audio.duration });
        }
      },
    ],
    ["waiting", () => report({ buffering: true })],
    [
      "playing",
      () => {
        failures = 0;
        report({ buffering: false });
      },
    ],
    [
      "ended",
      () => {
        if (loadedKey) state().next("ended");
      },
    ],
    [
      "error",
      () => {
        // Emptying the element is not a failure; only a real source failing is.
        if (!loadedKey || (!audio.currentSrc && !hls)) return;
        const s = state();
        const track = currentTrack(s);
        if (fromCopy && track && loadedKey === keyOf(s)) {
          // The saved copy would not read (deleted behind the app's back): stream it instead.
          void load(track, loadedKey, audio.currentTime || s.position, false);
          return;
        }
        fail(new ApiError("not-available", audio.error?.message || "the audio failed to load"));
      },
    ],
  ];
  for (const [event, handler] of listeners) audio.addEventListener(event, handler);

  const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
    ["play", () => state().setPlaying(true)],
    ["pause", () => state().setPlaying(false)],
    ["nexttrack", () => state().next("skip")],
    ["previoustrack", () => state().previous()],
    [
      "seekto",
      (details) => {
        if (details.seekTime != null) state().seek(details.seekTime);
      },
    ],
  ];
  for (const [action, handler] of actions) {
    try {
      media?.setActionHandler(action, handler);
    } catch {
      // This webview does not know the action; the in-app buttons still work.
    }
  }

  const initial = state();
  audio.volume = initial.volume;
  audio.muted = initial.muted;
  describe(currentTrack(initial));
  const unsubscribe = usePlayer.subscribe(sync);

  return () => {
    unsubscribe();
    for (const [event, handler] of listeners) audio.removeEventListener(event, handler);
    for (const [action] of actions) {
      try {
        media?.setActionHandler(action, null);
      } catch {
        // Never set.
      }
    }
    empty();
    describe(null);
  };
}
