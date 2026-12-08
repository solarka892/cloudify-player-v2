import { describe, expect, it } from "vitest";
import type { LikedTrack, Track } from "@/api/types";
import { mergeByLikedAt } from "@/features/library/queries";
import { parseLiked } from "@/features/local/likes";

const like = (id: number, likedAt: string | null): LikedTrack =>
  ({ likedAt, track: { id } as Track }) as LikedTrack;

describe("mergeByLikedAt", () => {
  it("slots own likes in among SoundCloud's by time, latest first", () => {
    const sc = [like(1, "2026-12-07T10:00:00Z"), like(2, "2026-12-01T10:00:00Z")];
    const own = [like(9, "2026-12-05T10:00:00Z")];
    expect(mergeByLikedAt(sc, own).map((l) => l.track.id)).toEqual([1, 9, 2]);
  });

  it("puts a like with no time last", () => {
    const sc = [like(1, "2026-12-07T10:00:00Z")];
    expect(mergeByLikedAt(sc, [like(9, null)]).map((l) => l.track.id)).toEqual([1, 9]);
  });
});

describe("parseLiked", () => {
  it("reads the old plain ids and the new ones with times", () => {
    expect([...parseLiked("[5, 6]").ids]).toEqual([5, 6]);
    const both = parseLiked('[{"id":7,"at":"2026-12-07T10:00:00Z"},{"id":8,"at":null}]');
    expect([...both.ids]).toEqual([7, 8]);
    expect(both.at).toEqual({ 7: "2026-12-07T10:00:00Z" });
  });

  it("survives junk", () => {
    expect(parseLiked("nope").ids.size).toBe(0);
    expect(parseLiked('{"a":1}').ids.size).toBe(0);
  });
});
