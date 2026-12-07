import { describe, expect, it } from "vitest";
import { arranged, coversOf, inOrder, moved } from "@/features/playlists/arrange";

const items = (...ids: number[]) => ids.map((id) => ({ id }));
const ids = (list: readonly { id: number }[]) => list.map((item) => item.id);

describe("moving one item", () => {
  it("puts it at its new index", () => {
    expect(moved([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4]);
    expect(moved([1, 2, 3, 4], 3, 0)).toEqual([4, 1, 2, 3]);
    expect(moved([1, 2, 3, 4], 1, 3)).toEqual([1, 3, 4, 2]);
  });

  it("leaves the list as it was for a move to nowhere", () => {
    const list = [1, 2, 3];
    expect(moved(list, 1, 1)).toEqual([1, 2, 3]);
    expect(moved(list, 5, 0)).toEqual([1, 2, 3]);
    expect(moved(list, 0, 99)).toEqual([2, 3, 1]);
    expect(list).toEqual([1, 2, 3]);
  });
});

describe("the page's order over SoundCloud's list", () => {
  it("takes a new order as it is", () => {
    expect(ids(arranged(items(1, 2, 3, 4), [4, 1, 2, 3], new Set()))).toEqual([4, 1, 2, 3]);
  });

  it("leaves out what is taken out, and keeps the rest in place", () => {
    expect(ids(arranged(items(1, 2, 3, 4), null, new Set([2])))).toEqual([1, 3, 4]);
    expect(ids(arranged(items(1, 2, 3, 4), [4, 2, 3, 1], new Set([2])))).toEqual([4, 3, 1]);
  });

  it("keeps the places of tracks the order does not name", () => {
    // 7 and 8 came in after the order was made: they stay where they are.
    expect(ids(arranged(items(1, 7, 2, 8, 3), [3, 2, 1], new Set()))).toEqual([3, 7, 2, 8, 1]);
  });

  it("ignores what the list no longer holds", () => {
    expect(ids(arranged(items(1, 3), [3, 2, 1_000_000_000_000_001, 1], new Set()))).toEqual([3, 1]);
  });

  it("moves a track held twice as often as the order names it", () => {
    expect(ids(arranged(items(1, 2, 1), [2, 1, 1], new Set()))).toEqual([2, 1, 1]);
    expect(ids(arranged(items(1, 2, 1), [1, 1, 1, 2], new Set()))).toEqual([1, 1, 2]);
    expect(ids(arranged(items(1, 2, 1), [2, 1], new Set()))).toEqual([2, 1, 1]);
  });

  it("keeps every item it was given, never one more", () => {
    const list = items(5, 6, 7, 8, 9);
    const out = arranged(list, [9, 9, 4, 8, 5], new Set());
    expect([...ids(out)].sort()).toEqual([5, 6, 7, 8, 9]);
    expect(ids(out)).toEqual([9, 6, 7, 8, 5]);
  });
});

describe("what SoundCloud answered, back into tracks", () => {
  it("follows the answer and leaves out ids it has no track for", () => {
    expect(ids(inOrder(items(1, 2, 3), [3, 9, 1]))).toEqual([3, 1]);
    expect(ids(inOrder(items(1, 2, 1), [1, 1, 2]))).toEqual([1, 1, 2]);
  });

  it("makes the mosaic of the first different artworks", () => {
    const art = (url: string | null) => ({ artworkUrl: url });
    expect(
      coversOf([art("a"), art(null), art("a"), art("b"), art("c"), art("d"), art("e")]),
    ).toEqual(["a", "b", "c", "d"]);
  });
});
