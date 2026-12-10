import type Hls from "hls.js";
import { isIosApp, isTauri } from "@/api/app";
import { savedTrackUrl } from "@/api/downloads";
import { ApiError } from "@/api/invoke";
import { isLocal, type LocalSound, localTrackUrl } from "@/api/localFiles";
import { stream as resolveStream, streamFile } from "@/api/player";
import type { Stream, Track } from "@/api/types";
import { savedCopy } from "@/features/downloads/store";
import { shownName } from "@/features/names/store";
import { useSpeed } from "@/features/player/speed";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useProblems } from "@/features/problems/store";
import { requestFailed, requestSucceeded } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { proxyReady, refusedHere } from "@/features/proxy/store";
import {
  envelopeAhead,
  envelopeAt,
  fromFile,
  isPlain,
  playedLength,
  sameCut,
  span,
  toFile,
} from "@/features/sound/cut";
import { cutFor, loadCuts, useCuts } from "@/features/sound/cuts";
import {
  type DeckNodes,
  dbToGain,
  existingGraph,
  levelFor,
  measured,
  measuredNow,
  soundGraph,
  useRouting,
} from "@/features/sound/graph";
import { useSound } from "@/features/sound/settings";
import { tr } from "@/i18n";
import { artworkUrl } from "@/ui/artworkUrl";

type State = ReturnType<typeof usePlayer.getState>;

/** Five unplayable tracks in a row is a pattern, not bad luck: stop instead of racing through the queue. */
const MAX_FAILURES_IN_A_ROW = 5;
/** The next track is made ready this long before the playing one ends. */
const PRELOAD_LEAD = 12;
/** Exact silence through the graph for this long, mid-track, means the graph gives nothing. */
const SILENT_SECONDS = 8;

/**
 * WebKit's Web Audio hears exact silence from a media element fed by Media
 * Source Extensions (hls.js), and its own HLS never reaches Web Audio at all;
 * a plain file it hears. So there the app joins a stream into one file first
 * (`stream_file`), and the equaliser, the levelling, the crossfade, the
 * visualizer and the dancing light all work. Chromium's webviews hear hls.js.
 */
const wholeFiles =
  isTauri() &&
  /AppleWebKit/.test(navigator.userAgent) &&
  !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent);

/**
 * A media element routed into Web Audio hands its sound on through a queue:
 * after a seek, what was queued from the old place still comes out first.
 * In WebKit (the Mac and the iPhone) that queue is about 0.45 s, and neither
 * a seek nor a pause empties it (measured with a tone: the old place kept
 * sounding 443 ms, the new one started at 443). Loading the same file again
 * does empty it: the new place sounds after 160–185 ms, with nothing old. So
 * there a seek reloads the file at the new second (`reloadAt`). Elsewhere
 * (Chromium) the queue is shorter: the gate stays shut this long after the seek.
 */
const STALE_SECONDS = 0.15;

/** One `<audio>` and what it holds. Two of them take turns, so one track can cross into the next. */
interface Deck {
  audio: HTMLAudioElement;
  hls: Hls | null;
  /** Its way through the sound graph; `null` while it plays directly. */
  nodes: DeckNodes | null;
  /** Which `loadId:trackId` it holds; `null` when empty. */
  key: string | null;
  /** The track it holds, also when it was made ready ahead (no key yet). */
  trackId: number | null;
  /** It plays the track's saved copy, not its stream. */
  fromCopy: boolean;
  /** Each load gets a number; an answer for an older one is dropped. */
  token: number;
  /** Made ready ahead for the next track and able to play. */
  ready: boolean;
  /**
   * An own file's trim, fades and gain; `null` plays the file as it is. The
   * store hears «played» seconds (0 at the trim's start), the element the file's.
   */
  cut: LocalSound | null;
  /** It reached the trim's end and stopped there. */
  ending: boolean;
  /** Stops it right at the trim's end, between two `timeupdate`s. */
  endTimer: ReturnType<typeof setTimeout> | null;
  /** The engine paused it itself: the `pause` that follows is not the system's. */
  hushed: boolean;
  /** Its gate was closed for a seek: how long it stays shut once the deck plays, in seconds. */
  gated: number | null;
}

/**
 * Plays the player store's current track and reports back what really
 * happens. Two decks take turns: while one plays, the next track is made
 * ready on the other, so it starts at once — or, with a crossfade set, the
 * two overlap and cross. Sound goes through one Web Audio graph (the
 * equaliser, levelling, night mode, balance, the light's analyser); where
 * that graph is missing or gives silence, the decks play directly instead.
 *
 * A track's stream is resolved (as the signed-in user) only when it is about
 * to play: the signed URL is short-lived. A saved track plays from its file.
 * Also wires the OS media keys and "Now Playing" (Media Session).
 *
 * Returns the function that stops it.
 */
