import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/invoke";
import type { Playlist, Track } from "@/api/types";
import { UNDO_MS } from "@/features/library/likes";
import { usePlayer } from "@/features/player/store";
import { arranged } from "@/features/playlists/arrange";
import {
  forgetPlaylistEdits,
  moveTrack,
  removeTrack,
  SAVE_MS,
  sendPlaylistEditsNow,
  takeBack,
  useTrackEdits,
} from "@/features/playlists/trackEdits";
import { useConnection, useProblems } from "@/features/problems/store";

// SoundCloud's playlist is stood in for: a list of ids that `arrange_playlist`
// changes by the same rule Rust uses. What it was asked is the test's answer.

const soundcloud = vi.hoisted(() => ({
  list: [] as number[],
  calls: [] as { order: number[]; removed: number[] }[],
  refuse: null as unknown,
}));

vi.mock("@/api/myPlaylists", () => ({
  arrangePlaylist: async (_id: number, order: number[], removed: number[]) => {
    soundcloud.calls.push({ order: [...order], removed: [...removed] });
    if (soundcloud.refuse) throw soundcloud.refuse;
    const items = soundcloud.list.map((id) => ({ id }));
    soundcloud.list = arranged(items, order, new Set(removed)).map((item) => item.id);
    return [...soundcloud.list];
  },
}));

