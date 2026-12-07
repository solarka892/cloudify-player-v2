import { describe, expect, it } from "vitest";
import type { Track } from "@/api/types";
import type { StaleLike } from "@/features/library/cleanup";
import {
  cardOf,
  current,
  decide,
  pieceStart,
  place,
  startRound,
  tally,
  undo,
  upNext,
} from "@/features/library/cleanupRound";
import { KEPT_RESTS_MS } from "@/features/library/kept";

const stale = (id: number): StaleLike => ({
  track: { id, title: `t${id}` } as unknown as Track,
  plays: 4,
  early: 3,
  rejected: 0,
});
const NOW = 1_000_000_000_000;
const ids = (cards: readonly StaleLike[]) => cards.map((card) => card.track.id);

describe("a cleanup round", () => {
  it("offers the stale likes in their order, without those kept not long ago", () => {
    const kept = new Map([
      [2, NOW - 1000],
      [3, NOW - KEPT_RESTS_MS - 1],
    ]);
    const round = startRound([1, 2, 3, 4].map(stale), kept, NOW);
    // 2 was kept a moment ago; 3 has rested long enough to be offered again.
    expect(ids(round.cards)).toEqual([1, 3, 4]);
    expect(current(round)?.track.id).toBe(1);
    expect(upNext(round)?.track.id).toBe(3);
    expect(place(round)).toEqual({ at: 1, of: 3 });
  });

  it("goes card by card, and stops at the end", () => {
    let round = startRound([1, 2, 3].map(stale), new Map(), NOW);
    round = decide(round, "remove");
    round = decide(round, "keep");
    expect(current(round)?.track.id).toBe(3);
    expect(upNext(round)).toBeNull();
    expect(place(round)).toEqual({ at: 3, of: 3 });
    round = decide(round, "skip");
    expect(current(round)).toBeNull();
    // Nothing left to decide: deciding again changes nothing.
    expect(decide(round, "remove")).toBe(round);
    expect(round.decisions).toEqual([
      { id: 1, verdict: "remove" },
      { id: 2, verdict: "keep" },
      { id: 3, verdict: "skip" },
    ]);
    expect(place(round)).toEqual({ at: 3, of: 3 });
  });

  it("takes the last decision back, and says which it was", () => {
    let round = startRound([1, 2, 3].map(stale), new Map(), NOW);
    expect(undo(round)).toBeNull();
    round = decide(decide(round, "keep"), "remove");
    const back = undo(round);
    expect(back?.undone).toEqual({ id: 2, verdict: "remove" });
    expect(back && current(back.round)?.track.id).toBe(2);
    expect(back && cardOf(back.round, 2)?.track.title).toBe("t2");
    // Back from the end too: the last card is up again.
    const ended = decide(decide(back?.round ?? round, "keep"), "skip");
    expect(current(ended)).toBeNull();
    expect(current(undo(ended)?.round ?? ended)?.track.id).toBe(3);
  });

  it("counts a removal only while the like is really gone", () => {
    let round = startRound([1, 2, 3, 4, 5].map(stale), new Map(), NOW);
    for (const verdict of ["remove", "remove", "keep", "skip", "keep"] as const) {
      round = decide(round, verdict);
    }
    // 2 came back: SoundCloud refused, or «Вернуть» was pressed in the player.
    expect(tally(round, new Set([2, 3, 4, 5]))).toEqual({
      removed: 1,
      kept: 2,
      skipped: 1,
      stayed: 1,
    });
  });
});

describe("where a card's piece starts", () => {
  it("plays a short track from its start", () => {
    expect(pieceStart(null, 28)).toBe(0);
    expect(pieceStart([0, 1, 0.5, 0.2, 0.3, 0.1, 0.9, 0.4], 30)).toBe(0);
  });

  it("starts a little before the middle without a waveform", () => {
    expect(pieceStart(null, 200)).toBe(80);
    expect(pieceStart([], 200)).toBe(80);
  });

  it("finds the loudest stretch, never past where the piece would run out", () => {
    // 200 s over 100 steps: the loud part is from step 60 to 75 (120 s … 150 s).
    const loudness = Array.from({ length: 100 }, (_, i) => (i >= 60 && i < 75 ? 1 : 0.2));
    expect(pieceStart(loudness, 200, 25)).toBe(120);
    // Loudest at the very end: the piece still fits before the track ends.
    const late = Array.from({ length: 100 }, (_, i) => (i >= 95 ? 1 : 0.1));
    const end = pieceStart(late, 200, 25);
    expect(end).toBeGreaterThan(170);
    expect(end).toBeLessThanOrEqual(175);
  });

  it("does not start in the intro's first seconds, even when they are loud", () => {
    const even = Array.from({ length: 100 }, () => 0.5);
    // An even track: the earliest stretch that is not the very start.
    expect(pieceStart(even, 200, 25)).toBe(10);
  });
});
