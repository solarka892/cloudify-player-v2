import { describe, expect, it } from "vitest";
import type { Track } from "@/api/types";
import { type SelectionInput, type Steer, select } from "@/features/selection/engine";
import { LONG_S, learn, OUTCOME, type PlayRow } from "@/features/selection/taste";

// «Long new tracks wait»: an hour-long DJ set or podcast from a radio stays out
// of the selection until the listener has shown they hear long ones out.

const NOW = Date.UTC(2026, 11, 11, 16, 0, 0);
const DAY = 86_400_000;
const HOUR_MS = 60 * 60_000;

function track(id: number, durationMs = 200_000): Track {
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `t${id}`,
    permalinkUrl: null,
    artworkUrl: null,
    durationMs,
    fullDurationMs: durationMs,
    user: null,
    genre: null,
    tags: [],
    description: null,
    createdAt: null,
    playbackCount: null,
    likesCount: null,
    repostsCount: null,
    commentCount: null,
    waveformUrl: null,
    access: {
      policy: "allow",
      monetization: "not-applicable",
      goPlus: false,
      preview: false,
      playable: true,
    },
    downloadable: false,
    license: null,
    labelName: null,
    purchaseUrl: null,
    purchaseTitle: null,
    private: false,
  };
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => track(from + i));

/** One play, three days ago, of a track `durationS` long that ended at `positionS`. */
function row(id: number, outcome: number, durationS: number, positionS = durationS): PlayRow {
  return [id, null, NOW - 3 * DAY, outcome, positionS, positionS, durationS, 0];
}

const LONG_NEW = 900;

function input(patch: Partial<SelectionInput> = {}): SelectionInput {
  return {
    likes: range(1, 20),
    history: [],
    pools: [
      { source: "stations", seed: null, tracks: [...range(101, 110), track(LONG_NEW, HOUR_MS)] },
    ],
    taste: null,
    skipped: new Set(),
    mood: "usual",
    seed: 7,
    now: NOW,
    ...patch,
  };
}

const picked = (i: SelectionInput) => new Set(select(i).picks.map((p) => p.track.id));

describe("long new tracks wait", () => {
  it("leaves an hour-long radio track out with an empty diary, short ones still play", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const ids = picked(input({ seed }));
      expect(ids.has(LONG_NEW)).toBe(false);
      for (let id = 101; id <= 110; id++) expect(ids.has(id)).toBe(true);
    }
  });

  it("lets it in once the diary has two long plays heard out, not one", () => {
    const hour = 3600;
    const finished = row(500, OUTCOME.finished, hour);
    const lateSkip = row(501, OUTCOME.skipped, hour, hour * 0.8);
    const middleSkip = row(502, OUTCOME.skipped, hour, hour * 0.5);
    const shortOnes = Array.from({ length: 10 }, (_, i) => row(600 + i, OUTCOME.finished, 200));

    const one = learn([finished, middleSkip, ...shortOnes], NOW);
    expect(one.longHeard).toBe(1);
    expect(picked(input({ taste: one })).has(LONG_NEW)).toBe(false);

    const two = learn([finished, lateSkip, ...shortOnes], NOW);
    expect(two.longHeard).toBe(2);
    expect(picked(input({ taste: two })).has(LONG_NEW)).toBe(true);
  });

  it("never holds back a long track you liked", () => {
    const mix = track(42, HOUR_MS);
    const ids = picked(input({ likes: [...range(1, 20), mix] }));
    expect(ids.has(42)).toBe(true);
  });

  it("lets long new ones in after «больше такого» or «подборка по треку» on a long track", () => {
    for (const kind of ["more", "from"] as const) {
      const steer: Steer = { kind, track: track(77, HOUR_MS), from: null, at: NOW - 60_000 };
      expect(picked(input({ steers: [steer] })).has(LONG_NEW)).toBe(true);
    }
    // The same press on a short track says nothing about long ones.
    const short: Steer = { kind: "more", track: track(78), from: null, at: NOW - 60_000 };
    expect(picked(input({ steers: [short] })).has(LONG_NEW)).toBe(false);
  });

  it("counts 15:00 as long and 14:59 as not", () => {
    const edge = (ms: number) =>
      input({
        pools: [
          { source: "related", seed: null, tracks: [...range(101, 110), track(LONG_NEW, ms)] },
        ],
      });
    expect(picked(edge(LONG_S * 1000 - 1000)).has(LONG_NEW)).toBe(true);
    expect(picked(edge(LONG_S * 1000)).has(LONG_NEW)).toBe(false);

    const heard = (s: number) =>
      learn([row(1, OUTCOME.finished, s), row(2, OUTCOME.again, s)], NOW);
    expect(heard(LONG_S - 1).longHeard).toBe(0);
    expect(heard(LONG_S).longHeard).toBe(2);
  });
});
