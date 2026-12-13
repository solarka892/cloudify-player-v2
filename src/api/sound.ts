import { listen } from "@tauri-apps/api/event";
import { isTauri } from "@/api/app";
import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/sound.rs.

/** How a track sounds, measured from its audio. Mirrors `sound::SoundProfile`. */
export interface SoundProfile {
  /** Integrated loudness, LUFS. */
  lufs: number;
  /** The loudest sample, dBFS. */
  peakDb: number;
  /** Beats per minute, when the beat is clear enough to name. */
  bpm: number | null;
  /** 0…1. */
  bpmConfidence: number;
  /** 0…1: loud, pulsing and bright is high. */
  energy: number;
  /** 0…1: from dark to bright. */
  brightness: number;
  /** Seconds it was measured on. */
  seconds: number;
}

export interface KnownSound {
  trackId: number;
  profile: SoundProfile;
  /** Measured on the whole track (its saved file), not on a part. */
  whole: boolean;
}

/** The track's sound: known already, or measured now. `null` when it holds no sound. */
export function soundProfile(trackId: number): Promise<KnownSound | null> {
  return call<KnownSound | null>("sound_profile", { trackId });
}

/** What is known of these tracks' sound, without measuring anything. */
export function soundProfilesKnown(trackIds: number[]): Promise<KnownSound[]> {
  return call<KnownSound[]>("sound_profiles_known", { trackIds });
}

/** Forgets every measurement; resolves to how many there were. */
export function forgetSounds(): Promise<number> {
  return call<number>("sound_forget");
}

/** Where the model's download stands. Mirrors `ears::EarDownload`. */
export type EarDownload =
  | { state: "idle" }
  | { state: "downloading"; received: number; total: number }
  /** `reason`: in the app's (English) words, for «Подробнее». */
  | { state: "failed"; reason: string };

/** Whether the app can hear tracks (a desktop build, with its model file). Mirrors `ears::EarStatus`. */
export interface EarStatus {
  /** This build has hearing in it (not phones, not Intel Macs). */
  built: boolean;
  /** Built, and the model file was found and loaded: prints are being made. */
  ready: boolean;
  /** The model's name, when one is loaded. */
  model: string | null;
  /** Tracks heard so far: how many prints are kept. */
  prints: number;
  /** Tracks measured but not heard yet. */
  waiting: number;
  /** Why hearing is not ready, in the app's words, if it is not. */
  problem: string | null;
  /** The model file is there (it may still turn out damaged: see `problem`). */
  present: boolean;
  download: EarDownload;
  /** The model the download brings: its size in bytes, its licence, the host it comes from. */
  bytes: number;
  licence: string;
  source: string;
}

/** A track in a set to compare with, and how much it counts. */
export interface Weighed {
  trackId: number;
  weight: number;
}

/** How one candidate with a print sounds next to the kept and the left sets. */
export interface AlikeTrack {
  trackId: number;
  /** Likeness to the kept set, roughly −1…1; `null` when no kept track has a print. */
  kept: number | null;
  /** Likeness to the left set; `null` when no left track has a print. */
  left: number | null;
  /** The kept track it sounds most like, and how alike they are. */
  like: number | null;
  likeness: number | null;
}

/** The answer of `sound_alike`. */
export interface SoundAlike {
  /** How many tracks of the kept set and of the left set have a print. */
  kept: number;
  left: number;
  /** One entry per candidate that has a print. */
  tracks: AlikeTrack[];
}

/** Tracks that are one recording uploaded more than once share a `twin` group. */
export interface SoundTwin {
  trackId: number;
  twin: number;
}

/** Whether hearing is built in and ready. Cheap: asked once. */
export function earStatus(): Promise<EarStatus> {
  return call<EarStatus>("ear_status");
}

/** Starts downloading the model (nothing new while one runs); resolves at once with the status. */
export function earDownload(): Promise<EarStatus> {
  return call<EarStatus>("ear_download");
}

/** Stops the model's download, if one runs. */
export function earDownloadCancel(): Promise<void> {
  return call<void>("ear_download_cancel");
}

/** Deletes the model file and stops hearing at once (the prints stay); resolves with the status. */
export function earRemove(): Promise<EarStatus> {
  return call<EarStatus>("ear_remove");
}

/** `ear-download`: where the download stands, at most ten times a second and at its end. */
const DOWNLOAD_EVENT = "ear-download";

/** Hears the model's download; returns the way to stop hearing. */
export function onEarDownload(then: (download: EarDownload) => void): () => void {
  if (isTauri()) {
    const stop = listen<EarDownload>(DOWNLOAD_EVENT, ({ payload }) => then(payload));
    return () => void stop.then((unlisten) => unlisten());
  }
  if (!import.meta.env.DEV) return () => {};
  // A browser tab: the development stand-in pretends to download.
  let stop: (() => void) | null = null;
  let gone = false;
  void import("@/dev/sound").then(({ onDevEarDownload }) => {
    if (!gone) stop = onDevEarDownload(then);
  });
  return () => {
    gone = true;
    stop?.();
  };
}

/**
 * How alike each candidate sounds to the kept tracks and to the left ones, by
 * their prints. Candidates without a print are left out of the answer.
 */
export function soundAlike(
  candidates: number[],
  kept: Weighed[],
  left: Weighed[],
): Promise<SoundAlike> {
  return call<SoundAlike>("sound_alike", { candidates, kept, left });
}

/** Which of these tracks are the same recording; only tracks in a group come back. */
export function soundTwins(trackIds: number[]): Promise<SoundTwin[]> {
  return call<SoundTwin[]>("sound_twins", { trackIds });
}
