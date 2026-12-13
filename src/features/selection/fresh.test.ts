import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DiaryPlayRow, DiaryTaste, Track } from "@/api/types";
import { saysStartOver, sinceReset, useFresh } from "@/features/selection/fresh";
import { bringBack, startOver } from "@/features/selection/startAgain";
import { OUTCOME } from "@/features/selection/taste";

vi.mock("@/features/diary/record", () => ({
  onDiaryWritten: () => () => {},
  recordPlay: () => {},
}));

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 11);
const track = (id: number) => ({ id, title: `t${id}` }) as Track;
const row = (id: number, at: number, outcome: number): DiaryPlayRow => [
  id,
  1,
  at,
  outcome,
  100,
  100,
  100,
  0,
  0,
];

const diary: DiaryTaste = {
  plays: [
    row(3, NOW - 1 * DAY, OUTCOME.finished),
    row(3, NOW - 2 * DAY, OUTCOME.finished),
    row(2, NOW - 3 * DAY, OUTCOME.skipped),
    row(1, NOW - 40 * DAY, OUTCOME.finished),
    row(1, NOW - 41 * DAY, OUTCOME.finished),
  ],
  since: NOW - 41 * DAY,
  finished: [
    { track: track(3), at: NOW - DAY },
    { track: track(1), at: NOW - 40 * DAY },
  ],
  winter: { from: NOW - 300 * DAY, to: NOW - 220 * DAY, tracks: [{ track: track(1), times: 2 }] },
  yearAgo: { from: NOW - 368 * DAY, to: NOW - 361 * DAY, tracks: [{ track: track(1), times: 1 }] },
  kept: [track(3), track(1)],
  artists: [{ id: 1, name: "A" }],
};

describe("«Сбросить подборку»", () => {
  beforeEach(() => {
    // The window's storage, in memory (the tests run without a browser).
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
      removeItem: (key: string) => kept.delete(key),
    });
    useFresh.getState().set(null);
  });

  it("asks for the word, in any case and with spaces around it", () => {
    expect(saysStartOver("cloudify")).toBe(true);
    expect(saysStartOver("  CloudIFY ")).toBe(true);
    expect(saysStartOver("cloud")).toBe(false);
    expect(saysStartOver("")).toBe(false);
  });

  it("reads the whole diary until a reset", () => {
    expect(sinceReset(diary, null)).toBe(diary);
  });

  it("after a reset learns only from the plays since then", () => {
    const fresh = sinceReset(diary, NOW - 10 * DAY);
    expect(fresh.plays.map((r) => r[0])).toEqual([3, 3, 2]);
    expect(fresh.since).toBe(NOW - 10 * DAY);
    expect(fresh.finished.map((f) => f.track.id)).toEqual([3]);
    expect(fresh.kept.map((t) => t.id)).toEqual([3]);
    expect(fresh.winter.tracks).toEqual([]);
    expect(fresh.yearAgo.tracks).toEqual([]);
    // The diary itself is untouched.
    expect(diary.plays).toHaveLength(5);
  });

  it("starts over, and both «Вернуть» and «Вернуть выученное» take it back", () => {
    const undo = startOver(NOW);
    expect(useFresh.getState().learnFrom).toBe(NOW);
    expect(localStorage.getItem("cloudify.selection.learnFrom")).toBe(String(NOW));
    undo();
    expect(useFresh.getState().learnFrom).toBeNull();

    startOver(NOW);
    bringBack();
    expect(useFresh.getState().learnFrom).toBeNull();
    expect(localStorage.getItem("cloudify.selection.learnFrom")).toBeNull();
  });
});
