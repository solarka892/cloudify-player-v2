import { describe, expect, it } from "vitest";
import { compare, mostAt, mostPart, partOfHour, percents } from "@/features/diary/stats";

const HOUR = 3_600_000;

describe("compare", () => {
  it("says more or less by the heard time, up to the same moment", () => {
    const previous = { plays: 10, heardMs: 3 * HOUR };
    expect(compare({ period: "week", heardMs: 5 * HOUR, previous })).toEqual({
      kind: "more",
      diffMs: 2 * HOUR,
    });
    expect(compare({ period: "month", heardMs: HOUR, previous })).toEqual({
      kind: "less",
      diffMs: 2 * HOUR,
    });
  });

  it("calls a difference under a minute the same", () => {
    const previous = { plays: 1, heardMs: HOUR };
    expect(compare({ period: "week", heardMs: HOUR + 30_000, previous }).kind).toBe("same");
  });

  it("is honest when there is nothing to compare", () => {
    expect(compare({ period: "all", heardMs: HOUR, previous: null }).kind).toBe("all");
    expect(compare({ period: "week", heardMs: HOUR, previous: null }).kind).toBe("no-compare");
    const silent = { plays: 0, heardMs: 0 };
    expect(compare({ period: "year", heardMs: HOUR, previous: silent }).kind).toBe("none-before");
    expect(compare({ period: "year", heardMs: 0, previous: silent }).kind).toBe("same");
  });
});

describe("when the most was heard", () => {
  it("finds the part of the day by its six hours", () => {
    const hours = Array.from({ length: 24 }, () => 0);
    hours[2] = 5 * HOUR; // one long night…
    hours[19] = 2 * HOUR;
    hours[20] = 2 * HOUR; // …against an evening of 4 h
    expect(mostPart(hours)).toBe("night");
    hours[21] = 2 * HOUR;
    expect(mostPart(hours)).toBe("evening");
    expect(mostPart(Array.from({ length: 24 }, () => 0))).toBeNull();
  });

  it("names an hour's part and the largest value", () => {
    expect([0, 5, 6, 11, 12, 18, 23].map(partOfHour)).toEqual([
      "night",
      "night",
      "morning",
      "morning",
      "day",
      "evening",
      "evening",
    ]);
    expect(mostAt([0, 3, 7, 7, 1])).toBe(2);
    expect(mostAt([0, 0])).toBeNull();
  });
});

describe("percents", () => {
  it("always adds up to a hundred", () => {
    expect(percents([1, 1, 1])).toEqual([34, 33, 33]);
    expect(percents([62, 30, 8])).toEqual([62, 30, 8]);
    expect(percents([2, 1]).reduce((a, b) => a + b)).toBe(100);
    expect(percents([0, 0])).toEqual([0, 0]);
  });
});
