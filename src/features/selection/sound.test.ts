import { describe, expect, it } from "vitest";
import type { SoundAlike, SoundProfile } from "@/api/sound";
import {
  ALIKE_SAYS,
  ALIKE_SCORED,
  ALIKE_STEP,
  alikeOf,
  alikeRequest,
  keptWeight,
  LEFT_SHARE,
  SOUND_PLAYS,
  soundLean,
  soundOpinion,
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

describe("two opinions about how a track sounds", () => {
  it("hears both, the one there is, or nothing", () => {
    expect(soundOpinion(0.2, 0.1)).toBeCloseTo(0.3);
    expect(soundOpinion(0.2, -0.2)).toBe(0);
    // No print: the three numbers as they were before there was an ear.
    expect(soundOpinion(0.4, undefined)).toBe(0.4);
    // No three numbers learned yet (their lean is 0): the print alone.
    expect(soundOpinion(0, -0.2)).toBe(-0.2);
    expect(soundOpinion(0, undefined)).toBe(0);
    // Together they still stay in the range one of them has.
    expect(soundOpinion(0.4, 0.3)).toBe(0.5);
    expect(soundOpinion(-0.45, -0.15)).toBe(-0.5);
  });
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

describe("what the selection hears in prints", () => {
  it("weighs a track as kept or left by the same formula the three numbers learn from", () => {
    const e = evidence({ finished: 3, again: 2, liked: 1, more: 1, early: 1, rejected: 2 });
    expect(keptWeight(e)).toBe(3 + 1.5 * 2 + 1 + 1 - (1 + 2 * 2));
    expect(keptWeight(evidence({}))).toBe(0);
  });

  it("asks about the kept and the left, each with a positive weight", () => {
    const tracks = new Map<number, Evidence>([
      [1, evidence({ finished: 2 })],
      [2, evidence({ early: 3 })],
      [3, evidence({ finished: 1, early: 1 })],
    ]);
    const request = alikeRequest({ plays: 10, tracks, artists: new Map(), longHeard: 0 });
    expect(request.kept).toEqual([{ trackId: 1, weight: 2 }]);
    expect(request.left).toEqual([{ trackId: 2, weight: 3 }]);
    expect(alikeRequest(null)).toEqual({ kept: [], left: [] });
  });

  /** An answer with these raw likenesses to the kept set and nothing to the left one. */
  const answer = (raws: number[], kept = SOUND_PLAYS): SoundAlike => ({
    kept,
    left: 0,
    tracks: raws.map((raw, i) => ({
      trackId: i + 1,
      kept: raw,
      left: null,
      like: 100 + i,
      likeness: raw,
    })),
  });

  it("says nothing until enough is known", () => {
    const spread = Array.from({ length: 12 }, (_, i) => i / 10);
    expect(alikeOf(answer(spread), SOUND_PLAYS)).not.toBeNull();
    // Too few candidates with a print.
    expect(alikeOf(answer(spread.slice(0, ALIKE_SCORED - 1)), SOUND_PLAYS)).toBeNull();
    // They all sound equally alike.
    expect(alikeOf(answer(spread.map(() => 0.4)), SOUND_PLAYS)).toBeNull();
    // Too few kept tracks have a print.
    expect(alikeOf(answer(spread, SOUND_PLAYS - 1), SOUND_PLAYS)).toBeNull();
    expect(alikeOf(answer(spread, 2), 2)).not.toBeNull();
    expect(alikeOf(null, SOUND_PLAYS)).toBeNull();
    // A candidate with nothing kept to compare with is not scored.
    const unscored = answer(spread);
    unscored.tracks[0] = { trackId: 1, kept: null, left: 0.5, like: null, likeness: null };
    expect(alikeOf(unscored, SOUND_PLAYS)?.lean.has(1)).toBe(false);
  });

  it("leans by how far a candidate sits from the usual one, three deviations at most", () => {
    // Five at −1 and five at +1: the mean is 0, one standard deviation is 1.
    const halves = [-1, -1, -1, -1, -1, 1, 1, 1, 1, 1];
    const even = alikeOf(answer(halves), SOUND_PLAYS);
    expect(even?.lean.get(1)).toBeCloseTo(-ALIKE_STEP);
    expect(even?.lean.get(10)).toBeCloseTo(ALIKE_STEP);
    expect(even?.like.get(10)).toBe(109);
    // One far above the rest counts as three deviations away, no more.
    const far = alikeOf(answer([...Array.from({ length: 19 }, () => 0), 10]), SOUND_PLAYS);
    expect(far?.lean.get(20)).toBeCloseTo(3 * ALIKE_STEP);
    expect(far?.lean.get(1)).toBeLessThan(0);
    expect(far?.lean.get(1)).toBeGreaterThan(-ALIKE_STEP);
    // Far enough to be worth a word in the «почему» line; one deviation is not.
    expect(far?.lean.get(20)).toBeGreaterThanOrEqual(ALIKE_SAYS);
    expect(even?.lean.get(10)).toBeLessThan(ALIKE_SAYS);
  });

  it("counts sounding like the left tracks against a candidate", () => {
    const base = answer(Array.from({ length: 10 }, (_, i) => 0.4 + (i % 3) / 100));
    base.left = 5;
    base.tracks = base.tracks.map((t) => ({ ...t, left: 0.1 }));
    const same = { trackId: 50, kept: 0.6, left: 0.1, like: null, likeness: null };
    const leftLike = { trackId: 51, kept: 0.6, left: 0.9, like: null, likeness: null };
    const leans = alikeOf({ ...base, tracks: [...base.tracks, same, leftLike] }, SOUND_PLAYS);
    expect(leans?.lean.get(50)).toBeGreaterThan(0);
    expect(leans?.lean.get(51)).toBeLessThan(leans?.lean.get(50) ?? 0);
    expect(LEFT_SHARE).toBeCloseTo(1.2 / 2);
  });
});