export function startAudioEngine(): () => void {
  const decks: [Deck, Deck] = [makeDeck(), makeDeck()];
  let active = 0;
  let failures = 0;
  /** The next track was handed to the other deck: when the store moves on to it, nothing reloads. */
  let handoff: { deck: Deck; trackId: number } | null = null;
  /** A crossfade in progress: the deck on its way out. */
  let fading: { deck: Deck; timer: ReturnType<typeof setTimeout> } | null = null;
  let silentFor = 0;
  let silentSince = 0;
  const media = "mediaSession" in navigator ? navigator.mediaSession : null;
  const state = () => usePlayer.getState();
  const keyOf = (s: State) => `${s.loadId}:${currentTrack(s)?.id ?? "-"}`;
  const cur = () => decks[active] as Deck;
  const other = () => decks[1 - active] as Deck;
  const routed = () => cur().nodes !== null;

  function makeDeck(): Deck {
    const audio = new Audio();
    audio.preload = "auto";
    // The CDN, the saved files and the stand-in all allow it: the graph may read the sound.
    audio.crossOrigin = "anonymous";
    // A new source starts at the default rate, so the chosen speed lives there too.
    // On an iPhone a faster track also sounds higher (the person asked for it so); elsewhere,
    // for now, the pitch stays (docs/android-todo.md).
    audio.preservesPitch = !isIosApp();
    audio.defaultPlaybackRate = useSpeed.getState().speed;
    audio.playbackRate = audio.defaultPlaybackRate;
    return {
      audio,
      hls: null,
      nodes: null,
      key: null,
      trackId: null,
      fromCopy: false,
      token: 0,
      ready: false,
      cut: null,
      ending: false,
      endTimer: null,
      hushed: false,
      gated: null,
    };
  }

  /** Pauses a deck, marking the pause as the engine's own. */
  const hush = (deck: Deck) => {
    if (!deck.audio.paused) deck.hushed = true;
    deck.audio.pause();
  };

  /** Where a deck is, in played seconds. */
  const playedAt = (deck: Deck) => fromFile(deck.audio.currentTime, deck.cut);
  /** How long a deck's track plays; `NaN` while the file's length is unknown. */
  const lengthOf = (deck: Deck) => playedLength(deck.cut, deck.audio.duration);

  /**
   * An own file's gain and fades, from where the deck is now: a value now,
   * and, while it plays, ramps along the fades still ahead.
   */
  const shapeDeck = (deck: Deck) => {
    const graph = existingGraph();
    if (!deck.nodes || !graph) return;
    const gain = deck.nodes.shape.gain;
    const now = graph.context.currentTime;
    gain.cancelScheduledValues(now);
    const { cut } = deck;
    if (!cut || isPlain(cut)) {
      gain.setValueAtTime(1, now);
      return;
    }
    const base = dbToGain(cut.gainDb);
    const position = playedAt(deck);
    const length = lengthOf(deck);
    gain.setValueAtTime(base * envelopeAt(position, length, cut), now);
    if (deck.audio.paused) return;
    const rate = deck.audio.playbackRate || 1;
    for (const point of envelopeAhead(position, length, cut)) {
      gain.linearRampToValueAtTime(base * point.level, now + (point.at - position) / rate);
    }
  };

  /** Stops a deck right at its trim's end; the playing one goes on to the next track. */
  const watchEnd = (deck: Deck) => {
    const end = deck.cut?.end ?? null;
    if (end === null || deck.ending || deck.audio.paused) return;
    const left = end - deck.audio.currentTime;
    if (left <= 0.03) {
      endNow(deck);
      return;
    }
    if (left < 0.6 && deck.endTimer === null) {
      const token = deck.token;
      const rate = deck.audio.playbackRate || 1;
      deck.endTimer = setTimeout(
        () => {
          deck.endTimer = null;
          if (token === deck.token) watchEnd(deck);
        },
        (Math.max(0, left - 0.02) / rate) * 1000,
      );
    }
  };

  /** The trim's end: as if the file ended there. */
  const endNow = (deck: Deck) => {
    deck.ending = true;
    hush(deck);
    // A deck on its way out of a crossfade simply stops.
    if (deck !== cur() || !deck.key) return;
    if (!cross(0)) state().next("ended");
  };

  /** Routes both decks through the graph, once; a deck routed stays routed. */
  const route = () => {
    if (useRouting.getState().mode === "direct") return;
    const graph = soundGraph();
    if (!graph) return;
    for (const deck of decks) {
      if (deck.nodes) continue;
      try {
        deck.nodes = graph.route(deck.audio);
        deck.audio.volume = 1;
        deck.audio.muted = false;
      } catch {
        // Already routed elsewhere, or refused: this deck plays directly.
      }
    }
    applySound();
  };

  /** The settings, the volume and the level of what each deck holds, into the graph. */
  const applySound = () => {
    const s = state();
    const settings = useSound.getState().settings;
    const graph = existingGraph();
    if (graph && routed()) graph.apply(settings, s.muted ? 0 : s.volume);
    for (const deck of decks) {
      if (!deck.nodes) {
        deck.audio.volume = s.volume;
        deck.audio.muted = s.muted;
      }
    }
    for (const deck of decks) levelDeck(deck);
  };

  /** Evens a deck's track out by its measured loudness (or leaves it as it is). */
  const levelDeck = (deck: Deck) => {
    const graph = existingGraph();
    if (!deck.nodes || !graph || deck.trackId === null) return;
    const settings = useSound.getState().settings;
    const sound = measuredNow(deck.trackId);
    const gainDb = settings.level && sound ? levelFor(sound.profile) : 0;
    deck.nodes.level.gain.setTargetAtTime(dbToGain(gainDb), graph.context.currentTime, 0.3);
    if (deck === cur()) {
      useRouting
        .getState()
        .setLevel(sound ? { trackId: deck.trackId, lufs: sound.profile.lufs, gainDb } : null);
    }
  };

  /** Asks for a track's loudness, and levels its deck when it comes. */
  const measureFor = (deck: Deck) => {
    const trackId = deck.trackId;
    if (trackId === null) return;
    if (measuredNow(trackId)) {
      levelDeck(deck);
      return;
    }
    void measured(trackId).then(() => {
      if (deck.trackId === trackId) levelDeck(deck);
    });
  };

  const destroyHls = (deck: Deck) => {
    deck.hls?.destroy();
    deck.hls = null;
  };

  const empty = (deck: Deck) => {
    deck.token += 1;
    deck.key = null;
    deck.trackId = null;
    deck.fromCopy = false;
    deck.ready = false;
    deck.cut = null;
    deck.ending = false;
    if (deck.endTimer !== null) clearTimeout(deck.endTimer);
    deck.endTimer = null;
    resetGate(deck);
    destroyHls(deck);
    hush(deck);
    deck.audio.removeAttribute("src");
    deck.audio.load();
    if (deck.nodes) {
      const graph = existingGraph();
      if (graph) {
        deck.nodes.fade.gain.setValueAtTime(1, graph.context.currentTime);
        deck.nodes.shape.gain.cancelScheduledValues(graph.context.currentTime);
        deck.nodes.shape.gain.setValueAtTime(1, graph.context.currentTime);
      }
    }
  };

  /** Ends a crossfade at once: the deck on its way out stops. */
  const stopFade = () => {
    if (!fading) return;
    clearTimeout(fading.timer);
    const out = fading.deck;
    fading = null;
    empty(out);
    const incoming = cur();
    const graph = existingGraph();
    if (incoming.nodes && graph) {
      incoming.nodes.fade.gain.cancelScheduledValues(graph.context.currentTime);
      incoming.nodes.fade.gain.setValueAtTime(1, graph.context.currentTime);
    }
  };

  /** Silences a deck at once (a short ramp, no click) for a seek, to stay shut `hold` s after it. */
  const closeGate = (deck: Deck, hold: number) => {
    const graph = existingGraph();
    if (!deck.nodes || !graph) return;
    const gain = deck.nodes.gate.gain;
    const now = graph.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + 0.012);
    deck.gated = hold;
  };

  /**
   * Once the seek is done and the deck plays, lets the sound back in after the
   * old place's queue has run out. Called on `seeked` and on `playing`.
   */
  const openGate = (deck: Deck) => {
    if (deck.gated === null || deck.audio.paused || deck.audio.seeking) return;
    const hold = deck.gated;
    deck.gated = null;
    const graph = existingGraph();
    if (!deck.nodes || !graph) return;
    const gain = deck.nodes.gate.gain;
    const now = graph.context.currentTime;
    const at = now + hold;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(0, now);
    gain.setValueAtTime(0, at);
    gain.linearRampToValueAtTime(1, at + 0.06);
  };

  /** Lets a deck's sound straight through, for a new source. */
  const resetGate = (deck: Deck) => {
    deck.gated = null;
    const graph = existingGraph();
    if (!deck.nodes || !graph) return;
    deck.nodes.gate.gain.cancelScheduledValues(graph.context.currentTime);
    deck.nodes.gate.gain.setValueAtTime(1, graph.context.currentTime);
  };

  /** Seeks to a played second (the trim's start is 0), once the element can. */
  const seekWhenReady = (deck: Deck, position: number) => {
    const { audio } = deck;
    const seconds = toFile(position, deck.cut);
    deck.ending = false;
    if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
      audio.currentTime = seconds;
      return;
    }
    const token = deck.token;
    audio.addEventListener(
      "loadedmetadata",
      () => {
        // A newer track may have taken the deck meanwhile; this seek was for the old one.
        if (token === deck.token) audio.currentTime = seconds;
      },
      { once: true },
    );
  };

  const fail = (error: unknown) => {
    const s = state();
    const track = currentTrack(s);
    const { kind } = ApiError.from(error);
    cur().key = null;
    s.report({ buffering: false });
    // No network and no sign-in are the whole window's news: the status button and the light say them.
    requestFailed(error);
    if (kind === "network") {
      s.setPlaying(false);
      if (track) {
        const words = tr().player.problems.stream;
        useProblems.getState().add({
          id: "stream",
          kind: "action",
          title: words.title,
          text: words.text(track.title),
          short: words.title,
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
    const t = tr().player;
    if (failures >= MAX_FAILURES_IN_A_ROW) {
      failures = 0;
      s.setPlaying(false);
      s.say(t.says.stopped);
      // Five in a row is a pattern: maybe SoundCloud changed how it hands out sound.
      useProblems.getState().add({
        id: "streams",
        kind: "action",
        ...actionWords(t.problems.streams.title, t.problems.streams.text, error),
        error: ApiError.from(error),
        cause: error,
      });
      return;
    }
    s.say(track ? t.says.skipped(track.title) : null);
    s.next("unavailable");
  };

  /**
   * Makes the graph (once) and wakes it. Called while a press is still being
   * handled, since a window lets sound start from a press; and before a
   * deck loads, so HLS is loaded the way the graph can hear it.
   */
  const wake = () => {
    route();
    const graph = existingGraph();
    if (!graph) return;
    keepAwake(graph.context);
    if (graph.context.state !== "running") void graph.context.resume().catch(() => {});
  };

  /** Contexts already watched for the system putting them to sleep. */
  const watched = new WeakSet<AudioContext>();
  /**
   * The system may put the graph to sleep: an iPhone does as the app steps into the
   * background. While the player plays it is woken at once (and again shortly after,
   * should the first try come too early), not by the watchdog a second later, so the
   * music does not stop for a moment.
   */
  const keepAwake = (context: AudioContext) => {
    if (watched.has(context)) return;
    watched.add(context);
    const rouse = () => {
      if (context.state === "running" || context.state === "closed" || !state().playing) return;
      void context.resume().catch(() => {});
    };
    context.addEventListener("statechange", () => {
      rouse();
      setTimeout(rouse, 150);
      setTimeout(rouse, 500);
    });
  };

  /**
   * A seek on a deck that may have sound queued in the graph (`STALE_SECONDS`):
   * in WebKit the file is loaded again at the new second, elsewhere the gate
   * hides the old place. A deck with nothing loaded yet just seeks.
   */
  const seekQueued = (deck: Deck, position: number) => {
    const { audio } = deck;
    const url = audio.getAttribute("src");
    if (!deck.nodes || audio.readyState < HTMLMediaElement.HAVE_METADATA) {
      seekWhenReady(deck, position);
      return;
    }
    if (wholeFiles && !deck.hls && url) {
      const playing = !audio.paused;
      // A short fade in on the new place, no click; nothing old is left to hide.
      closeGate(deck, 0);
      hush(deck);
      audio.src = url;
      seekWhenReady(deck, position);
      if (playing) void playNow(deck);
      return;
    }
    closeGate(deck, STALE_SECONDS);
    seekWhenReady(deck, position);
  };

  const playNow = async (deck: Deck = cur()) => {
    wake();
    if (deck.ending) seekWhenReady(deck, 0);
    try {
      await deck.audio.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        state().setPlaying(false);
        state().say(tr().player.says.blocked);
        return;
      }
      if (deck === cur()) fail(new ApiError("not-available", String(error)));
    }
  };

  /** What a track plays from: its saved copy (no network), or its stream, resolved now. */
  const sourceOf = async (
    track: Track,
    copy: boolean,
  ): Promise<{ source: Stream; local: boolean }> => {
    if (isLocal(track)) {
      // The person's own file: from where it is, through the app's protocol.
      const url = localTrackUrl(track.id);
      if (!url) throw new ApiError("not-available", "own files play only in the app");
      // Not a «copy»: there is no stream to fall back on, so a failure is a failure.
      return {
        source: { url, protocol: "progressive", mimeType: "audio/mpeg", preview: false },
        local: false,
      };
    }
    const saved = copy ? savedCopy(track.id) : null;
    const local = saved ? savedTrackUrl(track.id) : null;
    if (saved && local) {
      return {
        source: {
          url: local,
          protocol: "progressive",
          mimeType: saved.format === "mp3" ? "audio/mpeg" : "audio/mp4",
          preview: false,
        },
        local: true,
      };
    }
    let source: Stream;
    try {
      source = await (wholeFiles ? streamFile(track.id) : resolveStream(track.id));
    } catch (error) {
      // Refused for this region: only now, and only with the person's own
      // proxy set up, the same track is asked for through it.
      if (!proxyReady() || !refusedHere(error)) throw error;
      source = await streamFile(track.id, true);
    }
    requestSucceeded();
    return { source, local: false };
  };

  const attach = async (deck: Deck, source: Stream) => {
    resetGate(deck);
    destroyHls(deck);
    const native = deck.audio.canPlayType("application/vnd.apple.mpegurl") !== "";
    // Through the graph, HLS goes through hls.js: WebKit's own HLS does not reach Web Audio.
    if (source.protocol === "hls" && (deck.nodes || !native)) {
      const { default: HlsPlayer } = await import("hls.js");
      if (!HlsPlayer.isSupported()) {
        if (native) {
          deck.audio.src = source.url;
          return;
        }
        throw new ApiError("not-available", "this webview cannot play HLS");
      }
      // No worker: the app's content security policy allows no blob: scripts.
      const instance = new HlsPlayer({ enableWorker: false });
      const token = deck.token;
      instance.on(HlsPlayer.Events.ERROR, (_event, data) => {
        if (!data.fatal || token !== deck.token) return;
        if (deck === cur()) fail(new ApiError("not-available", data.details));
        else empty(deck);
      });
      instance.loadSource(source.url);
      instance.attachMedia(deck.audio);
      deck.hls = instance;
    } else {
      deck.audio.src = source.url;
    }
  };

  /**
   * Loads a track on the playing deck: its saved copy when there is one (no
   * network needed), or its stream. `copy: false` skips the copy (it would not read).
   */
  const load = async (track: Track, key: string, startAt: number, copy = true) => {
    stopFade();
    handoff = null;
    empty(other());
    wake();
    const deck = cur();
    empty(deck);
    const token = deck.token;
    deck.key = key;
    deck.trackId = track.id;
    measureFor(deck);
    state().report({ buffering: true, position: startAt });
    try {
      deck.cut = isLocal(track) ? await cutFor(track.id) : null;
      if (token !== deck.token) return;
      const { source, local } = await sourceOf(track, copy);
      if (token !== deck.token) return;
      deck.fromCopy = local;
      await attach(deck, source);
      if (token !== deck.token) return;
      if (startAt > 0 || (deck.cut?.start ?? 0) > 0) seekWhenReady(deck, startAt);
      if (source.preview) state().say(tr().player.says.preview(track.title));
      if (state().playing) await playNow(deck);
    } catch (error) {
      if (token === deck.token && deck === cur()) fail(error);
    }
  };

  /** The entry after the playing one, if the queue simply goes on to it. */
  const upcoming = (): Track | null => {
    const s = state();
    if (s.repeat === "one") return null;
    return s.queue[s.index + 1]?.track ?? null;
  };

  /** Makes the next track ready on the other deck, so it can start at once. */
  const preload = async (track: Track) => {
    const deck = other();
    if (deck.trackId === track.id || fading) return;
    wake();
    empty(deck);
    const token = deck.token;
    deck.trackId = track.id;
    measureFor(deck);
    try {
      deck.cut = isLocal(track) ? await cutFor(track.id) : null;
      if (token !== deck.token) return;
      const { source, local } = await sourceOf(track, true);
      if (token !== deck.token) return;
      deck.fromCopy = local;
      await attach(deck, source);
      if (token !== deck.token) return;
      // Ready at the trim's start, so the crossing starts there.
      if ((deck.cut?.start ?? 0) > 0) seekWhenReady(deck, 0);
      deck.audio.addEventListener(
        "canplay",
        () => {
          if (token === deck.token) deck.ready = true;
        },
        { once: true },
      );
    } catch {
      // It will be loaded the usual way when its turn comes.
      if (token === deck.token) empty(deck);
    }
  };

  /**
   * Hands the queue to the other deck, ready with the next track: at the
   * end of this one, or `seconds` before it, crossing the two.
   */
  const cross = (seconds: number) => {
    const out = cur();
    const incoming = other();
    const next = upcoming();
    if (!next || !incoming.ready || incoming.trackId !== next.id) return false;
    const graph = existingGraph();
    const fadeable = seconds > 0 && graph && out.nodes && incoming.nodes;
    handoff = { deck: incoming, trackId: next.id };
    incoming.audio.currentTime = toFile(0, incoming.cut);
    incoming.ending = false;
    if (fadeable && graph && out.nodes && incoming.nodes) {
      const now = graph.context.currentTime;
      const steps = 128;
      const rise = new Float32Array(steps);
      const fall = new Float32Array(steps);
      for (let i = 0; i < steps; i++) {
        // Equal power: the two together keep the same loudness all the way across.
        const share = i / (steps - 1);
        rise[i] = Math.sin((share * Math.PI) / 2);
        fall[i] = Math.cos((share * Math.PI) / 2);
      }
      incoming.nodes.fade.gain.cancelScheduledValues(now);
      out.nodes.fade.gain.cancelScheduledValues(now);
      incoming.nodes.fade.gain.setValueCurveAtTime(rise, now, seconds);
      out.nodes.fade.gain.setValueCurveAtTime(fall, now, seconds);
      fading = {
        deck: out,
        timer: setTimeout(
          () => {
            if (fading?.deck === out) {
              fading = null;
              empty(out);
            }
          },
          seconds * 1000 + 150,
        ),
      };
    }
    void playNow(incoming);
    active = 1 - active;
    if (!fadeable) empty(out);
    // The store moves on; the new key finds its track already playing.
    state().next("ended");
    return true;
  };

  const describe = (track: Track | null) => {
    if (!media) return;
    if (!track || typeof MediaMetadata === "undefined") {
      media.metadata = null;
      return;
    }
    const name = shownName(track);
    media.metadata = new MediaMetadata({
      title: name.title,
      artist: name.artist,
      album: "Cloudify",
      artwork: track.artworkUrl
        ? [{ src: artworkUrl(track.artworkUrl, 500), sizes: "500x500" }]
        : [],
    });
  };

  const sync = (s: State, prev: State) => {
    const track = currentTrack(s);
    const key = keyOf(s);
    // Sound was just asked for: wake the graph now, while the press is still being handled.
    if (s.playing && (!prev.playing || key !== keyOf(prev))) wake();
    if (s.volume !== prev.volume || s.muted !== prev.muted) applySound();
    if (!track) {
      if (cur().key) {
        stopFade();
        empty(cur());
        empty(other());
      }
      describe(null);
    } else if (key !== keyOf(prev)) {
      describe(track);
      if (handoff && handoff.trackId === track.id && handoff.deck === cur()) {
        // Already playing on the deck it was handed to.
        cur().key = key;
        handoff = null;
        failures = 0;
        levelDeck(cur());
        const duration = lengthOf(cur());
        s.report({
          buffering: false,
          position: playedAt(cur()),
          ...(Number.isFinite(duration) && duration > 0 ? { duration } : {}),
        });
      } else if (s.playing) {
        // A new track, or the same one again: load it now if sound is wanted, else on play.
        void load(track, key, s.startAt);
      } else {
        stopFade();
        handoff = null;
        empty(cur());
        empty(other());
      }
    } else if (s.playing !== prev.playing) {
      if (!s.playing) {
        stopFade();
        hush(cur());
      } else if (cur().key === key) void playNow();
      else void load(track, key, s.position);
    }
    // The same entry with new words (an own file edited): the system's player shows them too.
    if (track && key === keyOf(prev) && track !== currentTrack(prev)) describe(track);
    if (track && s.seekId !== prev.seekId && cur().key === key) {
      stopFade();
      seekQueued(cur(), s.position);
    }
    if (media) media.playbackState = track ? (s.playing ? "playing" : "paused") : "none";
  };

  /** Only the playing deck speaks for the player. */
  const report = (deck: Deck, patch: Parameters<State["report"]>[0]) => {
    if (deck === cur() && deck.key && deck.key === keyOf(state())) state().report(patch);
  };

  /** Near the end: get the next track ready, and cross into it when it is time. */
  const nearTheEnd = (deck: Deck) => {
    if (deck !== cur() || !deck.key || !state().playing) return;
    const duration = lengthOf(deck);
    if (!Number.isFinite(duration) || duration <= 0) return;
    const left = duration - playedAt(deck);
    const crossfade = Math.min(useSound.getState().settings.crossfade, duration / 3);
    const next = upcoming();
    if (!next) return;
    if (left <= PRELOAD_LEAD + crossfade && other().trackId !== next.id) void preload(next);
    if (crossfade > 0 && left <= crossfade && !handoff && !fading) cross(crossfade);
  };

  /** Exact silence through the graph mid-track means the graph gives nothing: play directly. */
  const watchSilence = () => {
    const graph = existingGraph();
    const deck = cur();
    const s = state();
    if (!graph || !deck.nodes || !s.playing || !isTauri()) return;
    const { currentTime, duration } = deck.audio;
    if (
      deck.audio.paused ||
      currentTime < 5 ||
      duration - currentTime < 5 ||
      s.muted ||
      s.volume === 0
    ) {
      silentFor = 0;
      return;
    }
    // A sleeping context (after the computer slept, or the output changed) is quiet only
    // until woken: wake it instead of giving up on the graph.
    if (graph.context.state !== "running") {
      silentFor = 0;
      void graph.context.resume().catch(() => {});
      return;
    }
    const samples = new Float32Array(graph.analyser.fftSize);
    graph.analyser.getFloatTimeDomainData(samples);
    const silent = samples.every((sample) => sample === 0);
    if (!silent) {
      silentFor = 0;
      return;
    }
    if (silentFor === 0) silentSince = currentTime;
    silentFor += 1;
    if (silentFor >= SILENT_SECONDS && currentTime - silentSince >= SILENT_SECONDS - 2) goDirect();
  };

  /** Plays around the graph from now on: fresh decks, the same track from the same second. */
  const goDirect = () => {
    useRouting.getState().setDirect("silence");
    state().say(tr().player.says.direct);
    rebuild();
  };

  /** Fresh decks, the same track from the same second: how a change of the routing takes hold. */
  const rebuild = () => {
    const s = state();
    const track = currentTrack(s);
    const at = cur().audio.currentTime ? playedAt(cur()) : s.position;
    stopFade();
    handoff = null;
    for (const deck of decks) {
      empty(deck);
      unlisten(deck);
    }
    decks[0] = makeDeck();
    decks[1] = makeDeck();
    active = 0;
    for (const deck of decks) listen(deck);
    applySound();
    silentFor = 0;
    if (track) void load(track, keyOf(s), at);
  };

  const handlers = new Map<Deck, [keyof HTMLMediaElementEventMap, () => void][]>();
  const listen = (deck: Deck) => {
    const { audio } = deck;
    const list: [keyof HTMLMediaElementEventMap, () => void][] = [
      [
        "timeupdate",
        () => {
          // Reloaded for a seek (`seekQueued`): its 0 before the new second is not a place.
          if (audio.readyState < HTMLMediaElement.HAVE_METADATA) return;
          report(deck, { position: playedAt(deck) });
          watchEnd(deck);
          nearTheEnd(deck);
        },
      ],
      [
        "durationchange",
        () => {
          const duration = lengthOf(deck);
          if (Number.isFinite(duration) && duration > 0) report(deck, { duration });
          shapeDeck(deck);
        },
      ],
      [
        "seeked",
        () => {
          shapeDeck(deck);
          openGate(deck);
        },
      ],
      [
        "pause",
        () => {
          shapeDeck(deck);
          if (deck.hushed) {
            deck.hushed = false;
            return;
          }
          // Paused by the system (a call, another player took the sound): the store hears it.
          if (deck === cur() && deck.key && !deck.ending && !audio.ended && state().playing)
            state().setPlaying(false);
        },
      ],
      [
        "playing",
        () => {
          openGate(deck);
          if (deck === cur()) claimRemote();
        },
      ],
      [
        "play",
        () => {
          // Played on by the system (the call is over): the store hears it too.
          if (deck === cur() && deck.key && !state().playing) state().setPlaying(true);
        },
      ],
      ["ratechange", () => shapeDeck(deck)],
      ["waiting", () => report(deck, { buffering: true })],
      [
        "playing",
        () => {
          shapeDeck(deck);
          if (deck !== cur()) return;
          failures = 0;
          report(deck, { buffering: false });
        },
      ],
      [
        "ended",
        () => {
          if (deck !== cur() || !deck.key) return;
          // Straight into the next track when it is ready on the other deck; else the usual way.
          if (!cross(0)) state().next("ended");
        },
      ],
      [
        "error",
        () => {
          // Emptying the element is not a failure; only a real source failing is.
          if (!deck.key || (!audio.currentSrc && !deck.hls)) {
            if (deck !== cur() && deck.trackId !== null) empty(deck);
            return;
          }
          if (deck !== cur()) {
            empty(deck);
            return;
          }
          const s = state();
          const track = currentTrack(s);
          if (deck.fromCopy && track && deck.key === keyOf(s)) {
            // The saved copy would not read (deleted behind the app's back): stream it instead.
            void load(track, deck.key, audio.currentTime ? playedAt(deck) : s.position, false);
            return;
          }
          fail(new ApiError("not-available", audio.error?.message || "the audio failed to load"));
        },
      ],
    ];
    for (const [event, handler] of list) audio.addEventListener(event, handler);
    handlers.set(deck, list);
  };
  const unlisten = (deck: Deck) => {
    for (const [event, handler] of handlers.get(deck) ?? [])
      deck.audio.removeEventListener(event, handler);
    handlers.delete(deck);
  };
  for (const deck of decks) listen(deck);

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
  /**
   * Hands the system our buttons: next and previous, no ±seconds. WebKit keeps them
   * only while it has sound to speak for (an iPhone's lock screen loses them before
   * the first track and between tracks, and shows its own ±10 s instead), so they are
   * handed again each time a track starts playing.
   */
  const claimRemote = () => {
    if (!media) return;
    for (const [action, handler] of actions) {
      try {
        media.setActionHandler(action, handler);
      } catch {
        // This webview does not know the action; the in-app buttons still work.
      }
    }
    for (const action of ["seekforward", "seekbackward"] as const) {
      try {
        media.setActionHandler(action, null);
      } catch {
        // Never known here.
      }
    }
  };
  claimRemote();

  const initial = state();
  applySound();
  describe(currentTrack(initial));
  const unsubscribe = usePlayer.subscribe(sync);
  // Every change of the sound settings goes into the graph at once.
  const unsubscribeSound = useSound.subscribe(applySound);
  const unsubscribeSpeed = useSpeed.subscribe(({ speed }) => {
    for (const deck of decks) {
      deck.audio.defaultPlaybackRate = speed;
      deck.audio.playbackRate = speed;
    }
  });
  const watchdog = setInterval(watchSilence, 1000);
  // Into the background (or the screen locked): the buttons are handed again and the
  // graph woken, should the system have taken either away on the way.
  const onHidden = () => {
    if (!document.hidden) return;
    claimRemote();
    const graph = existingGraph();
    if (graph && state().playing && graph.context.state !== "running")
      void graph.context.resume().catch(() => {});
  };
  document.addEventListener("visibilitychange", onHidden);
  // Asked to try the equaliser again: fresh decks, routed on the next play.
  const unsubscribeRouting = useRouting.subscribe((now, before) => {
    if (now.mode === "graph" && before.mode === "direct") {
      rebuild();
      if (state().playing) wake();
    }
  });
  void loadCuts();
  // An own file's sound edited while it is loaded: the decks follow at once.
  const unsubscribeCuts = useCuts.subscribe(({ byTrack }) => {
    for (const deck of decks) {
      if (deck.trackId === null) continue;
      const cut = byTrack.get(deck.trackId) ?? null;
      if (cut === deck.cut || (cut && deck.cut && sameCut(cut, deck.cut))) continue;
      deck.cut = cut;
      const length = lengthOf(deck);
      if (deck === cur() && deck.key) {
        if (Number.isFinite(length) && length > 0) report(deck, { duration: length });
        const at = playedAt(deck);
        report(deck, { position: Number.isFinite(length) ? Math.min(at, length) : at });
      }
      const { from, to } = span(cut, deck.audio.duration);
      if (deck.audio.currentTime < from) seekWhenReady(deck, 0);
      else if (deck.audio.currentTime >= to) {
        if (deck.audio.paused) seekWhenReady(deck, 0);
        else endNow(deck);
      }
      shapeDeck(deck);
    }
  });

  return () => {
    unsubscribe();
    unsubscribeSound();
    unsubscribeSpeed();
    unsubscribeCuts();
    unsubscribeRouting();
    clearInterval(watchdog);
    document.removeEventListener("visibilitychange", onHidden);
    stopFade();
    for (const deck of decks) {
      unlisten(deck);
      empty(deck);
    }
    for (const [action] of actions) {
      try {
        media?.setActionHandler(action, null);
      } catch {
        // Never set.
      }
    }
    describe(null);
  };
}
