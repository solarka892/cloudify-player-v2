import { describe, expect, it } from "vitest";
import { keysOf, smallChange } from "@/features/library/motion";

const list = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));

describe("keysOf", () => {
  it("keeps a track's key when others come and go", () => {
    expect(keysOf([{ id: 5 }, { id: 7 }, { id: 9 }])).toEqual(["5", "7", "9"]);
    expect(keysOf([{ id: 5 }, { id: 9 }])).toEqual(["5", "9"]);
  });

  it("tells a track that repeats apart", () => {
    expect(keysOf([{ id: 5 }, { id: 7 }, { id: 5 }, { id: 5 }])).toEqual(["5", "7", "5~2", "5~3"]);
  });
});

describe("smallChange", () => {
  it("names a cover that left", () => {
    expect(smallChange(list(6), ["1", "2", "4", "5", "6"])).toEqual({
      removed: ["3"],
      added: [],
    });
  });

  it("names a cover that came", () => {
    expect(smallChange(list(4), ["new", "1", "2", "3", "4"])).toEqual({
      removed: [],
      added: ["new"],
    });
  });

  it("says nothing changed when nothing did", () => {
    expect(smallChange(list(5), list(5))).toEqual({ removed: [], added: [] });
  });

  it("takes a few at once", () => {
    expect(smallChange(list(5), ["x", "1", "3", "5"])).toEqual({
      removed: ["2", "4"],
      added: ["x"],
    });
  });

  it("does not move anything for a new list", () => {
    // A filter, a page that arrived, another section.
    expect(smallChange(list(10), ["2", "5"])).toBeNull();
    expect(smallChange(list(3), list(203))).toBeNull();
    expect(smallChange(list(3), ["a", "b", "c"])).toBeNull();
  });

  it("does not move anything when the rest changed order", () => {
    expect(smallChange(list(4), ["2", "1", "3", "4"])).toBeNull();
    expect(smallChange(list(4), ["1", "3", "2"])).toBeNull();
  });

  it("finds the one cover among thousands of likes", () => {
    const before = list(5000);
    const after = before.filter((key) => key !== "2500");
    expect(smallChange(before, after)).toEqual({ removed: ["2500"], added: [] });
  });
});
