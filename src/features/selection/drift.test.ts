// A long session after one like: does the selection keep mixing in the rest of
// the likes and other new music, or does it fold into the liked track's corner?
// It plays the first pick again and again, hearing each to the end.

import { describe, expect, it } from "vitest";
import type { Track } from "@/api/types";
import { type Pool, type SessionPlay, select } from "@/features/selection/engine";
import { learn, OUTCOME, type PlayRow } from "@/features/selection/taste";

const NOW = Date.UTC(2026, 11, 11, 16, 0, 0);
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

const GENRES = ["Phonk", "Ambient", "Rap", "House", "Rock"];
const range = (from: number, to: number, make: (id: number) => Track) =>
  Array.from({ length: to - from + 1 }, (_, i) => make(from + i));

// 300 likes, newest first, 40 artists, five genres.
const likes = range(1, 300, (id) => track(id, 1 + (id % 40), GENRES[id % 5] as string));
// The diary: the newest 40 likes heard out a few times in the last weeks, as
// someone who plays the selection a lot would have.
const diary: PlayRow[] = likes
  .slice(0, 40)
  .flatMap((t, i) =>
    [3, 9, 16].map(
      (d): PlayRow => [
        t.id,
        t.user?.id ?? null,
        NOW - (d + (i % 3)) * DAY,
        OUTCOME.finished,
        200,
        200,
        200,
        0,
      ],
    ),
  );
// The everyday radios: from two recent favourites, all kinds of music.
const radio = range(1001, 1120, (id) => track(id, 100 + (id % 30), GENRES[id % 5] as string));
// The liked track and what grows from it: its own radio and related list,
// a third of them by the same artist, all of its genre.
const liked = track(5000, 500, "Phonk");
const corner = range(5001, 5080, (id) => track(id, id % 3 === 0 ? 500 : 510 + (id % 15), "Phonk"));
const pools: Pool[] = [
  {
    source: "stations",
    seed: { track: likes[0] as Track, reason: "finished", at: null },
    tracks: radio.slice(0, 60),
  },
  {
    source: "related",
    seed: { track: likes[1] as Track, reason: "finished", at: null },
    tracks: radio.slice(60),
  },
  {
    source: "stations",
    seed: { track: liked, reason: "liked", at: NOW },
    tracks: corner.slice(0, 50),
  },
  { source: "related", seed: { track: liked, reason: "liked", at: NOW }, tracks: corner.slice(50) },
];

const LONG = 40;

/** Plays the first pick `LONG` times, each heard to the end, three and a half minutes apart. */
function run(seed: number): Track[] {
  const played: Track[] = [liked];
  const session: SessionPlay[] = [{ track: liked, how: "liked", from: null, at: NOW }];
  const rows = [...diary];
  for (let i = 0; i < LONG; i++) {
    const now = NOW + (i + 1) * 3.5 * MIN;
    const pick = select({
      likes: [liked, ...likes],
      history: [],
      pools,
      taste: learn(rows, now),
      session,
      skipped: new Set(),
      exclude: new Set(played.map((t) => t.id)),
      before: played.slice(-12),
      mood: "usual",
      seed,
      now,
    }).picks[0];
    if (!pick) break;
    played.push(pick.track);
    session.push({
      track: pick.track,
      how: "finished",
      from: pick.seed?.track.id ?? null,
      at: now,
    });
    rows.unshift([
      pick.track.id,
      pick.track.user?.id ?? null,
      now,
      OUTCOME.finished,
      200,
      200,
      200,
      0,
    ]);
  }
  return played.slice(1);
}

const cornerIds = new Set([liked.id, ...corner.map((t) => t.id)]);
const likeIds = new Map(likes.map((t, i) => [t.id, i]));

function measure() {
  let all = 0;
  let inCorner = 0;
  let phonk = 0;
  let fav = 0;
  let oldFav = 0;
  let otherNew = 0;
  for (let seed = 0; seed < 20; seed++) {
    for (const t of run(seed)) {
      all += 1;
      if (cornerIds.has(t.id)) inCorner += 1;
      if (t.genre === "Phonk") phonk += 1;
      const at = likeIds.get(t.id);
      if (at !== undefined) {
        fav += 1;
        if (at >= 100) oldFav += 1;
      } else if (!cornerIds.has(t.id)) otherNew += 1;
    }
  }
  return {
    corner: inCorner / all,
    phonk: phonk / all,
    otherNew: otherNew / all,
    /** Of the likes played, the share from beyond the newest hundred (two thirds of the list). */
    oldLikes: oldFav / fav,
  };
}

// Measured 2026-12-11. Before: 100% Phonk after the like, 1% of the likes played
// from beyond the newest hundred, and the new side all but gone (rebuilt after
// every track, the mix started over with the familiar side each time).
// After: Phonk 45% (20% with no like), the old likes 68%, new music 30% — half
// of it from elsewhere than the liked track's radio. Then the default became two
// new in three, as «Моя волна» (2026-12-11): new music 62%, the liked track's
// radio at most a quarter of it all, old likes 64%.
describe("a long session after one like", () => {
  const m = measure();
  console.log(JSON.stringify(m));

  it("brings more of what was liked, not only it", () => {
    expect(m.phonk).toBeGreaterThan(0.3);
    expect(m.phonk).toBeLessThanOrEqual(0.55);
  });

  it("keeps mixing in new music from beyond the liked track's radio", () => {
    expect(m.corner + m.otherNew).toBeGreaterThan(0.5);
    expect(m.otherNew).toBeGreaterThan(0.3);
    expect(m.corner).toBeLessThanOrEqual(0.25);
  });

  it("plays the whole like list, not only the newest likes", () => {
    expect(m.oldLikes).toBeGreaterThan(0.5);
  });
});
