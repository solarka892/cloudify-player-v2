import { describe, expect, it, vi } from "vitest";
import type { DiaryTaste, LikedTrack, Track } from "@/api/types";
import { favouritesOf, seedsOf } from "@/features/selection/useSelection";

vi.mock("@/features/diary/record", () => ({
  onDiaryWritten: () => () => {},
  recordPlay: () => {},
}));

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 11, 12);

function track(id: number, artist: number, genre: string): Track {
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `t${id}`,
    genre,
    user: { id: artist, username: `a${artist}` },
    access: { playable: true, policy: "allow" },
  } as unknown as Track;
}
const like = (t: Track, daysAgo: number): LikedTrack => ({
  track: t,
  likedAt: new Date(NOW - daysAgo * DAY).toISOString(),
});

// A cloud rap corner played just now, and three months of likes in five genres.
const playing = track(1, 1, "cloud rap");
const genres = ["cloud rap", "phonk", "indie", "house", "jazz"];
const liked: LikedTrack[] = Array.from({ length: 100 }, (_, i) =>
  like(track(100 + i, 10 + i, genres[i % genres.length] as string), i),
);

describe("where the radios grow from", () => {
  it("takes the last track and three favourites in other genres, by other artists", () => {
    const seeds = seedsOf(undefined, [playing], liked, NOW).stations;
    expect(seeds).toHaveLength(4);
    expect(seeds[0]?.track.id).toBe(1);
    const others = seeds.slice(1).map((s) => s.track.genre);
    expect(others).not.toContain("cloud rap");
    expect(new Set(others).size).toBe(3);
    expect(new Set(seeds.map((s) => s.track.user?.id)).size).toBe(4);
  });

  it("does so after a reset too, when nothing was heard out yet", () => {
    const empty = { finished: [], kept: [] } as unknown as DiaryTaste;
    expect(seedsOf(empty, [playing], liked, NOW).related).toHaveLength(4);
  });

  it("reaches over three months of likes, not the latest few, and changes them in hours", () => {
    const morning = favouritesOf([], liked, NOW).slice(0, 12);
    const evening = favouritesOf([], liked, NOW + 6 * 3_600_000).slice(0, 12);
    expect(morning.some((t) => t.id >= 140)).toBe(true);
    expect(morning.map((t) => t.id)).not.toEqual(evening.map((t) => t.id));
    // Older than three months: left out while there are enough newer likes.
    expect(favouritesOf([], liked, NOW).some((t) => t.id >= 100 + 91)).toBe(false);
  });
});
