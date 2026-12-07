import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Track } from "@/api/types";
import { usePlayer } from "@/features/player/store";
import type { Pool } from "@/features/selection/engine";
import {
  type BaseInput,
  build,
  provide,
  start,
  useSelectionSession,
} from "@/features/selection/session";
import { skippedTracks } from "@/features/selection/skipped";

// The session's short memory against the real player store: what a heard-out
// track, an early skip and a heart while the selection plays leave behind.

vi.mock("@/api/player", async (original) => ({
  ...(await original<typeof import("@/api/player")>()),
  trackStation: async () => [],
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
});
