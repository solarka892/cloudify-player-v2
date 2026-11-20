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
