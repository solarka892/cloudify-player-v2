import { describe, expect, it } from "vitest";
import type { SoundProfile } from "@/api/sound";
import {
  SOUND_PLAYS,
  soundLean,
  soundsCalm,
  soundsUpbeat,
  soundTaste,
} from "@/features/selection/sound";
import type { Evidence, Taste } from "@/features/selection/taste";

const profile = (energy: number, brightness: number, bpm: number | null): SoundProfile => ({
  lufs: -10,
  peakDb: -1,
  bpm,
  bpmConfidence: bpm === null ? 0 : 0.8,
  energy,
  brightness,
  seconds: 30,
});

const evidence = (patch: Partial<Evidence>): Evidence => ({
  plays: 1,
  finished: 0,
  again: 0,
  rejected: 0,
  early: 0,
  mid: 0,
  late: 0,
  liked: 0,
  more: 0,
  good: 0,
  bad: 0,
  lastAt: 0,
  lastFinishedAt: null,
  ...patch,
});

describe("what the selection hears", () => {
  it("tells lively from calm by the sound", () => {
    expect(soundsUpbeat(profile(0.8, 0.6, 128))).toBe(true);
    expect(soundsUpbeat(profile(0.55, 0.5, 124))).toBe(true);
    expect(soundsCalm(profile(0.3, 0.3, 82))).toBe(true);
    expect(soundsCalm(profile(0.3, 0.3, null))).toBe(true);
    const between = profile(0.5, 0.5, 100);
    expect(soundsUpbeat(between)).toBe(false);
    expect(soundsCalm(between)).toBe(false);
  });

  it("learns nothing until enough heard-out tracks have a sound", () => {
    const tracks = new Map<number, Evidence>();
    const sounds = new Map<number, SoundProfile>();
    for (let id = 1; id < SOUND_PLAYS; id++) {
      tracks.set(id, evidence({ finished: 2 }));
      sounds.set(id, profile(0.8, 0.7, 128));
    }
    const taste: Taste = { plays: 20, tracks, artists: new Map(), longHeard: 0 };
    expect(soundTaste(taste, sounds)).toBeNull();
    expect(soundTaste(null, sounds)).toBeNull();
    expect(soundLean(profile(0.8, 0.7, 128), null)).toBe(0);
  });

  it("leans towards what you keep and away from what you leave", () => {
    const tracks = new Map<number, Evidence>();
    const sounds = new Map<number, SoundProfile>();
    // Quick, bright and loud is heard to the end; slow and dark is left in seconds.
    for (let id = 1; id <= 10; id++) {
      tracks.set(id, evidence({ finished: 3 }));
      sounds.set(id, profile(0.8, 0.7, 130));
    }
    for (let id = 11; id <= 16; id++) {
      tracks.set(id, evidence({ early: 2 }));
      sounds.set(id, profile(0.25, 0.2, 75));
    }
    const taste = soundTaste({ plays: 40, tracks, artists: new Map(), longHeard: 0 }, sounds);
    expect(taste?.count).toBe(10);
    const alike = soundLean(profile(0.78, 0.68, 126), taste);
    const unlike = soundLean(profile(0.28, 0.22, 78), taste);
    expect(alike).toBeGreaterThan(0.2);
    expect(unlike).toBeLessThan(-0.2);
    expect(soundLean(undefined, taste)).toBe(0);
  });
});
