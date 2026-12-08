import { describe, expect, it } from "vitest";
import type { Track, User } from "@/api/types";
import { byDate, sortPeople, sortTracks } from "@/features/library/sort";

function user(id: number, username: string): User {
  return { id, username } as User;
}

function track(id: number, title: string, artist: string, seconds: number): Track {
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title,
    permalinkUrl: null,
    artworkUrl: null,
    durationMs: seconds * 1000,
    fullDurationMs: seconds * 1000,
    user: user(id, artist),
    genre: null,
    tags: [],
    description: null,
    createdAt: null,
    playbackCount: null,
    likesCount: null,
    repostsCount: null,
    commentCount: null,
    waveformUrl: null,
    access: {
      policy: "allow",
      monetization: "not-applicable",
      goPlus: false,
      preview: false,
      playable: true,
    },
    downloadable: false,
    license: null,
    labelName: null,
    purchaseUrl: null,
    purchaseTitle: null,
    private: false,
  };
}

const list = [
  track(1, "Яблоко", "Бета", 200),
  track(2, "apple", "alpha", 100),
  track(3, "Banana", "Бета", 300),
];
const ids = (tracks: readonly Track[]) => tracks.map((t) => t.id);

describe("sortTracks", () => {
  it("keeps the list as it came, or turns it round", () => {
    expect(sortTracks(list, "added")).toBe(list);
    expect(ids(sortTracks(list, "oldest"))).toEqual([3, 2, 1]);
  });

  it("sorts by title and by length without touching the list", () => {
    expect(ids(sortTracks(list, "title"))).toEqual([2, 3, 1]);
    expect(ids(sortTracks(list, "duration"))).toEqual([2, 1, 3]);
    expect(ids(list)).toEqual([1, 2, 3]);
  });

  it("keeps one artist's tracks together, by title inside", () => {
    expect(ids(sortTracks(list, "artist"))).toEqual([2, 3, 1]);
  });
});

describe("sortPeople", () => {
  it("sorts by name, or keeps the order", () => {
    const people = [user(1, "zed"), user(2, "Anna"), user(3, "bob")];
    expect(sortPeople(people, "name").map((p) => p.id)).toEqual([2, 3, 1]);
    expect(sortPeople(people, "added")).toBe(people);
  });
});

describe("byDate", () => {
  it("is true only for the orders by when things were added", () => {
    expect(byDate("added")).toBe(true);
    expect(byDate("oldest")).toBe(true);
    expect(byDate("title")).toBe(false);
  });
});
