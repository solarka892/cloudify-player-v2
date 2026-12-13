import { describe, expect, it } from "vitest";
import type { MixIntent, TrackFilter } from "@/api/ai";
import type { Track } from "@/api/types";
import { dayEnd, dayStart, type Found, pick } from "@/features/assistant/find";
import { intentOf } from "@/features/assistant/run";
import { fitOf, focusFrom, leftOutBy } from "@/features/selection/focus";
import type { Taste } from "@/features/selection/taste";

const track = (id: number, extra: Partial<Track> = {}): Track =>
  ({
    id,
    title: `Song ${id}`,
    user: { id: id * 10, username: `artist${id}` },
    genre: null,
    tags: [],
    durationMs: 180_000,
    fullDurationMs: 180_000,
    ...extra,
  }) as unknown as Track;

const filter = (extra: Partial<TrackFilter> = {}): TrackFilter => ({
  from: "likes",
  since: null,
  until: null,
  artist: null,
  genre: null,
  title: null,
  neverFinished: null,
  longerThan: null,
  shorterThan: null,
  limit: null,
  oldest: null,
  ...extra,
});

const at = (day: string, hour = 12) => dayStart(day) + hour * 3_600_000;

describe("finding tracks by a filter", () => {
  const likes: Found[] = [
    { track: track(1), at: at("2025-10-02") },
    { track: track(2, { genre: "Phonk" }), at: at("2025-09-30", 23) },
    { track: track(3), at: at("2025-09-15") },
    { track: track(4), at: at("2025-09-01", 0) },
    { track: track(5), at: at("2025-08-31", 23) },
    { track: track(6), at: null },
  ];

  it("takes a month with both of its edge days, and nothing around it", () => {
    const found = pick(filter({ since: "2025-09-01", until: "2025-09-30" }), likes, null);
    expect(found.map((t) => t.id)).toEqual([2, 3, 4]);
    expect(dayEnd("2025-09-30")).toBe(dayStart("2025-10-01"));
  });

  it("narrows by genre and artist, and cuts to a limit from either end", () => {
    expect(pick(filter({ genre: "phonk" }), likes, null).map((t) => t.id)).toEqual([2]);
    expect(pick(filter({ artist: "artist3" }), likes, null).map((t) => t.id)).toEqual([3]);
    expect(pick(filter({ limit: 2 }), likes, null).map((t) => t.id)).toEqual([1, 2]);
    expect(pick(filter({ limit: 2, oldest: true }), likes, null).map((t) => t.id)).toEqual([6, 5]);
  });

  it("knows what was never heard to the end", () => {
    const heard = { finished: 1, again: 0, late: 0 };
    const taste = {
      plays: 3,
      tracks: new Map([[1, heard]]),
      artists: new Map(),
    } as unknown as Taste;
    const found = pick(filter({ neverFinished: true, limit: 2 }), likes, taste);
    expect(found.map((t) => t.id)).toEqual([2, 3]);
  });
});

describe("the kind of music asked for", () => {
  it("leans to the genres asked for, under any spelling", () => {
    const focus = focusFrom({
      genres: ["lo-fi"],
      tags: [],
      only: true,
      language: null,
      tempo: null,
    });
    expect(focus).not.toBeNull();
    if (!focus) return;
    expect(fitOf(focus, track(1, { genre: "Lofi Hip Hop" })).genreHit).toBe(true);
    expect(fitOf(focus, track(2, { genre: "Techno" })).genreHit).toBe(false);
    expect(leftOutBy(focus)?.(track(2, { genre: "Techno" }))).toBe(true);
  });

  it("says nothing when nothing was said about the kind", () => {
    expect(
      focusFrom({ genres: [], tags: [], only: false, language: null, tempo: null }),
    ).toBeNull();
  });

  it("hands the simple controls to the selection, the tempo as hardness", () => {
    const mix: MixIntent = {
      hard: -0.4,
      dark: 0.8,
      activity: null,
      newness: null,
      genres: [],
      avoidGenres: ["techno", "house"],
      tags: ["breakup"],
      only: false,
      language: null,
      tempo: "slow",
      like: null,
      more: false,
      less: false,
      hideArtist: null,
      sources: {},
    };
    const intent = intentOf(mix);
    expect(intent.hard).toBeCloseTo(-0.7);
    expect(intent.hideGenre).toBe("techno");
    expect(intent.understood).toBe(true);
  });
});
