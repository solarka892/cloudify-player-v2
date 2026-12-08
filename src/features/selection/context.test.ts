import { afterEach, describe, expect, it } from "vitest";
import type { SoundProfile } from "@/api/sound";
import {
  CHECK_PLAYS,
  CTX,
  checkResult,
  checkWords,
  faded,
  fitsActivity,
  isoWeek,
  type Moment,
  momentLean,
  momentTaste,
} from "@/features/selection/context";
import { OUTCOME, type PlayRow } from "@/features/selection/taste";
import { useLang } from "@/i18n/lang";

const DAY = 86_400_000;
const now = Date.UTC(2026, 10, 20, 12);

const row = (
  track: number,
  outcome: number,
  ctx: number,
  heardS = 200,
  at = now - DAY,
): PlayRow => [track, null, at, outcome, heardS, heardS, 200, 0, ctx];

const moment = (patch: Partial<Moment> = {}): Moment => ({
  part: 0,
  activity: null,
  weather: null,
  hard: 0,
  dark: 0,
  lean: true,
  ...patch,
});

const sound = (patch: Partial<SoundProfile>): SoundProfile => ({
  lufs: -10,
  peakDb: -1,
  bpm: 120,
  bpmConfidence: 0.8,
  energy: 0.6,
  brightness: 0.5,
  seconds: 30,
  ...patch,
});

describe("the moment", () => {
  afterEach(() => useLang.setState({ lang: "ru" }));

  it("leans towards what was heard out at times like this", () => {
    const night = 0;
    const evening = 3;
    const rows = [
      row(1, OUTCOME.finished, night),
      row(1, OUTCOME.finished, night),
      row(2, OUTCOME.skipped, night, 5),
      row(3, OUTCOME.finished, evening),
    ];
    const taste = momentTaste(rows, moment({ part: 0 }), now);
    expect(momentLean(1, taste)).toBeGreaterThan(0.4);
    expect(momentLean(2, taste)).toBeLessThan(0);
    // Heard out only in the evening: says nothing about the night.
    expect(momentLean(3, taste)).toBe(0);
    // Running at night: only plays while running count.
    const running = 3 << CTX.activityShift;
    const withActivity = momentTaste(
      [...rows, row(4, OUTCOME.finished, night | running)],
      moment({ part: 0, activity: "running" }),
      now,
    );
    expect(momentLean(1, withActivity)).toBe(0);
    expect(momentLean(4, withActivity)).toBeGreaterThan(0);
  });

  it("lets the mood sliders fade by themselves", () => {
    expect(faded(null, now)).toBe(0);
    expect(faded({ value: 1, at: now }, now)).toBe(1);
    expect(faded({ value: 1, at: now - 50 * 60_000 }, now)).toBeLessThan(0.2);
    expect(faded({ value: -1, at: now - 100 * 60_000 }, now)).toBe(0);
  });

  it("holds running and sleep to the measured sound", () => {
    expect(fitsActivity("running", sound({ bpm: 170, energy: 0.7 }))).toBe(true);
    expect(fitsActivity("running", sound({ bpm: 85, energy: 0.7 }))).toBe(true);
    expect(fitsActivity("running", sound({ bpm: 120, energy: 0.9 }))).toBe(false);
    expect(fitsActivity("running", undefined)).toBe(false);
    expect(fitsActivity("sleep", sound({ bpm: 70, energy: 0.25, lufs: -16 }))).toBe(true);
    expect(fitsActivity("sleep", sound({ bpm: 70, energy: 0.25, lufs: -8 }))).toBe(false);
  });

  it("tells weeks apart for the check", () => {
    expect(isoWeek(Date.UTC(2026, 0, 1, 12))).toBe(1);
    expect(isoWeek(Date.UTC(2026, 10, 20, 12)) - isoWeek(Date.UTC(2026, 10, 13, 12))).toBe(1);
  });

  it("checks honestly whether the setting helps", () => {
    const on = CTX.fromSelection | CTX.contextOn;
    const off = CTX.fromSelection;
    const few = checkResult([row(1, OUTCOME.finished, on), row(2, OUTCOME.skipped, off, 5)]);
    expect(few.enough).toBe(false);
    expect(checkWords(few)).toContain("Пока мало");
    const many = (ctx: number, finished: number) =>
      Array.from({ length: CHECK_PLAYS }, (_, i) =>
        row(i, i < finished ? OUTCOME.finished : OUTCOME.skipped, ctx, 5),
      );
    const same = checkResult([...many(on, 24), ...many(off, 23)]);
    expect(checkWords(same)).toContain("Разницы нет");
    const better = checkResult([...many(on, 30), ...many(off, 20)]);
    expect(checkWords(better)).toBe("С обстановкой дослушиваешь чаще: 75 % против 50 %.");
    // Plays not from the selection do not count.
    expect(checkResult([row(1, OUTCOME.finished, CTX.contextOn)]).on.plays).toBe(0);
  });

  it("answers the check in English", () => {
    const on = CTX.fromSelection | CTX.contextOn;
    const off = CTX.fromSelection;
    const many = (ctx: number, finished: number) =>
      Array.from({ length: CHECK_PLAYS }, (_, i) =>
        row(i, i < finished ? OUTCOME.finished : OUTCOME.skipped, ctx, 5),
      );
    useLang.setState({ lang: "en" });
    expect(checkWords(checkResult([...many(on, 20), ...many(off, 30)]))).toBe(
      "Without context you play more to the end: 75% vs 50%. You can turn it off.",
    );
  });
});
