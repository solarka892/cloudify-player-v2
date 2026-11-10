import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { KeptResume, ResumePart } from "@/api/resume";
import type { Track } from "@/api/types";
import { startOrder } from "@/features/player/queue";
import { type PlaceSave, type QueueSave, queueSave } from "@/features/player/resume";
import {
  forgetResume,
  HINT_MS,
  preloadResume,
  resumeWritten,
  startResume,
  useResume,
} from "@/features/player/resumeKeeper";
import { type QueueSource, usePlayer } from "@/features/player/store";
import { provide, useSelectionSession } from "@/features/selection/session";

// The keeper against a stand-in for the Rust file: what it reads at the start,
// what it writes as the player plays (in order), and what it forgets. The
// player is driven the way the audio engine drives it, positions a quarter of
// a second apart.

const disk = vi.hoisted(() => ({
  kept: { queue: null, place: null } as KeptResume,
  writes: [] as { part: ResumePart; save: Record<string, unknown> }[],
  forgets: 0,
  /** While set, a write waits for it: a slow disk. */
  hold: null as Promise<void> | null,
}));

vi.mock("@/api/resume", () => ({
  resumeRead: async () => JSON.parse(JSON.stringify(disk.kept)),
  resumeKeep: async (part: ResumePart, save: object) => {
    if (disk.hold) await disk.hold;
    const copy = JSON.parse(JSON.stringify(save));
    disk.writes.push({ part, save: copy });
    disk.kept = { ...disk.kept, [part]: copy };
  },
  resumeForget: async () => {
    disk.forgets += 1;
    disk.kept = { queue: null, place: null };
  },
}));

const USER = 42;
const LIKES: QueueSource = { kind: "likes" };

function track(id: number, seconds = 300): Track {
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `t${id}`,
    permalinkUrl: null,
    artworkUrl: null,
    durationMs: seconds * 1000,
    fullDurationMs: seconds * 1000,
    user: null,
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

const tracks = (...ids: number[]) => ids.map((id) => track(id));
const player = () => usePlayer.getState();

/** A queue as an earlier run would have left it on disk. */
function leftBehind(
  ids: number[],
  index: number,
  position: number,
  options: { user?: number; source?: QueueSource; selection?: unknown } = {},
): KeptResume {
  const order = startOrder(tracks(...ids), index, false);
  const save = queueSave(
    {
      ...order,
      heard: new Set(order.queue.slice(0, index + 1).map((e) => e.key)),
      source: options.source ?? LIKES,
      position,
    },
    options.user ?? USER,
    "left-behind",
    Date.UTC(2026, 10, 4, 22, 0),
    options.selection ?? null,
  );
  return JSON.parse(JSON.stringify({ queue: save, place: null }));
}

/** The engine playing from where the player is up to `to` seconds. */
function hear(to: number) {
  let at = player().position;
  while (at < to - 1e-9) {
    at = Math.min(to, at + 0.25);
    vi.advanceTimersByTime(250);
    player().report({ position: at });
  }
}

const parts = () => disk.writes.map((write) => write.part);
const lastPlace = () =>
  disk.writes.findLast((write) => write.part === "place")?.save as unknown as PlaceSave | undefined;
const lastQueue = () =>
  disk.writes.findLast((write) => write.part === "queue")?.save as unknown as QueueSave | undefined;

/** Starts the keeper the way the app does: the file read first, then the shell opens. */
async function open(user = USER) {
  await preloadResume();
  return startResume(user);
}

let stop: () => void = () => {};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 5, 9, 0));
  disk.kept = { queue: null, place: null };
  disk.writes = [];
  disk.forgets = 0;
  disk.hold = null;
  usePlayer.setState({ repeat: "off" });
});

afterEach(async () => {
  stop();
  stop = () => {};
  await resumeWritten();
  player().stop();
  useResume.setState({ hint: null, stopped: null });
  useSelectionSession.setState({ mood: "usual", picks: new Map(), base: null, steers: [] });
  vi.useRealTimers();
});

