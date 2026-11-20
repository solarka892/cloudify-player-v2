import { describe, expect, it } from "vitest";
import { curveDb, logFrequencies } from "@/features/sound/curve";

const FLAT = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

describe("the equaliser's curve", () => {
  it("is flat when nothing is moved", () => {
    for (const db of curveDb(FLAT, 0, logFrequencies(40))) expect(Math.abs(db)).toBeLessThan(1e-9);
  });

  it("peaks where a band is raised, and leaves the far end alone", () => {
    const gains = [...FLAT];
    gains[5] = 6; // 1 kHz
    const [at, far] = curveDb(gains, 0, [1000, 50]);
    expect(at).toBeCloseTo(6, 1);
    expect(Math.abs(far ?? 1)).toBeLessThan(0.3);
  });

  it("shelves the ends and adds the preamp everywhere", () => {
    const gains = [...FLAT];
    gains[0] = 6;
    gains[9] = -6;
    const [low, high] = curveDb(gains, 2, [20, 20000]);
    expect(low).toBeGreaterThan(7);
    expect(high).toBeLessThan(-3);
  });

  it("spreads frequencies on a log scale", () => {
    const frequencies = logFrequencies(4);
    expect(frequencies[0]).toBeCloseTo(20);
    expect(frequencies[1]).toBeCloseTo(200);
    expect(frequencies[3]).toBeCloseTo(20000);
  });
});
