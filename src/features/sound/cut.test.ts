import { describe, expect, it } from "vitest";
import {
  clock,
  envelopeAhead,
  envelopeAt,
  fromFile,
  isPlain,
  MAX_GAIN,
  normalGain,
  PLAIN,
  playedLength,
  readClock,
  saneCut,
  sliceOutline,
  span,
  toFile,
} from "@/features/sound/cut";

const cut = { start: 10, end: 150, fadeIn: 2, fadeOut: 4, gainDb: 3 };

describe("a trimmed own file", () => {
  it("keeps a sensible edit as it is, and a plain one plain", () => {
    expect(saneCut(cut, 200)).toEqual(cut);
    expect(isPlain(saneCut(PLAIN, 200))).toBe(true);
    expect(isPlain(null)).toBe(true);
    expect(isPlain(cut)).toBe(false);
  });

  it("stays inside the file, at least a second long, with fades that fit", () => {
    const wild = saneCut({ start: 500, end: -3, fadeIn: 90, fadeOut: Number.NaN, gainDb: 40 }, 200);
    expect(wild).toEqual({ start: 199, end: null, fadeIn: 1, fadeOut: 0, gainDb: MAX_GAIN });
    // An end at the file's own end is no end at all.
    expect(saneCut({ ...cut, end: 199.999 }, 200).end).toBeNull();
    // Fades longer than what plays share it.
    const short = saneCut({ ...PLAIN, start: 0, end: 4, fadeIn: 6, fadeOut: 2 }, 200);
    expect(short.fadeIn + short.fadeOut).toBeLessThanOrEqual(4);
    // A file of unknown length keeps the end it was given.
    expect(saneCut({ ...PLAIN, start: 5, end: 30 }, 0).end).toBe(30);
  });

  it("maps played seconds to the file's and back", () => {
    expect(span(cut, 200)).toEqual({ from: 10, to: 150 });
    expect(span({ ...cut, end: null }, 200)).toEqual({ from: 10, to: 200 });
    expect(span(null, 200)).toEqual({ from: 0, to: 200 });
    expect(Number.isNaN(span({ ...cut, end: null }, Number.NaN).to)).toBe(true);
    expect(playedLength(cut, 200)).toBe(140);
    expect(toFile(5, cut)).toBe(15);
    expect(fromFile(15, cut)).toBe(5);
    expect(fromFile(3, cut)).toBe(0);
    expect(toFile(5, null)).toBe(5);
  });

  it("fades in and out along a quarter sine", () => {
    expect(envelopeAt(0, 140, cut)).toBe(0);
    expect(envelopeAt(1, 140, cut)).toBeCloseTo(Math.SQRT1_2);
    expect(envelopeAt(2, 140, cut)).toBe(1);
    expect(envelopeAt(70, 140, cut)).toBe(1);
    expect(envelopeAt(138, 140, cut)).toBeCloseTo(Math.SQRT1_2);
    expect(envelopeAt(140, 140, cut)).toBe(0);
    expect(envelopeAt(0, 140, null)).toBe(1);
  });

  it("schedules only what lies ahead, in order", () => {
    const ahead = envelopeAhead(1, 140, cut);
    expect(ahead[0]?.at).toBeGreaterThan(1);
    expect(ahead.every((point, i) => i === 0 || point.at > (ahead[i - 1]?.at ?? 0))).toBe(true);
    expect(ahead.at(-1)).toEqual({ at: 140, level: 0 });
    expect(envelopeAhead(141, 140, cut)).toEqual([]);
    expect(envelopeAhead(0, 140, PLAIN)).toEqual([]);
  });

  it("normalises to just under full scale", () => {
    expect(normalGain(-7)).toBe(6);
    expect(normalGain(0)).toBe(-1);
    expect(normalGain(-40)).toBe(MAX_GAIN);
  });

  it("shows the part of the outline that plays", () => {
    const outline = Array.from({ length: 200 }, (_, i) => i);
    const part = sliceOutline(outline, 200, cut);
    expect(part[0]).toBe(10);
    expect(part.at(-1)).toBe(149);
    expect(sliceOutline(outline, 200, null)).toHaveLength(200);
  });

  it("writes and reads exact times", () => {
    expect(clock(65.34)).toBe("1:05.3");
    expect(clock(0)).toBe("0:00.0");
    expect(clock(600)).toBe("10:00.0");
    expect(readClock("1:05.3")).toBeCloseTo(65.3);
    expect(readClock("65,5")).toBe(65.5);
    expect(readClock(" 2:00 ")).toBe(120);
    expect(readClock("1:75")).toBeNull();
    expect(readClock("abc")).toBeNull();
  });
});
