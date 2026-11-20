import { describe, expect, it } from "vitest";
import { lineAt, parseLrc, plainLines } from "@/features/lyrics/lrc";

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
