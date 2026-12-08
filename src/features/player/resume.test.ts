import { describe, expect, it } from "vitest";
import type { Track, User } from "@/api/types";
import {
  insertNext,
  type QueueEntry,
  type QueueOrder,
  shuffleOff,
  shuffleOn,
  startOrder,
} from "@/features/player/queue";
import {
  placeSave,
  queueOf,
  queueSave,
  RESUME_VERSION,
  type Resumable,
  restoredFrom,
} from "@/features/player/resume";
import type { QueueSource } from "@/features/player/store";

// What is kept of the player and what comes back from it, through JSON as the
// file holds it.

const USER = 42;

function artist(id: number): User {
  return {
    id,
    urn: `soundcloud:users:${id}`,
    username: `artist ${id}`,
    fullName: null,
    permalinkUrl: null,
    avatarUrl: null,
    bannerUrl: null,
    description: "A long story about the artist, never shown in the player.",
    city: null,
    countryCode: null,
    followersCount: null,
    followingsCount: null,
    trackCount: null,
    playlistCount: null,
    likesCount: null,
    verified: false,
  };
}

function track(id: number, seconds = 200): Track {
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `t${id}`,
    permalinkUrl: null,
    artworkUrl: null,
    durationMs: seconds * 1000,
    fullDurationMs: seconds * 1000,
    user: artist(id * 10),
    genre: null,
    tags: [],
    description: "Pages of liner notes.",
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
const LIKES: QueueSource = { kind: "likes" };

/** The player holding `order`, at `position`, everything up to the playing entry heard. */
function holding(order: QueueOrder, position = 0, source: QueueSource | null = LIKES): Resumable {
  return {
    ...order,
    heard: new Set(order.queue.slice(0, order.index + 1).map((e) => e.key)),
    source,
    position,
  };
}

/** What the file would hold after writing the queue (and maybe a place since), read back. */
function kept(queue: object | null, place: object | null = null) {
  return JSON.parse(JSON.stringify({ queue, place })) as { queue: unknown; place: unknown };
}

const ids = (entries: readonly QueueEntry[] | null) => entries?.map((e) => e.track.id) ?? null;

describe("keeping the player for the next run", () => {
  it("brings a queue back as it was: its tracks, where it came from, the playing one and where in it", () => {
    const long = [1, 2, 3, 4].map((id) => track(id, 300));
    const state = holding(startOrder(long, 2, false), 221.43, {
      kind: "playlist",
      title: "Ночь",
      id: 7,
    });
    const back = restoredFrom(kept(queueSave(state, USER, "q", 1_000)), USER);
    expect(back).toMatchObject({
      id: "q",
      index: 2,
      position: 221.4,
      source: { kind: "playlist", title: "Ночь", id: 7 },
      original: null,
      heard: [0, 1, 2],
      savedAt: 1_000,
    });
    expect(back?.tracks.map((t) => t.id)).toEqual([1, 2, 3, 4]);
    const order = queueOf(back as NonNullable<typeof back>);
    expect(order.index).toBe(2);
    expect(order.heard.size).toBe(3);
  });

  it("keeps a shuffled queue's own order, so «вернуть порядок» brings the list back after a restart", () => {
    const list = startOrder(tracks(1, 2, 3, 4, 5, 6), 0, false);
    let turn = 0;
    const shuffled = shuffleOn(list, new Set([list.queue[0]?.key ?? -1]), () => {
      turn += 1;
      return (turn * 0.37) % 1;
    });
    expect(ids(shuffled.queue)).not.toEqual([1, 2, 3, 4, 5, 6]);
    const back = restoredFrom(kept(queueSave(holding(shuffled), USER, "q", 1)), USER);
    const order = queueOf(back as NonNullable<typeof back>);
    expect(ids(order.queue)).toEqual(ids(shuffled.queue));
    expect(ids(order.original)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(ids(shuffleOff(order).queue)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("keeps what was put next by hand and what has played", () => {
    const order = insertNext(startOrder(tracks(1, 2, 3), 1, false), track(9));
    const state = { ...holding(order), heard: new Set([order.queue[1]?.key ?? -1]) };
    const back = restoredFrom(kept(queueSave(state, USER, "q", 1)), USER);
    expect(back?.added).toEqual([false, false, true, false]);
    expect(back?.heard).toEqual([1]);
    const restored = queueOf(back as NonNullable<typeof back>);
    expect(restored.queue.map((e) => e.added)).toEqual([false, false, true, false]);
    // Fresh entries, each with a key of its own.
    expect(new Set(restored.queue.map((e) => e.key)).size).toBe(4);
  });

  it("leaves the long descriptions out", () => {
    const save = queueSave(holding(startOrder(tracks(1), 0, false)), USER, "q", 1);
    expect(save?.tracks[0]?.description).toBeNull();
    expect(save?.tracks[0]?.user?.description).toBeNull();
    expect(save?.tracks[0]?.user?.username).toBe("artist 10");
  });

  it("keeps nothing when nothing is queued", () => {
    const empty: Resumable = {
      queue: [],
      index: -1,
      original: null,
      heard: new Set(),
      source: null,
      position: 0,
    };
    expect(queueSave(empty, USER, "q", 1)).toBeNull();
    expect(placeSave(empty, "q", 1)).toBeNull();
  });

  it("takes the later place for the same queue, and never a place from another queue", () => {
    const order = startOrder(tracks(1, 2, 3), 0, false);
    const queue = queueSave(holding(order, 10), USER, "q", 1_000);
    const later = placeSave({ ...holding(order, 95), index: 1 }, "q", 5_000);
    const older = placeSave({ ...holding(order, 5), index: 2 }, "q", 500);
    const other = placeSave({ ...holding(order, 30), index: 2 }, "another", 9_000);
    expect(restoredFrom(kept(queue, later), USER)).toMatchObject({ index: 1, position: 95 });
    expect(restoredFrom(kept(queue, older), USER)).toMatchObject({ index: 0, position: 10 });
    expect(restoredFrom(kept(queue, other), USER)).toMatchObject({ index: 0, position: 10 });
  });

  it("never gives one account's queue to another", () => {
    const save = queueSave(holding(startOrder(tracks(1, 2), 0, false), 40), USER, "q", 1);
    expect(restoredFrom(kept(save), USER)).not.toBeNull();
    expect(restoredFrom(kept(save), 7)).toBeNull();
  });

  it("refuses a save of another version, or one that does not hold together", () => {
    const good = JSON.parse(
      JSON.stringify(queueSave(holding(startOrder(tracks(1, 2, 3), 1, false), 40), USER, "q", 1)),
    );
    expect(restoredFrom({ queue: good, place: null }, USER)).not.toBeNull();
    const broken: Record<string, (save: typeof good) => unknown> = {
      nothing: () => null,
      "not an object": () => "queue",
      "another version": (save) => ({ ...save, version: RESUME_VERSION + 1 }),
      "no id": (save) => ({ ...save, id: 5 }),
      "no tracks": (save) => ({ ...save, tracks: [] }),
      "a track without a title": (save) => ({
        ...save,
        tracks: [{ ...save.tracks[0], title: undefined }, ...save.tracks.slice(1)],
      }),
      "a track without access": (save) => ({
        ...save,
        tracks: [...save.tracks.slice(0, 2), { ...save.tracks[2], access: null }],
      }),
      "the playing one past the end": (save) => ({ ...save, place: { ...save.place, index: 3 } }),
      "a place of another queue only": (save) => ({
        ...save,
        place: { ...save.place, queueId: "x" },
      }),
      "a position that is not a number": (save) => ({
        ...save,
        place: { ...save.place, position: "3:41" },
      }),
      "heard past the end": (save) => ({ ...save, place: { ...save.place, heard: [0, 9] } }),
      "an order past the end": (save) => ({ ...save, original: [0, 1, 2, 3] }),
      "added not a list": (save) => ({ ...save, added: null }),
    };
    for (const [what, spoil] of Object.entries(broken)) {
      expect(restoredFrom({ queue: spoil(good), place: null }, USER), what).toBeNull();
    }
  });

  it("brings the queue back unnamed when it came from somewhere this player does not know", () => {
    const save = queueSave(holding(startOrder(tracks(1, 2), 0, false), 40), USER, "q", 1);
    const back = restoredFrom(
      kept({ ...save, source: { kind: "somewhere-new", title: "?" } }),
      USER,
    );
    expect(back?.source).toBeNull();
    expect(back?.tracks).toHaveLength(2);
    const noTitle = restoredFrom(kept({ ...save, source: { kind: "station" } }), USER);
    expect(noTitle?.source).toBeNull();
  });

  it("brings a queue from the feed back as the feed", () => {
    const save = queueSave(
      holding(startOrder(tracks(1, 2), 0, false), 40, { kind: "feed" }),
      USER,
      "q",
      1,
    );
    expect(restoredFrom(kept(save), USER)?.source).toEqual({ kind: "feed" });
  });

  it("goes on to the next track, from its start, when the kept one was all but over", () => {
    const order = startOrder(tracks(1, 2, 3), 1, false);
    const at = (position: number, index = 1) =>
      kept(queueSave({ ...holding(order, position), index }, USER, "q", 1));
    // Ten seconds from the end of a 200-second track: as good as heard.
    expect(restoredFrom(at(189), USER)).toMatchObject({ index: 1, position: 189 });
    expect(restoredFrom(at(191), USER)).toMatchObject({ index: 2, position: 0, heard: [0, 1, 2] });
    expect(restoredFrom(at(500), USER)).toMatchObject({ index: 2, position: 0 });
    // The last one, with nothing after it, waits from its start.
    expect(restoredFrom(at(195, 2), USER)).toMatchObject({ index: 2, position: 0 });
    // Repeat goes where the end would have gone.
    expect(restoredFrom(at(195, 2), USER, "all")).toMatchObject({ index: 0, position: 0 });
    expect(restoredFrom(at(195), USER, "one")).toMatchObject({ index: 1, position: 0 });
  });
});
