import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Heard } from "@/api/connect";
import type { Track } from "@/api/types";
import { useDiscord, useLastfm } from "@/features/connect/store";
import { startConnectWatcher } from "@/features/connect/watch";
import { usePlayer } from "@/features/player/store";

// The player is driven the way the audio engine drives it; Last.fm's and
// Discord's commands are stood in for, and what they were told is the answer.

const told = vi.hoisted(() => ({ calls: [] as unknown[][] }));

vi.mock("@/api/connect", () => ({
  lastfmStatus: async () => ({
    hasKeys: true,
    connected: true,
    user: "u",
    waiting: false,
    queued: 0,
  }),
  lastfmNowPlaying: async (heard: Heard) => {
    told.calls.push(["now", heard.artist, heard.title, heard.seconds]);
  },
  lastfmScrobble: async (heard: Heard, at: number) => {
    told.calls.push(["scrobble", heard.title, at]);
  },
  discordSet: async (args: { appId: string; title: string; start: number; end: number }) => {
    told.calls.push(["discord", args.appId, args.title, args.end - args.start]);
    return true;
  },
  discordClear: async () => {
    told.calls.push(["clear"]);
  },
}));

function track(id: number, seconds = 200): Track {
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `Вязки ${id}`,
    permalinkUrl: null,
    artworkUrl: null,
    durationMs: seconds * 1000,
    fullDurationMs: seconds * 1000,
    user: { id: 1, urn: "soundcloud:users:1", username: "Баста" } as Track["user"],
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

const player = () => usePlayer.getState();
let now = 0;
let stop: () => void = () => {};

function hear(to: number) {
  let at = player().position;
  while (at < to - 1e-9) {
    at = Math.min(to, at + 0.25);
    now += 250;
    player().report({ position: at });
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

beforeEach(async () => {
  told.calls = [];
  now = 1_000_000_000;
  usePlayer.setState({ repeat: "off" });
  await useLastfm.getState().refresh();
  stop = startConnectWatcher(() => now);
});

afterEach(() => {
  stop();
  player().stop();
  useDiscord.getState().setOn(false);
  useDiscord.getState().setAppId("");
});

describe("Last.fm's scrobbles", () => {
  it("says what plays at the first sound, and writes it once half was heard", async () => {
    player().playQueue([track(1, 200)], 0, { kind: "likes" });
    hear(5);
    await settle();
    expect(told.calls).toEqual([["now", "Баста", "Вязки 1", 200]]);
    hear(99);
    await settle();
    expect(told.calls.filter((call) => call[0] === "scrobble")).toEqual([]);
    hear(101);
    await settle();
    expect(told.calls.filter((call) => call[0] === "scrobble")).toEqual([
      ["scrobble", "Вязки 1", 1_000_000],
    ]);
    // Never twice for one play.
    hear(150);
    await settle();
    expect(told.calls.filter((call) => call[0] === "scrobble")).toHaveLength(1);
  });

  it("counts four minutes for a long track, and nothing for one under 30 seconds", async () => {
    player().playQueue([track(1, 1000), track(2, 20)], 0, { kind: "likes" });
    hear(239);
    await settle();
    expect(told.calls.filter((call) => call[0] === "scrobble")).toEqual([]);
    hear(241);
    await settle();
    expect(told.calls.filter((call) => call[0] === "scrobble")).toHaveLength(1);
    player().next("skip");
    hear(20);
    await settle();
    expect(told.calls.filter((call) => call[0] === "scrobble")).toHaveLength(1);
  });

  it("does not count a seek as listening", async () => {
    player().playQueue([track(1, 200)], 0, { kind: "likes" });
    hear(5);
    player().report({ position: 150 });
    hear(160);
    await settle();
    expect(told.calls.filter((call) => call[0] === "scrobble")).toEqual([]);
  });
});

describe("the Discord status", () => {
  it("shows nothing while it is off, the track while it plays, and goes when it stops", async () => {
    player().playQueue([track(1, 200)], 0, { kind: "likes" });
    hear(5);
    await settle();
    expect(told.calls.filter((call) => call[0] === "discord")).toEqual([]);
    useDiscord.getState().setAppId("123");
    useDiscord.getState().setOn(true);
    hear(6);
    await settle();
    expect(told.calls.filter((call) => call[0] === "discord")).toEqual([
      ["discord", "123", "Вязки 1", 200],
    ]);
    player().setPlaying(false);
    await settle();
    expect(told.calls.at(-1)).toEqual(["clear"]);
  });
});