function track(id: number): Track {
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `t${id}`,
    permalinkUrl: null,
    artworkUrl: `art${id}`,
    durationMs: 100_000,
    fullDurationMs: 100_000,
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

const PLAYLIST: Playlist = {
  id: 5,
  urn: "soundcloud:playlists:5",
  title: "Ночь",
  permalinkUrl: null,
  artworkUrl: null,
  isAlbum: false,
  user: null,
  trackCount: 4,
  durationMs: 400_000,
  private: false,
  createdAt: null,
  likesCount: null,
  repostsCount: null,
  description: null,
  genre: null,
  tags: [],
  covers: [],
};

let client: QueryClient;
const KEY = ["playlist", 5];

/** The ids the page shows: the cache, with the page's draft over it. */
function page(): number[] {
  const tracks = client.getQueryData<Playlist>(KEY)?.tracks ?? [];
  const draft = useTrackEdits.getState().drafts[5];
  const shown = draft ? arranged(tracks, draft.order, draft.hidden) : tracks;
  return shown.map((t) => t.id);
}
const shownTracks = () => page().map(track);

beforeEach(() => {
  vi.useFakeTimers();
  forgetPlaylistEdits();
  soundcloud.list = [1, 2, 3, 4];
  soundcloud.calls = [];
  soundcloud.refuse = null;
  client = new QueryClient();
  client.setQueryData<Playlist>(KEY, { ...PLAYLIST, tracks: [1, 2, 3, 4].map(track) });
  useProblems.setState({ list: [] });
  useConnection.setState({ offline: false });
  usePlayer.getState().say(null);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("taking a track out", () => {
  it("leaves the page at once and is sent once «Вернуть» is gone", async () => {
    removeTrack(client, PLAYLIST, track(2));
    expect(page()).toEqual([1, 3, 4]);
    expect(usePlayer.getState().notice).toBe("Убрал «t2» из «Ночь»");
    expect(usePlayer.getState().noticeAction?.label).toBe("Вернуть");

    await vi.advanceTimersByTimeAsync(UNDO_MS);
    expect(soundcloud.calls).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(soundcloud.calls).toEqual([{ order: [], removed: [2] }]);
    expect(soundcloud.list).toEqual([1, 3, 4]);
    // Out of the cache for good, with its count, length and mosaic.
    const cached = client.getQueryData<Playlist>(KEY);
    expect(cached?.tracks?.map((t) => t.id)).toEqual([1, 3, 4]);
    expect(cached?.trackCount).toBe(3);
    expect(cached?.durationMs).toBe(300_000);
    expect(cached?.covers).toEqual(["art1", "art3", "art4"]);
    expect(useTrackEdits.getState().drafts[5]).toBeUndefined();
  });

  it("«Вернуть» puts it back in its own place, and SoundCloud is never asked", async () => {
    removeTrack(client, PLAYLIST, track(2));
    usePlayer.getState().noticeAction?.run();
    expect(page()).toEqual([1, 2, 3, 4]);
    await vi.advanceTimersByTimeAsync(UNDO_MS * 2);
    expect(soundcloud.calls).toEqual([]);
    expect(takeBack(5, 2)).toBe(false);
  });

  it("comes back with the reason when SoundCloud refuses", async () => {
    soundcloud.refuse = new ApiError("bot-filtered", "DataDome", 403);
    removeTrack(client, PLAYLIST, track(3));
    await vi.advanceTimersByTimeAsync(UNDO_MS + 1000);
    expect(page()).toEqual([1, 2, 3, 4]);
    const problems = useProblems.getState().list;
    expect(problems).toHaveLength(1);
    expect(problems[0]?.title).toBe("Трек не убрался");
  });

  it("is sent at once without a network, and nothing offers «Вернуть»", async () => {
    useConnection.setState({ offline: true });
    removeTrack(client, PLAYLIST, track(1));
    expect(usePlayer.getState().noticeAction).toBeNull();
    await vi.advanceTimersByTimeAsync(0);
    expect(soundcloud.calls).toEqual([{ order: [], removed: [1] }]);
  });

  it("never touches a file of the computer's own", async () => {
    removeTrack(client, PLAYLIST, track(1_000_000_000_000_001));
    await vi.advanceTimersByTimeAsync(UNDO_MS * 2);
    expect(soundcloud.calls).toEqual([]);
    expect(useTrackEdits.getState().drafts[5]).toBeUndefined();
  });

  it("is sent before signing out", async () => {
    removeTrack(client, PLAYLIST, track(4));
    await sendPlaylistEditsNow();
    expect(soundcloud.calls).toEqual([{ order: [], removed: [4] }]);
    expect(page()).toEqual([1, 2, 3]);
  });
});

describe("changing the order", () => {
  it("shows each move at once and sends a few moves as one write", async () => {
    moveTrack(client, PLAYLIST, shownTracks(), 0, 3);
    expect(page()).toEqual([2, 3, 4, 1]);
    await vi.advanceTimersByTimeAsync(SAVE_MS - 100);
    moveTrack(client, PLAYLIST, shownTracks(), 2, 0);
    expect(page()).toEqual([4, 2, 3, 1]);
    await vi.advanceTimersByTimeAsync(SAVE_MS - 1);
    expect(soundcloud.calls).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(soundcloud.calls).toEqual([{ order: [4, 2, 3, 1], removed: [] }]);
    expect(soundcloud.list).toEqual([4, 2, 3, 1]);
    expect(client.getQueryData<Playlist>(KEY)?.tracks?.map((t) => t.id)).toEqual([4, 2, 3, 1]);
    expect(useTrackEdits.getState().drafts[5]).toBeUndefined();
  });

  it("goes back to SoundCloud's order when it refuses, and says why", async () => {
    soundcloud.refuse = new ApiError("bot-filtered", "DataDome", 403);
    moveTrack(client, PLAYLIST, shownTracks(), 3, 0);
    expect(page()).toEqual([4, 1, 2, 3]);
    await vi.advanceTimersByTimeAsync(SAVE_MS);
    expect(page()).toEqual([1, 2, 3, 4]);
    expect(useProblems.getState().list[0]?.title).toBe("Порядок не сохранился");
  });

  it("works with a track being taken out meanwhile", async () => {
    removeTrack(client, PLAYLIST, track(2));
    moveTrack(client, PLAYLIST, shownTracks(), 2, 0);
    expect(page()).toEqual([4, 1, 3]);
    await vi.advanceTimersByTimeAsync(SAVE_MS);
    // The order went first; the track taken out kept its place on SoundCloud till its turn.
    expect(soundcloud.list).toEqual([4, 2, 1, 3]);
    expect(page()).toEqual([4, 1, 3]);
    await vi.advanceTimersByTimeAsync(UNDO_MS + 1000);
    expect(soundcloud.list).toEqual([4, 1, 3]);
    expect(page()).toEqual([4, 1, 3]);
  });
});
