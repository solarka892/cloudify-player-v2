import type Hls from "hls.js";
import { useEffect } from "react";
import { create } from "zustand";
import { savedTrackUrl } from "@/api/downloads";
import { ApiError } from "@/api/invoke";
import { stream } from "@/api/player";
import type { Stream, Track } from "@/api/types";
import { savedCopy } from "@/features/downloads/store";
import { usePlayer } from "@/features/player/store";
import { requestFailed, requestSucceeded } from "@/features/problems/watch";

// A short piece of a track for «Чистка лайков»: it plays on its own small
// `<audio>`, beside the player rather than through it. The player's queue,
// place and «Продолжить с места» stay exactly as they were, and the piece is
// never written to the diary — a piece cut short is not a skip, so hearing it
// cannot make a like look even more left. The player pauses while pieces play
// and goes on by itself when the cleanup is left, if it was playing before.
// Pressing play in the player stops the piece and lets the player have it.

export type PieceStatus = "idle" | "loading" | "playing" | "paused" | "ended" | "failed";

interface PieceState {
  status: PieceStatus;
  /** The track the piece is of. */
  trackId: number | null;
  /** How far through the piece, 0…1. */
  progress: number;
  /**
   * Pieces start by themselves when a card comes up. Off once the player was
   * pressed to play here, or a piece was paused: from then on, a press starts each.
   */
  auto: boolean;
}

export const usePiece = create<PieceState>()(() => ({
  status: "idle",
  trackId: null,
  progress: 0,
  auto: true,
}));

/** Fading in at the start, and out before the end, so a piece never clicks. */
const FADE_IN_MS = 500;
const FADE_OUT_S = 1.2;

let audio: HTMLAudioElement | null = null;
let hls: Hls | null = null;
/** Each piece gets a number; anything for an older one is dropped. */
let token = 0;
/** Where the piece runs, in the track's seconds. */
let span = { from: 0, to: 0 };
let level = 0;
let fader: ReturnType<typeof setInterval> | null = null;
/** The player was playing when the first piece started: it goes on after. */
let resumeAfter = false;
/** The player is being given back right now: that play is not a press. */
let giving = false;

const set = (patch: Partial<PieceState>) => usePiece.setState(patch);

/** The player's own loudness, so a piece is as loud as the music was. */
function playerVolume(): number {
  const { volume, muted } = usePlayer.getState();
  return muted ? 0 : volume;
}

function applyVolume() {
  if (audio) audio.volume = Math.max(0, Math.min(1, playerVolume() * level));
}

function fadeTo(target: number, ms: number, then?: () => void) {
  if (fader) clearInterval(fader);
  fader = null;
  const from = level;
  const started = performance.now();
  if (ms <= 0) {
    level = target;
    applyVolume();
    then?.();
    return;
  }
  fader = setInterval(() => {
    const share = Math.min(1, (performance.now() - started) / ms);
    level = from + (target - from) * share;
    applyVolume();
    if (share >= 1) {
      if (fader) clearInterval(fader);
      fader = null;
      then?.();
    }
  }, 30);
}

function element(): HTMLAudioElement {
  if (audio) return audio;
  const made = new Audio();
  made.preload = "auto";
  made.addEventListener("timeupdate", onTime);
  made.addEventListener("ended", () => finish(token));
  made.addEventListener("error", () => {
    // Emptied on purpose between pieces: not a failure.
    if (!made.getAttribute("src") && !hls) return;
    const { status } = usePiece.getState();
    if (status === "loading" || status === "playing") set({ status: "failed" });
  });
  audio = made;
  return made;
}

function onTime() {
  if (!audio) return;
  const { status } = usePiece.getState();
  if (status !== "playing") return;
  const length = span.to - span.from;
  const at = audio.currentTime - span.from;
  set({ progress: length > 0 ? Math.max(0, Math.min(1, at / length)) : 0 });
  if (audio.currentTime >= span.to - FADE_OUT_S && fader === null && level > 0.99) {
    const mine = token;
    fadeTo(0, FADE_OUT_S * 1000, () => finish(mine));
  }
}

function finish(mine: number) {
  if (mine !== token || !audio) return;
  audio.pause();
  set({ status: "ended", progress: 1 });
}

function detach() {
  if (fader) clearInterval(fader);
  fader = null;
  hls?.destroy();
  hls = null;
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
}

/** What the piece plays from: the saved copy when there is one (no network), else the stream. */
async function sourceOf(track: Track): Promise<Stream> {
  const saved = savedCopy(track.id);
  const local = saved ? savedTrackUrl(track.id) : null;
  if (saved && local) {
    const mimeType = saved.format === "mp3" ? "audio/mpeg" : "audio/mp4";
    return { url: local, protocol: "progressive", mimeType, preview: false };
  }
  const source = await stream(track.id);
  requestSucceeded();
  return source;
}

