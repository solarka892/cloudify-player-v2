import { describe, expect, it } from "vitest";
import { fitLines, fitRatio, lineAt, parseLrc, plainLines } from "@/features/lyrics/lrc";

describe("lyrics in time", () => {
  it("reads stamps, keeps pauses and sorts a chorus sung twice", () => {
    const lines = parseLrc(
      "[ar:Баста]\n[00:01.50] Если они меня\n[00:05.00]\n[00:10.25][01:10.25] Припев\n[00:07.3] Всё-таки",
    );
    expect(lines).toEqual([
      { at: 1.5, text: "Если они меня" },
      { at: 5, text: "" },
      { at: 7.3, text: "Всё-таки" },
      { at: 10.25, text: "Припев" },
      { at: 70.25, text: "Припев" },
    ]);
  });

  it("moves every line by the offset", () => {
    const [line] = parseLrc("[offset:+500]\n[00:02.00] слово");
    expect(line?.at).toBeCloseTo(1.5);
  });

  it("finds the line being sung", () => {
    const lines = parseLrc("[00:01.00] a\n[00:05.00] b\n[00:09.00] c");
    expect(lineAt(lines, 0.5)).toBe(-1);
    expect(lineAt(lines, 1)).toBe(0);
    expect(lineAt(lines, 6)).toBe(1);
    expect(lineAt(lines, 100)).toBe(2);
    expect(lineAt([], 3)).toBe(-1);
  });

  it("splits plain lyrics", () => {
    expect(plainLines("раз\r\n два \n")).toEqual(["раз", "два", ""]);
  });
});

describe("lyrics of another version", () => {
  it("stretches only an upload of another length, and only so far", () => {
    expect(fitRatio(300, 302)).toBeNull();
    expect(fitRatio(300, 375)).toBeCloseTo(1.25);
    expect(fitRatio(300, 240)).toBeCloseTo(0.8);
    expect(fitRatio(300, 100)).toBeNull();
    expect(fitRatio(300, 900)).toBeNull();
    expect(fitRatio(0, 300)).toBeNull();
  });

  it("stretches the lines and moves them, never before the start", () => {
    const lines = [
      { at: 0, text: "a" },
      { at: 10, text: "b" },
    ];
    expect(fitLines(lines, 1.25, 0)).toEqual([
      { at: 0, text: "a" },
      { at: 12.5, text: "b" },
    ]);
    expect(fitLines(lines, 1, -2)).toEqual([
      { at: 0, text: "a" },
      { at: 8, text: "b" },
    ]);
    expect(fitLines(lines, 1, 0)).toEqual(lines);
  });
});
