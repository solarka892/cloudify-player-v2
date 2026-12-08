import { afterEach, describe, expect, it } from "vitest";
import type { Comment, Track } from "@/api/types";
import { compactCount, marksOf, momentOf, statsOf, yearOf } from "@/features/track/text";
import { useLang } from "@/i18n/lang";

afterEach(() => useLang.setState({ lang: "ru" }));

const comment = (id: number, timestampMs: number | null): Comment => ({
  id,
  body: `comment ${id}`,
  timestampMs,
  createdAt: null,
  user: null,
});

const track = (extra: Partial<Track>): Track => extra as Track;

describe("track page text", () => {
  it("says big counts short and small ones as they are", () => {
    expect(compactCount(1_234_567)).toMatch(/^1,2\s?млн$/);
    expect(compactCount(34_012)).toMatch(/^34\s?тыс\.$/);
    expect(compactCount(512)).toBe("512");
  });

  it("names every count it has, in the right form, and leaves out the missing", () => {
    const lines = statsOf(
      track({ playbackCount: 21, likesCount: 3, repostsCount: null, commentCount: 0 }),
    );
    expect(lines).toEqual(["21 прослушивание", "3 лайка", "0 комментариев"]);
  });

  it("agrees the word with «тыс.» and «млн», not with the hidden digits", () => {
    const lines = statsOf(
      track({ playbackCount: 1_234_567, likesCount: 1_104, repostsCount: 2_001, commentCount: 1 }),
    );
    expect(lines.map((line) => line.replace(/\s/g, " "))).toEqual([
      "1,2 млн прослушиваний",
      "1,1 тыс. лайков",
      "2 тыс. репостов",
      "1 комментарий",
    ]);
  });

  it("says counts the English way", () => {
    useLang.setState({ lang: "en" });
    expect(compactCount(1_234_567)).toBe("1.2M");
    const lines = statsOf(
      track({ playbackCount: 1_234_567, likesCount: 1, repostsCount: 2_001, commentCount: 0 }),
    );
    expect(lines).toEqual(["1.2M plays", "1 like", "2K reposts", "0 comments"]);
  });

  it("reads the year, and nothing from a broken date", () => {
    expect(yearOf(track({ createdAt: "2021-04-09T12:00:00Z" }))).toBe(2021);
    expect(yearOf(track({ createdAt: "soon" }))).toBeNull();
    expect(yearOf(track({ createdAt: null }))).toBeNull();
  });

  it("says where a comment was left", () => {
    expect(momentOf(comment(1, 83_400))).toBe("1:23");
    expect(momentOf(comment(2, null))).toBeNull();
  });

  it("spreads timed comments into slots, keeping the newest of each", () => {
    // Newest first, as SoundCloud sends them.
    const marks = marksOf(
      [
        comment(5, 9_000),
        comment(4, 21_000),
        comment(3, 25_000),
        comment(2, null),
        comment(1, 99_000),
      ],
      100_000,
      10,
    );
    // 4 and 3 share a slot: the newer, 4, stays.
    expect(marks.map((m) => m.comment.id)).toEqual([5, 4, 1]);
    expect(marks[0]?.at).toBeCloseTo(0.09);
  });

  it("puts a comment past the end at the end, and nothing on a track without length", () => {
    expect(marksOf([comment(1, 500_000)], 100_000, 4)[0]?.at).toBe(1);
    expect(marksOf([comment(1, 5)], 0, 4)).toEqual([]);
  });
});
