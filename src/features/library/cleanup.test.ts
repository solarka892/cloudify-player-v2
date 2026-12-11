import { afterEach, describe, expect, it } from "vitest";
import type { Track } from "@/api/types";
import { staleLikes, staleWords } from "@/features/library/cleanup";
import type { Evidence, Taste } from "@/features/selection/taste";
import { useLang } from "@/i18n/lang";

afterEach(() => useLang.setState({ lang: "ru" }));

const track = (id: number) => ({ id, title: `t${id}` }) as unknown as Track;
const evidence = (patch: Partial<Evidence>): Evidence => ({
  plays: 0,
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

describe("the likes' cleanup", () => {
  it("finds likes you keep leaving, and leaves the ones you hear", () => {
    const taste: Taste = {
      plays: 40,
      longHeard: 0,
      artists: new Map(),
      tracks: new Map([
        [1, evidence({ plays: 5, early: 4 })],
        [2, evidence({ plays: 6, early: 2, finished: 3 })],
        [3, evidence({ plays: 1, rejected: 1 })],
        [4, evidence({ plays: 2, early: 1 })],
        [5, evidence({ plays: 6, early: 5, finished: 1 })],
      ]),
    };
    const found = staleLikes([1, 2, 3, 4, 5, 6].map(track), taste).map((s) => s.track.id);
    // The most left first.
    expect(found).toEqual([5, 1, 3]);
    expect(staleLikes([track(1)], null)).toEqual([]);
  });

  it("says why in plain words", () => {
    expect(staleWords({ track: track(1), plays: 5, early: 4, rejected: 0 })).toBe(
      "пропускал в первые секунды 4 раза из 5, ни разу не дослушал",
    );
    expect(staleWords({ track: track(1), plays: 1, early: 0, rejected: 1 })).toBe(
      "нажимал «не то», ни разу не дослушал",
    );
  });

  it("says why in English when that is the language", () => {
    useLang.setState({ lang: "en" });
    expect(staleWords({ track: track(1), plays: 5, early: 4, rejected: 0 })).toBe(
      "skipped within seconds 4 times out of 5, never played to the end",
    );
    expect(staleWords({ track: track(1), plays: 3, early: 1, rejected: 2 })).toBe(
      "skipped within seconds 1 time out of 3, “Not this” 2 times, never played to the end",
    );
  });
});