describe("picking up where the last run stopped", () => {
  it("brings the queue back paused where it stopped, before anything is drawn", async () => {
    disk.kept = leftBehind([1, 2, 3], 1, 221.4);
    await preloadResume();
    stop = startResume(USER);
    // Put back at once: no empty player first.
    const s = player();
    expect(s.queue.map((e) => e.track.id)).toEqual([1, 2, 3]);
    expect(s).toMatchObject({ index: 1, position: 221.4, startAt: 221.4, playing: false });
    expect(s.source).toEqual(LIKES);
    expect(s.duration).toBe(300);
    expect(useResume.getState()).toEqual({
      hint: 221.4,
      stopped: { trackId: 2, savedAt: Date.UTC(2026, 10, 4, 22, 0) },
    });
    // Nothing is written back just for having been read.
    await resumeWritten();
    expect(disk.writes).toEqual([]);
  });

  it("also brings it back when the file answers after the shell has opened", async () => {
    disk.kept = leftBehind([1, 2, 3], 2, 30);
    stop = startResume(USER);
    expect(player().index).toBe(-1);
    await vi.waitFor(() => expect(player().index).toBe(2));
    expect(player().position).toBe(30);
  });

  it("never brings another account's queue back, and leaves it for them", async () => {
    disk.kept = leftBehind([1, 2, 3], 1, 60, { user: 7 });
    stop = await open();
    await resumeWritten();
    expect(player().index).toBe(-1);
    expect(useResume.getState().hint).toBeNull();
    expect(disk.forgets).toBe(0);
  });

  it("forgets a save it cannot read back", async () => {
    const save = leftBehind([1, 2], 0, 60);
    disk.kept = { queue: { ...(save.queue as object), version: 0 }, place: null };
    stop = await open();
    await resumeWritten();
    expect(player().index).toBe(-1);
    expect(disk.forgets).toBe(1);
  });

  it("forgets a place whose queue file is gone or was not JSON", async () => {
    const save = leftBehind([1, 2], 0, 60);
    disk.kept = { queue: null, place: (save.queue as { place: unknown }).place };
    stop = await open();
    await resumeWritten();
    expect(player().index).toBe(-1);
    expect(disk.forgets).toBe(1);
  });

  it("puts nothing back over a queue that already plays, and keeps that one instead", async () => {
    disk.kept = leftBehind([1, 2, 3], 1, 60);
    await preloadResume();
    player().playQueue(tracks(8, 9), 0, { kind: "search", title: "кино" });
    stop = startResume(USER);
    await resumeWritten();
    expect(player().queue.map((e) => e.track.id)).toEqual([8, 9]);
    expect(parts()).toEqual(["queue"]);
    expect(lastQueue()?.source).toEqual({ kind: "search", title: "кино" });
  });

  it("asks for the sound only on play, from where it stopped", async () => {
    disk.kept = leftBehind([1, 2, 3], 1, 221.4);
    stop = await open();
    const loads = player().loadId;
    player().toggle();
    // The engine loads the track afresh at the kept second (the old stream link has expired).
    expect(player()).toMatchObject({ playing: true, startAt: 221.4, loadId: loads });
  });
});

describe("the hint «Продолжил с …»", () => {
  it("goes when play starts", async () => {
    disk.kept = leftBehind([1, 2], 0, 100);
    stop = await open();
    expect(useResume.getState().hint).toBe(100);
    player().toggle();
    expect(useResume.getState()).toEqual({ hint: null, stopped: null });
  });

  it("goes by itself after a few seconds; the stop it came back from stays until play", async () => {
    disk.kept = leftBehind([1, 2], 0, 100);
    stop = await open();
    vi.advanceTimersByTime(HINT_MS - 100);
    expect(useResume.getState().hint).toBe(100);
    vi.advanceTimersByTime(200);
    expect(useResume.getState().hint).toBeNull();
    expect(useResume.getState().stopped?.trackId).toBe(1);
  });

  it("goes when the track is sought", async () => {
    disk.kept = leftBehind([1, 2], 0, 100);
    stop = await open();
    player().seek(30);
    expect(useResume.getState().hint).toBeNull();
  });

  it("goes when another track is chosen", async () => {
    disk.kept = leftBehind([1, 2, 3], 0, 100);
    stop = await open();
    player().jump(player().queue[2]?.key ?? -1);
    expect(useResume.getState().hint).toBeNull();
  });

  it("is not shown for a track waiting at its very start", async () => {
    disk.kept = leftBehind([1, 2, 3], 0, 296);
    stop = await open();
    // All but over: the next one waits, from its start, with nothing to say.
    expect(player()).toMatchObject({ index: 1, position: 0 });
    expect(useResume.getState().hint).toBeNull();
  });
});

