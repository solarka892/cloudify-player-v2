// The selection and the prints: where the app hears tracks with its small
// neural network, how alike they sound leans the mix, names a track in the
// «почему» line and tells one recording uploaded twice. Without hearing,
// nothing changes. Positions only, not exact numbers: the constants will be tuned.

import { describe, expect, it } from "vitest";
import type { SoundAlike, SoundProfile } from "@/api/sound";
import type { Track } from "@/api/types";
import {
  explainer,
  type Pool,
  type SelectionInput,
  type SessionPlay,
  select,
  sessionAlikeRequest,
  tracksOf,
} from "@/features/selection/engine";
import { SOUND_PLAYS } from "@/features/selection/sound";
import { learn, OUTCOME, type PlayRow } from "@/features/selection/taste";

const NOW = Date.UTC(2026, 11, 11, 16, 0, 0);
const DAY = 86_400_000;

function track(id: number, artist: number, genre = ""): Track {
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
const ids = (tracks: readonly Track[]) => tracks.map((t) => t.id);

const likes = range(1, 40, (id) => track(id, (id % 8) + 1));
const radio = range(101, 160, (id) => track(id, 20 + (id % 10)));
const pools: Pool[] = [{ source: "stations", tracks: radio }];

/** Forty tracks heard to the end elsewhere: enough for what was learned to have its say. */
const background: PlayRow[] = Array.from({ length: 40 }, (_, i) => [
  5000 + i,
  99,
  NOW - (20 + (i % 40)) * DAY,
  OUTCOME.finished,
  200,
  200,
  200,
  0,
]);

function input(patch: Partial<SelectionInput> = {}): SelectionInput {
  return {
    likes,
    history: [],
    pools,
    taste: learn(background, NOW),
    skipped: new Set(),
    mood: "usual",
    seed: 11,
    now: NOW,
    ...patch,
  };
}

/** Where a track lands on average over many seeds (past the end when missing). */
function averagePlace(make: (seed: number) => SelectionInput, id: number): number {
  let sum = 0;
  for (let seed = 0; seed < 60; seed++) {
    const queue = tracksOf(select(make(seed)));
    const at = queue.findIndex((t) => t.id === id);
    sum += at < 0 ? queue.length : at;
  }
  return sum / 60;
}

/**
 * A hand-made answer about the likes: they all sound about as alike to the
 * kept tracks, but for the ones given here.
 */
function answer(
  special: Record<number, { kept: number; left?: number; like?: number }>,
  kept = 10,
  left = 5,
  of: readonly Track[] = likes,
): SoundAlike {
  return {
    kept,
    left,
    tracks: of.map((t) => {
      const own = special[t.id];
      return {
        trackId: t.id,
        kept: own?.kept ?? 0.5 + 0.01 * (t.id % 5),
        left: own?.left ?? 0.2,
        like: own?.like ?? null,
        likeness: own?.kept ?? null,
      };
    }),
  };
}

const profile = (energy: number, brightness: number, bpm: number): SoundProfile => ({
  lufs: -10,
  peakDb: -1,
  bpm,
  bpmConfidence: 0.8,
  energy,
  brightness,
  seconds: 30,
});

describe("without hearing nothing changes", () => {
  it("gives the same queue with no answers, empty answers or none at all", () => {
    const empty: SoundAlike = { kept: 0, left: 0, tracks: [] };
    for (const taste of [null, learn(background, NOW)]) {
      for (let seed = 0; seed < 20; seed++) {
        const plain = select(input({ taste, seed }));
        const quiet = select(
          input({ taste, seed, alike: empty, sessionAlike: empty, twins: new Map() }),
        );
        const nulls = select(input({ taste, seed, alike: null, sessionAlike: null }));
        expect(ids(tracksOf(quiet))).toEqual(ids(tracksOf(plain)));
        expect(ids(tracksOf(nulls))).toEqual(ids(tracksOf(plain)));
        expect(quiet.picks.map((p) => p.facts)).toEqual(plain.picks.map((p) => p.facts));
      }
    }
  });

  it("an answer changes nothing on a cold start: there is nothing learned to lean on", () => {
    const loud = answer({ 9: { kept: 0.95, like: 3 } });
    for (let seed = 0; seed < 20; seed++) {
      const plain = select(input({ taste: null, seed }));
      const heard = select(input({ taste: null, seed, alike: loud }));
      expect(ids(tracksOf(heard))).toEqual(ids(tracksOf(plain)));
      expect(heard.picks.map((p) => p.facts)).toEqual(plain.picks.map((p) => p.facts));
    }
  });

  it("an answer with too few kept prints does not lean", () => {
    const few = answer({ 9: { kept: 0.95 } }, SOUND_PLAYS - 1);
    const plain = select(input());
    expect(ids(tracksOf(select(input({ alike: few }))))).toEqual(ids(tracksOf(plain)));
  });
});

describe("the long memory leans by prints", () => {
  it("a familiar track that sounds like the kept ones comes sooner, like the left ones later", () => {
    const plain = averagePlace((seed) => input({ seed }), 9);
    const alike = averagePlace(
      (seed) => input({ seed, alike: answer({ 9: { kept: 0.95, left: 0.1 } }) }),
      9,
    );
    const unlike = averagePlace(
      (seed) => input({ seed, alike: answer({ 9: { kept: 0.3, left: 0.9 } }) }),
      9,
    );
    expect(alike).toBeLessThan(plain);
    expect(unlike).toBeGreaterThan(plain);
  });

  it("a track without a print still leans by the three numbers", () => {
    // Every background track sounds loud and bright; track 12 does too, and has no print.
    const sounds = new Map<number, SoundProfile>();
    for (let i = 0; i < 40; i++) sounds.set(5000 + i, profile(0.85, 0.75, 130));
    const withSound = new Map(sounds).set(12, profile(0.85, 0.75, 130));
    const prints = answer(
      {},
      10,
      5,
      likes.filter((t) => t.id !== 12),
    );
    const measured = averagePlace((seed) => input({ seed, alike: prints, sounds: withSound }), 12);
    const unmeasured = averagePlace((seed) => input({ seed, alike: prints, sounds }), 12);
    expect(measured).toBeLessThan(unmeasured);
  });

  it("a track with both a print and the three numbers leans by both", () => {
    // Every background track is loud and bright, and track 9's print says "like the kept ones".
    const kept = new Map<number, SoundProfile>();
    for (let i = 0; i < 40; i++) kept.set(5000 + i, profile(0.85, 0.75, 130));
    const prints = answer({ 9: { kept: 0.95, left: 0.1 } });
    const place = (numbers: SoundProfile | null) =>
      averagePlace(
        (seed) =>
          input({ seed, alike: prints, sounds: numbers ? new Map(kept).set(9, numbers) : kept }),
        9,
      );
    const agree = place(profile(0.85, 0.75, 130));
    const printAlone = place(null);
    const disagree = place(profile(0.15, 0.15, 70));
    // The numbers are heard beside the print: agreeing brings it sooner, disagreeing pulls it back.
    expect(agree).toBeLessThan(printAlone);
    expect(disagree).toBeGreaterThan(printAlone);
  });

  it("says which kept track it sounds like, and never names the track itself", () => {
    const heard = answer({
      9: { kept: 0.95, left: 0.1, like: 3 },
      10: { kept: 0.95, left: 0.1, like: 10 },
      11: { kept: 0.95, left: 0.1, like: 777_777 },
    });
    const picks = select(input({ alike: heard })).picks;
    const factsOf = (id: number) => picks.find((p) => p.track.id === id)?.facts ?? [];
    expect(factsOf(9)).toContainEqual({ kind: "soundsLike", track: likes[2] });
    // Itself, or a track the explainer cannot name: not said.
    expect(factsOf(10).some((f) => f.kind === "soundsLike")).toBe(false);
    expect(factsOf(11).some((f) => f.kind === "soundsLike")).toBe(false);
    // A usual candidate leans too little to say so.
    expect(factsOf(20).some((f) => f.kind === "soundsLike")).toBe(false);
  });

  it("does not say a track sounds like another upload of itself", () => {
    const heard = answer({ 9: { kept: 0.95, left: 0.1, like: 3 } });
    const nine = likes.find((t) => t.id === 9);
    if (!nine) throw new Error("the likes have no track 9");
    // Asked of the explainer itself: twins never both play, so a queue may not hold track 9.
    const said = (twins?: ReadonlyMap<number, number>) =>
      explainer(input({ alike: heard, twins }))({ track: nine, source: "likes", seed: null }).some(
        (f) => f.kind === "soundsLike",
      );
    expect(said()).toBe(true);
    // The app heard that 3 and 9 are one recording: naming 3 would name the song itself.
    const oneRecording = new Map([
      [3, 3],
      [9, 3],
    ]);
    expect(said(oneRecording)).toBe(false);
  });
});

describe("the session leans by prints", () => {
  const heardNow: SessionPlay[] = [
    { track: track(90, 60), how: "liked", from: null, at: NOW },
    { track: track(91, 61), how: "finished", from: null, at: NOW },
  ];

  it("builds its request from the engine's own fading numbers", () => {
    const request = sessionAlikeRequest(
      [{ kind: "skip", track: track(92, 62), from: null, at: NOW - 5 * 60_000 }],
      heardNow,
      NOW,
      new Set(),
    );
    expect(request.kept.map((k) => k.trackId)).toEqual([90, 91]);
    expect(request.kept[0]?.weight).toBeGreaterThan(request.kept[1]?.weight ?? 0);
    expect(request.left.map((l) => l.trackId)).toEqual([92]);
    expect(request.left[0]?.weight).toBeGreaterThan(0);
    // Long faded: nothing to ask.
    expect(sessionAlikeRequest([], heardNow, NOW + 10 * 3_600_000, new Set())).toEqual({
      kept: [],
      left: [],
    });
  });

  it("a new track that sounds like what this session kept comes sooner", () => {
    const session = answer({ 125: { kept: 0.95, left: 0.1 } }, 2, 0, radio);
    const newPlace = (make: (seed: number) => SelectionInput) => {
      let sum = 0;
      for (let seed = 0; seed < 60; seed++) {
        const news = select(make(seed)).picks.filter((p) => p.source === "stations");
        const at = news.findIndex((p) => p.track.id === 125);
        sum += at < 0 ? news.length : at;
      }
      return sum / 60;
    };
    const plain = newPlace((seed) => input({ seed, session: heardNow }));
    const alike = newPlace((seed) => input({ seed, session: heardNow, sessionAlike: session }));
    expect(alike).toBeLessThan(plain);
  });
});

describe("twins: one recording uploaded twice is one song", () => {
  it("never plays both uploads of one recording in a queue", () => {
    const twins = new Map([
      [1, 7],
      [2, 7],
    ]);
    for (const taste of [null, learn(background, NOW)]) {
      for (let seed = 0; seed < 20; seed++) {
        const queue = ids(tracksOf(select(input({ taste, seed, twins }))));
        expect(queue.filter((id) => id === 1 || id === 2)).toHaveLength(1);
      }
    }
  });

  it("does not offer a twin of a like as new", () => {
    const twins = new Map([
      [3, 4],
      [101, 4],
    ]);
    const queue = ids(tracksOf(select(input({ twins }))));
    expect(queue).not.toContain(101);
    expect(queue).toContain(102);
    expect(ids(tracksOf(select(input())))).toContain(101);
  });
});
