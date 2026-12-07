import { describe, expect, it } from "vitest";
import { forget, KEPT_RESTS_MS, parseKept, remember, resting } from "@/features/library/kept";

const NOW = 1_000_000_000_000;

describe("likes kept in the cleanup", () => {
  it("rests a kept like for a while, then offers it again", () => {
    const kept = remember(new Map(), 7, NOW);
    expect(resting(kept, 7, NOW + 1000)).toBe(true);
    expect(resting(kept, 7, NOW + KEPT_RESTS_MS)).toBe(false);
    expect(resting(kept, 8, NOW)).toBe(false);
  });

  it("forgets a keep taken back, and what has rested long enough", () => {
    let kept = remember(new Map(), 1, NOW - KEPT_RESTS_MS - 5);
    kept = remember(kept, 2, NOW);
    // Keeping 2 cleared out 1, which had rested long enough.
    expect([...kept.keys()]).toEqual([2]);
    kept = forget(kept, 2);
    expect(resting(kept, 2, NOW)).toBe(false);
    // Nothing to forget: the same map.
    expect(forget(kept, 3)).toBe(kept);
  });

  it("keeping again starts the rest over", () => {
    let kept = remember(new Map(), 5, NOW - KEPT_RESTS_MS + 10);
    kept = remember(kept, 5, NOW);
    expect(kept.get(5)).toBe(NOW);
  });

  it("reads what was saved with care", () => {
    const saved = JSON.stringify([...remember(remember(new Map(), 1, NOW), 2, NOW + 1)]);
    expect(parseKept(saved)).toEqual(
      new Map([
        [1, NOW],
        [2, NOW + 1],
      ]),
    );
    expect(parseKept(null).size).toBe(0);
    expect(parseKept("not json").size).toBe(0);
    expect(parseKept('{"1": 2}').size).toBe(0);
    expect(parseKept('[[1, 2], ["x", 3], [4], 5, [6, "y"]]')).toEqual(new Map([[1, 2]]));
  });
});