describe("keeping the place as the player plays", () => {
  it("writes the queue when it changes, and the place on changes and every few seconds — not on every tick", async () => {
    stop = await open();
    player().playQueue(tracks(1, 2, 3), 0, LIKES);
    await resumeWritten();
    expect(parts()).toEqual(["queue"]);
    const queueId = lastQueue()?.id;

    hear(4.5);
    await resumeWritten();
    expect(parts()).toEqual(["queue"]);

    hear(6);
    await resumeWritten();
    expect(parts()).toEqual(["queue", "place"]);
    // Taken when the write goes out, so it is the latest position there is.
    expect(lastPlace()).toMatchObject({ queueId, index: 0, position: 6 });

    hear(9);
    await resumeWritten();
    expect(parts()).toHaveLength(2);

    player().setPlaying(false);
    await resumeWritten();
    expect(lastPlace()).toMatchObject({ queueId, position: 9 });

    player().seek(120);
    await resumeWritten();
    expect(lastPlace()).toMatchObject({ queueId, position: 120 });

    player().next("skip");
    await resumeWritten();
    expect(lastPlace()).toMatchObject({ queueId, index: 1, position: 0, heard: [0, 1] });
    // The long queue itself was written once.
    expect(parts().filter((part) => part === "queue")).toHaveLength(1);
  });

  it("writes the queue again when it changes shape: shuffled, added to, reordered", async () => {
    stop = await open();
    player().playQueue(tracks(1, 2, 3, 4), 0, LIKES);
    await resumeWritten();
    player().toggleShuffle();
    await resumeWritten();
    const shuffled = lastQueue();
    // The list's own order, as places in the shuffled queue.
    expect(shuffled?.original?.map((place) => shuffled.tracks[place]?.id)).toEqual([1, 2, 3, 4]);
    player().playNext(track(9), LIKES);
    await resumeWritten();
    expect(lastQueue()?.added).toEqual([1]);
    expect(parts()).toEqual(["queue", "queue", "queue"]);
  });

  it("writes only the latest while a write is on its way", async () => {
    stop = await open();
    let release = () => {};
    disk.hold = new Promise((done) => {
      release = done;
    });
    player().playQueue(tracks(1, 2, 3), 0, LIKES);
    await Promise.resolve();
    player().seek(10);
    player().seek(20);
    player().seek(30);
    disk.hold = null;
    release();
    await resumeWritten();
    expect(parts()).toEqual(["queue", "place"]);
    expect(lastPlace()?.position).toBe(30);
  });

  it("keeps what it brought back, and goes on from it", async () => {
    disk.kept = leftBehind([1, 2, 3], 1, 221.4);
    stop = await open();
    player().seek(230);
    await resumeWritten();
    // The kept queue is not written again: the place refers to it.
    expect(parts()).toEqual(["place"]);
    expect(lastPlace()).toMatchObject({ queueId: "left-behind", index: 1, position: 230 });
  });

  it("forgets the queue when the player is stopped (signing out, another account)", async () => {
    stop = await open();
    player().playQueue(tracks(1, 2), 0, LIKES);
    await resumeWritten();
    player().stop();
    forgetResume();
    await resumeWritten();
    expect(disk.kept).toEqual({ queue: null, place: null });
    expect(disk.forgets).toBeGreaterThan(0);
  });

  it("a forget waits for a write still on its way, so nothing is left behind", async () => {
    stop = await open();
    let release = () => {};
    disk.hold = new Promise((done) => {
      release = done;
    });
    player().playQueue(tracks(1, 2), 0, LIKES);
    await Promise.resolve();
    stop();
    stop = () => {};
    forgetResume();
    disk.hold = null;
    release();
    await resumeWritten();
    expect(disk.kept).toEqual({ queue: null, place: null });
  });
});

describe("a queue from «Подборка»", () => {
  it("comes back in its mood, with where each track came from, and keeps refilling", async () => {
    disk.kept = leftBehind([1, 2, 3], 2, 40, {
      source: { kind: "selection" },
      selection: {
        mood: "fav",
        seed: 7,
        seeds: [],
        picks: [
          { id: 1, source: "likes", seed: null },
          { id: 3, source: "likes", seed: null },
        ],
      },
    });
    stop = await open();
    const session = useSelectionSession.getState();
    expect(session.mood).toBe("fav");
    expect([...session.picks.keys()]).toEqual([1, 3]);
    expect(player().options.refill).toBeTypeOf("function");

    // The library arrives: the reasons are worked out, and the end of the queue refills.
    provide({ likes: tracks(10, 11, 12, 13, 14), history: [], pools: [], taste: null });
    expect(useSelectionSession.getState().picks.get(3)?.facts).toContainEqual({ kind: "liked" });
    player().next("skip");
    expect(player().queue.length).toBeGreaterThan(3);
    expect(player().index).toBe(3);
    await resumeWritten();
    // The grown queue is kept with its new reasons.
    const save = lastQueue();
    expect(save?.source).toEqual({ kind: "selection" });
    expect(save?.selection).toMatchObject({ mood: "fav" });
  });
});
