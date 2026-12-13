// How hard one action pulls the selection. A single skip, like or «больше
// такого» should tilt what comes next, not take it over; the same signal
// again and again should. See docs/selection-feedback.md.

import { describe, expect, it } from "vitest";
import type { Track } from "@/api/types";
import {
  type Pool,
  type SelectionInput,
  type SessionPlay,
  type Steer,
  select,
  tracksOf,
} from "@/features/selection/engine";
import { learn, OUTCOME, type PlayRow } from "@/features/selection/taste";

const NOW = Date.UTC(2026, 11, 9, 16, 0, 0);
const DAY = 86_400_000;
const MIN = 60_000;

function track(id: number, artist: number, genre: string): Track {
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `t${id}`,
    permalinkUrl: null,
    artworkUrl: null,
    durationMs: 200_000,
    fullDurationMs: 200_000,
    user: {
      id: artist,
      urn: `soundcloud:users:${artist}`,
      username: `a${artist}`,
      fullName: null,
      permalinkUrl: null,
      avatarUrl: null,
      bannerUrl: null,
      description: null,
      city: null,
      countryCode: null,
      followersCount: null,
      followingsCount: null,
      trackCount: null,
      playlistCount: null,
      likesCount: null,
      verified: false,
    },
    genre,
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

const range = (from: number, to: number, make: (id: number) => Track) =>
  Array.from({ length: to - from + 1 }, (_, i) => make(from + i));

// Likes: forty tracks, eight artists, half Phonk and half Ambient.
const likes = range(1, 40, (id) => track(id, (id % 8) + 1, id % 2 ? "Phonk" : "Ambient"));
// The radio: sixty strangers, twelve artists, half Phonk and half Ambient.
const radio = range(101, 160, (id) => track(id, 20 + (id % 12), id % 2 ? "Phonk" : "Ambient"));
const pools: Pool[] = [{ source: "stations", tracks: radio }];

const background: PlayRow[] = Array.from({ length: 60 }, (_, i) => [
  5000 + i,
  99,
  NOW - (20 + (i % 40)) * DAY,
  OUTCOME.finished,
  200,
  200,
  200,
  0,
]);

function input(seed: number, patch: Partial<SelectionInput>): SelectionInput {
  return {
    likes,
    history: [],
    pools,
    taste: learn(background, NOW),
    skipped: new Set(),
    mood: "usual",
    seed,
    now: NOW,
    ...patch,
  };
}

const SEEDS = 40;
const AHEAD = 12;

/** The share of the next twelve tracks that `like` says yes to, over many seeds. */
function share(patch: Partial<SelectionInput>, like: (track: Track) => boolean): number {
  let hit = 0;
  let all = 0;
  for (let seed = 0; seed < SEEDS; seed++) {
    const next = tracksOf(select(input(seed, patch))).slice(0, AHEAD);
    hit += next.filter(like).length;
    all += next.length;
  }
  return hit / all;
}

const phonk = (t: Track) => t.genre === "Phonk";
const pressedOn = radio[0] as Track; // id 101: Phonk, artist 25
const byArtist = (artist: number) => (t: Track) => t.user?.id === artist;

const more = (at = NOW): Steer => ({ kind: "more", track: pressedOn, from: null, at });
const skip = (t: Track, at = NOW): Steer => ({ kind: "skip", track: t, from: null, at });
const liked = (t: Track, at = NOW): SessionPlay => ({ track: t, how: "liked", from: null, at });

describe("one action tilts, it does not take over", () => {
  // Half the tracks on offer are Phonk; the pressed one is too.
  const plain = share({}, phonk);

  it("one «больше такого» or one like brings more of it, not only it", () => {
    for (const patch of [{ steers: [more()] }, { session: [liked(pressedOn)] }]) {
      const after = share(patch, phonk);
      expect(after).toBeGreaterThan(plain + 0.1);
      expect(after).toBeLessThan(plain + 0.25);
    }
  });

  it("the same said several times does turn it", () => {
    const three = [101, 103, 105].map((id) => ({ ...more(), track: radio[id - 101] as Track }));
    expect(share({ steers: three }, phonk)).toBeGreaterThan(share({ steers: [more()] }, phonk));
  });

  it("one skip moves it a little; a row of skips moves it a lot", () => {
    const one = share({ steers: [skip(pressedOn)] }, phonk);
    expect(one).toBeLessThan(plain);
    expect(one).toBeGreaterThan(plain - 0.1);
    const row = [101, 103, 105].map((id) => skip(radio[id - 101] as Track));
    expect(share({ steers: row }, phonk)).toBeLessThan(one - 0.08);
  });

  it("a skip is «не сейчас»: it is almost gone in half an hour", () => {
    const old = share({ steers: [skip(pressedOn, NOW - 30 * MIN)] }, phonk);
    expect(Math.abs(old - plain)).toBeLessThan(0.03);
  });

  it("skipping a track you like says nothing against its artist or genre", () => {
    const mine = likes[0] as Track; // Phonk, artist 2
    expect(share({ steers: [skip(mine)] }, byArtist(2))).toBeCloseTo(share({}, byArtist(2)), 2);
    expect(share({ steers: [skip(mine)] }, phonk)).toBeCloseTo(plain, 2);
  });

  it("«больше такого» still lets other artists play", () => {
    expect(share({ steers: [more()] }, byArtist(25))).toBeLessThanOrEqual(2 / AHEAD);
  });
});