async function attach(player: HTMLAudioElement, source: Stream, from: number) {
  const native = player.canPlayType("application/vnd.apple.mpegurl") !== "";
  if (source.protocol === "hls" && !native) {
    const { default: HlsPlayer } = await import("hls.js");
    if (!HlsPlayer.isSupported()) throw new ApiError("not-available", "no HLS here");
    // No worker: the app's content security policy allows no blob: scripts.
    const made = new HlsPlayer({ enableWorker: false, startPosition: from });
    const mine = token;
    made.on(HlsPlayer.Events.ERROR, (_event, data) => {
      if (data.fatal && mine === token) set({ status: "failed" });
    });
    made.loadSource(source.url);
    made.attachMedia(player);
    hls = made;
    return;
  }
  player.src = source.url;
  if (from > 0) {
    const seek = () => {
      player.currentTime = from;
    };
    if (player.readyState >= 1) seek();
    else player.addEventListener("loadedmetadata", seek, { once: true });
  }
}

/** Takes the player's sound away for the pieces, once; it comes back when the cleanup is left. */
function quietThePlayer() {
  const player = usePlayer.getState();
  if (!player.playing) return;
  resumeAfter = true;
  player.setPlaying(false);
}

async function start(player: HTMLAudioElement, mine: number) {
  try {
    await player.play();
    if (mine !== token) return;
    set({ status: "playing" });
    fadeTo(1, FADE_IN_MS);
  } catch (error) {
    if (mine !== token) return;
    // The window lets sound start only after a press: the piece waits for one.
    if (error instanceof DOMException && error.name === "NotAllowedError") {
      set({ status: "paused", auto: false });
    } else if (!(error instanceof DOMException && error.name === "AbortError")) {
      set({ status: "failed" });
    }
  }
}

/** Plays `seconds` of `track` from `from`, in place of any piece playing now. */
export async function playPiece(track: Track, from: number, seconds: number) {
  token++;
  const mine = token;
  detach();
  level = 0;
  span = { from, to: from + seconds };
  set({ status: "loading", trackId: track.id, progress: 0 });
  if (track.access.policy === "block" || !track.access.playable) {
    set({ status: "failed" });
    return;
  }
  quietThePlayer();
  const player = element();
  applyVolume();
  try {
    const source = await sourceOf(track);
    if (mine !== token) return;
    await attach(player, source, from);
    if (mine !== token) return;
    await start(player, mine);
  } catch (error) {
    if (mine !== token) return;
    requestFailed(error);
    set({ status: "failed" });
  }
}

/** Nothing loaded, waiting for a press: the next press starts the piece from its start. */
function rest(trackId: number | null, patch: Partial<PieceState> = {}) {
  token++;
  detach();
  span = { from: -1, to: -1 };
  set({ status: "paused", trackId, progress: 0, ...patch });
}

/** A piece shown but not playing (the card just came up with pieces off): ready to start. */
export function holdPiece(track: Track) {
  rest(track.id);
}

/** The round on the cover: pause, go on, or hear the piece again from its start. */
export function togglePiece(track: Track, from: number, seconds: number) {
  const { status, trackId } = usePiece.getState();
  if (trackId !== track.id || status === "failed" || status === "idle" || span.from < 0) {
    void playPiece(track, from, seconds);
    return;
  }
  if (!audio) return;
  if (status === "playing" || status === "loading") {
    token++;
    fadeTo(0, 150, () => audio?.pause());
    // Paused by hand: the next cards wait for a press too.
    set({ status: "paused", auto: false });
    return;
  }
  const mine = ++token;
  quietThePlayer();
  if (status === "ended") {
    audio.currentTime = span.from;
    set({ progress: 0 });
  }
  set({ status: "loading", auto: true });
  void start(audio, mine);
}

/** No piece any more: the card went, or the cleanup was left. */
export function stopPiece() {
  token++;
  detach();
  set({ status: "idle", trackId: null, progress: 0 });
}

/** The pieces are over (the round ended, or the cleanup was left): the player goes on if it played before. */
export function givePlayerBack() {
  stopPiece();
  const player = usePlayer.getState();
  if (resumeAfter && !player.playing) {
    giving = true;
    player.setPlaying(true);
    giving = false;
  }
  resumeAfter = false;
}

/**
 * Mounted by «Чистка лайков» while it shows cards: follows the player's
 * volume, gives way when the player is pressed to play, and on leaving
 * stops the piece and lets the player go on if it was playing before.
 */
export function usePieceSession() {
  useEffect(() => {
    resumeAfter = false;
    set({ auto: true });
    const stop = usePlayer.subscribe((now, before) => {
      if (now.volume !== before.volume || now.muted !== before.muted) applyVolume();
      if (now.playing && !before.playing && !giving) {
        // The person wants the music: it is theirs, and it is not taken away again.
        resumeAfter = false;
        const { status, trackId } = usePiece.getState();
        if (status !== "idle") rest(trackId, { auto: false });
        else set({ auto: false });
      }
    });
    return () => {
      stop();
      givePlayerBack();
    };
  }, []);
}
