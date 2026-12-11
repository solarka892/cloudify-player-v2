import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Track } from "@/api/types";
import { usePlayer } from "@/features/player/store";
import { artistNames, DEFAULT_SETTINGS, nameKey, type Pool } from "@/features/selection/engine";
import { useHidden } from "@/features/selection/hidden";
import {
  type BaseInput,
  build,
  provide,
  start,
  startFrom,
  takeBack,
  useSelectionSession,
} from "@/features/selection/session";
import { useSelectionSettings } from "@/features/selection/settings";
import { skippedTracks } from "@/features/selection/skipped";

// The session's short memory against the real player store: what a heard-out
// track, an early skip and a heart while the selection plays leave behind.

// A track's own radio: the other artist's tracks, 201 and on, for anything above 200.
const own = (id: number) =>
  id > 200 ? Array.from({ length: 12 }, (_, i) => track(201 + i, 90)) : [];
vi.mock("@/api/player", async (original) => ({
  ...(await original<typeof import("@/api/player")>()),
  trackStation: async (id: number) => own(id),
  relatedTracks: async () => [],
}));
vi.mock("@/features/diary/record", () => ({
  noteMore: () => {},
  takeBackRejected: () => {},
}));

function track(id: number, artist: number): Track {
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

const likes = Array.from({ length: 30 }, (_, i) => track(i + 1, (i % 6) + 1));
const radio = Array.from({ length: 30 }, (_, i) => track(101 + i, (i % 10) + 20));
const pools: Pool[] = [{ source: "stations", tracks: radio }];
const base: BaseInput = { likes, history: [], pools, taste: null };

const playing = () => {
  const s = usePlayer.getState();
  return s.queue[s.index]?.track ?? null;
};
/** Plays the queue until the playing track is one from `side`. */
function playUntil(fits: (t: Track) => boolean) {
  for (let i = 0; i < 10 && !fits(playing() as Track); i++) usePlayer.getState().next("ended");
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  // The first version's mix (two likes, one new): these tests were written for it.
  useSelectionSettings.getState().put({ ...DEFAULT_SETTINGS, novelty: 4 });
  useSelectionSession.setState({
    mood: "usual",
    seed: 7,
    steers: [],
    heard: [],
    extra: new Map(),
    picks: new Map(),
    places: null,
    base: null,
  });
  provide(base);
  const selection = build({});
  if (!selection) throw new Error("the selection should build");
  start(selection);
});

describe("the session's short memory", () => {
  it("a track heard to the end is remembered, and what comes next is picked again", async () => {
    const first = playing() as Track;
    const before = usePlayer
      .getState()
      .queue.slice(2, 8)
      .map((e) => e.track.id);
    usePlayer.getState().next("ended");
    await settle();
    const heard = useSelectionSession.getState().heard;
    expect(heard).toHaveLength(1);
    expect(heard[0]).toMatchObject({ track: first, how: "finished" });
    // Its artist and its like lean now: the queue after the playing track changed.
    const after = usePlayer
      .getState()
      .queue.slice(2, 8)
      .map((e) => e.track.id);
    expect(after).not.toEqual(before);
  });

  it("an early skip bans a stranger from the selection, but only rests a favourite", async () => {
    playUntil((t) => t.id <= 30);
    const favourite = playing() as Track;
    usePlayer.getState().next("skip");
    await settle();
    expect(skippedTracks().has(favourite.id)).toBe(false);
    playUntil((t) => t.id > 100);
    const stranger = playing() as Track;
    usePlayer.getState().next("skip");
    await settle();
    expect(skippedTracks().has(stranger.id)).toBe(true);
  });

  it("a heart on the playing track leans the session towards it at once", async () => {
    playUntil((t) => t.id > 100);
    const hearted = playing() as Track;
    provide({ ...base, likes: [hearted, ...likes] });
    await settle();
    expect(useSelectionSession.getState().heard).toContainEqual(
      expect.objectContaining({ track: hearted, how: "liked" }),
    );
    // Taken off again: the session forgets it.
    provide({ ...base, likes });
    expect(useSelectionSession.getState().heard.some((p) => p.how === "liked")).toBe(false);
  });

  it("a heart leaves the next four where they are and replans after them, as «Моя волна»", async () => {
    playUntil((t) => t.id > 100);
    const hearted = playing() as Track;
    const ahead = () =>
      usePlayer
        .getState()
        .queue.slice(usePlayer.getState().index + 1)
        .map((e) => e.track.id);
    const before = ahead();
    provide({ ...base, likes: [hearted, ...likes] });
    await settle();
    expect(ahead().slice(0, 4)).toEqual(before.slice(0, 4));
  });
});

describe("«подборка по треку»", () => {
  const seedTrack = () => track(250, 3);

  it("plays the track first, names it, and leans what follows towards it", async () => {
    const from = seedTrack();
    expect(startFrom(from)).toBe(true);
    const player = usePlayer.getState();
    expect(playing()?.id).toBe(from.id);
    expect(player.source).toEqual({ kind: "selection", title: from.title });
    // Its artist (3) comes sooner than in the plain selection.
    const ahead = player.queue.slice(1, 6).map((e) => e.track.user?.id);
    expect(ahead).toContain(3);
    // Its radio joins once it answers, and its tracks come early.
    await settle();
    await settle();
    const soon = usePlayer
      .getState()
      .queue.slice(1, 13)
      .map((e) => e.track.id);
    expect(soon.some((id) => id > 200)).toBe(true);
  });

  it("a new start replaces the older one, and taking it back lets go of its radio", async () => {
    startFrom(seedTrack());
    await settle();
    const second = track(260, 4);
    startFrom(second);
    await settle();
    const s = useSelectionSession.getState();
    expect(s.steers.filter((p) => p.kind === "from").map((p) => p.track.id)).toEqual([260]);
    expect(s.extra.has(250)).toBe(false);
    const press = s.steers.find((p) => p.kind === "from");
    if (!press) throw new Error("the start should stand");
    takeBack(press);
    expect(useSelectionSession.getState().steers.some((p) => p.kind === "from")).toBe(false);
    expect(useSelectionSession.getState().extra.has(260)).toBe(false);
  });

  it("the plain selection lets go of a start from a track", () => {
    startFrom(seedTrack());
    const selection = build({});
    if (!selection) throw new Error("the selection should build");
    start(selection);
    expect(useSelectionSession.getState().steers.some((p) => p.kind === "from")).toBe(false);
    expect(usePlayer.getState().source).toEqual({ kind: "selection" });
  });
});

describe("left out for today", () => {
  it("an artist hidden for today leaves what comes next at once, and comes back when let go", () => {
    const one = { kind: "artist" as const, id: 2, name: "a2", until: Date.now() + 60_000 };
    useHidden.getState().hide(one);
    const ahead = () =>
      usePlayer
        .getState()
        .queue.slice(usePlayer.getState().index + 1)
        .map((e) => e.track.user?.id);
    expect(ahead()).not.toContain(2);
    // A re-upload that names the artist in its title is left out too.
    expect(
      artistNames({ ...track(900, 50), title: "a9, A2 - song (slowed)" }).includes(nameKey("a2")),
    ).toBe(true);
    useHidden.getState().show(one);
    expect(ahead()).toContain(2);
  });
});
