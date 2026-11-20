import { type InfiniteData, QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/invoke";
import type { LikedTrack, Page, Track } from "@/api/types";
import {
  like,
  sendUnlikesNow,
  takeBack,
  UNDO_MS,
  unlike,
  unlikeMany,
  withFirst,
  withoutTrack,
} from "@/features/library/likes";
import { useUnliked, withoutUnliked } from "@/features/library/unliked";
import { usePlayer } from "@/features/player/store";
import { useConnection, useProblems } from "@/features/problems/store";
import { useLang } from "@/i18n/lang";

// SoundCloud's like and unlike are stood in for: what they were asked, and
// when, is the test's answer. Its refusals are set per test.

const asked = vi.hoisted(() => ({
  calls: [] as string[],
  refuse: null as unknown,
}));

vi.mock("@/api/library", () => ({
  likeTrack: async (id: number) => {
    asked.calls.push(`like ${id}`);
    if (asked.refuse) throw asked.refuse;
  },
  unlikeTrack: async (id: number) => {
    asked.calls.push(`unlike ${id}`);
    if (asked.refuse) throw asked.refuse;
  },
}));

function track(id: number): Track {
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `t${id}`,
    permalinkUrl: null,
    artworkUrl: null,
    durationMs: 200_000,
    fullDurationMs: 200_000,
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

const liked = (id: number, day: number): LikedTrack => ({
  likedAt: `2026-10-${String(day).padStart(2, "0")}T12:00:00Z`,
  track: track(id),
});

type Pages = InfiniteData<Page<LikedTrack>, string | null>;
const ALL = ["library", "likes", "all"];
const LATEST = ["library", "likes"];

let client: QueryClient;

/** The ids every list of likes shows, as the screens see them. */
const shown = () =>
  withoutUnliked(
    (client.getQueryData<Pages>(ALL)?.pages ?? []).flatMap((page) => page.items),
    useUnliked.getState().ids,
  ).map((item) => item.track.id);
const latest = () =>
  withoutUnliked(
    client.getQueryData<Page<LikedTrack>>(LATEST)?.items ?? [],
    useUnliked.getState().ids,
  ).map((item) => item.track.id);

beforeEach(() => {
  vi.useFakeTimers();
  asked.calls = [];
  asked.refuse = null;
  client = new QueryClient();
  const likes = [liked(1, 30), liked(2, 20), liked(3, 10)];
  client.setQueryData<Pages>(ALL, {
    pages: [
      { items: likes.slice(0, 2), next: "page-2" },
      { items: likes.slice(2), next: null },
    ],
    pageParams: [null, "page-2"],
  });
  client.setQueryData<Page<LikedTrack>>(LATEST, { items: likes, next: null });
  useUnliked.setState({ ids: new Set() });
  useProblems.setState({ list: [] });
  useConnection.setState({ offline: false });
  usePlayer.getState().say(null);
});

afterEach(() => {
  vi.useRealTimers();
  useLang.setState({ lang: "ru" });
});

describe("taking a like off", () => {
  it("takes the cover away at once and asks SoundCloud only once «Вернуть» is gone", async () => {
    unlike(client, track(2));
    expect(shown()).toEqual([1, 3]);
    expect(latest()).toEqual([1, 3]);
    expect(usePlayer.getState().notice).toBe("Убрал из лайков: t2");
    expect(usePlayer.getState().noticeAction?.label).toBe("Вернуть");

    await vi.advanceTimersByTimeAsync(UNDO_MS - 1);
    expect(asked.calls).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(asked.calls).toEqual(["unlike 2"]);
    // Gone on SoundCloud too: out of the lists for good, no longer only hidden.
    expect(useUnliked.getState().ids.size).toBe(0);
    expect(shown()).toEqual([1, 3]);
    expect(latest()).toEqual([1, 3]);
  });

  it("«Вернуть» puts it back in its own place, and SoundCloud is never asked", async () => {
    unlike(client, track(2));
    usePlayer.getState().noticeAction?.run();
    expect(shown()).toEqual([1, 2, 3]);
    await vi.advanceTimersByTimeAsync(UNDO_MS * 2);
    expect(asked.calls).toEqual([]);
    expect(shown()).toEqual([1, 2, 3]);
  });

  it("a heart pressed again in time is the same as «Вернуть»", async () => {
    unlike(client, track(3));
    like(client, track(3));
    await vi.advanceTimersByTimeAsync(UNDO_MS * 2);
    expect(asked.calls).toEqual([]);
    expect(shown()).toEqual([1, 2, 3]);
  });

  it("brings the cover back where it was when SoundCloud refuses, and says why", async () => {
    asked.refuse = new ApiError("bot-filtered", "DataDome", 403);
    unlike(client, track(1));
    expect(shown()).toEqual([2, 3]);
    await vi.advanceTimersByTimeAsync(UNDO_MS);
    expect(asked.calls).toEqual(["unlike 1"]);
    expect(shown()).toEqual([1, 2, 3]);
    expect(useProblems.getState().list.map((problem) => problem.title)).toEqual([
      "SoundCloud не дал снять лайк",
    ]);
  });

  it("asks at once without a network, so the cover comes straight back", async () => {
    useConnection.setState({ offline: true });
    asked.refuse = new ApiError("network", "dns error");
    unlike(client, track(2));
    await vi.advanceTimersByTimeAsync(0);
    expect(asked.calls).toEqual(["unlike 2"]);
    expect(shown()).toEqual([1, 2, 3]);
    expect(useProblems.getState().list).toHaveLength(1);
  });

  it("sends what is waiting at once when it has to (signing out, the window going)", async () => {
    unlike(client, track(1));
    unlike(client, track(3));
    await sendUnlikesNow(client);
    expect(asked.calls).toEqual(["unlike 1", "unlike 3"]);
    expect(shown()).toEqual([2]);
    expect(takeBack(1)).toBe(false);
  });

  it("«Вернуть» pressed just as SoundCloud was asked makes the like again", async () => {
    unlike(client, track(2));
    const back = usePlayer.getState().noticeAction;
    await vi.advanceTimersByTimeAsync(UNDO_MS);
    back?.run();
    await vi.advanceTimersByTimeAsync(0);
    expect(asked.calls).toEqual(["unlike 2", "like 2"]);
    expect(shown()).toEqual([2, 1, 3]);
  });

  it("asks once, however often the heart is pressed", async () => {
    unlike(client, track(2));
    unlike(client, track(2));
    await vi.advanceTimersByTimeAsync(UNDO_MS);
    expect(asked.calls).toEqual(["unlike 2"]);
  });

  it("says how many went at once, in the language chosen at that moment", () => {
    unlikeMany(client, [track(1), track(3)]);
    expect(usePlayer.getState().notice).toBe("Убрал из лайков 2 трека");
    expect(usePlayer.getState().noticeAction?.label).toBe("Вернуть");
    usePlayer.getState().noticeAction?.run();
    useLang.setState({ lang: "en" });
    unlikeMany(client, [track(1), track(2), track(3)]);
    expect(usePlayer.getState().notice).toBe("Removed 3 tracks from likes");
    expect(usePlayer.getState().noticeAction?.label).toBe("Undo");
    usePlayer.getState().noticeAction?.run();
    expect(shown()).toEqual([1, 2, 3]);
  });
});

describe("putting a heart on", () => {
  it("puts the track first at once", async () => {
    like(client, track(9));
    expect(shown()).toEqual([9, 1, 2, 3]);
    expect(latest()).toEqual([9, 1, 2, 3]);
    await vi.advanceTimersByTimeAsync(0);
    expect(asked.calls).toEqual(["like 9"]);
    expect(usePlayer.getState().notice).toBe("В лайках: t9");
  });

  it("takes it away again when SoundCloud refuses", async () => {
    asked.refuse = new ApiError("bot-filtered", "DataDome", 403);
    like(client, track(9));
    await vi.advanceTimersByTimeAsync(0);
    expect(shown()).toEqual([1, 2, 3]);
    expect(latest()).toEqual([1, 2, 3]);
    expect(useProblems.getState().list.map((problem) => problem.title)).toEqual([
      "SoundCloud не пустил лайк",
    ]);
  });
});

describe("the lists", () => {
  it("never list a like twice", () => {
    const data = client.getQueryData<Pages>(ALL) as Pages;
    const again = withFirst(data, liked(3, 31));
    expect(again.pages.flatMap((page) => page.items.map((item) => item.track.id))).toEqual([
      3, 1, 2,
    ]);
    expect(withoutTrack(again, 3).pages.map((page) => page.items.length)).toEqual([2, 0]);
  });

  it("leave out what is being taken off, in place", () => {
    const items = [liked(1, 3), liked(2, 2), liked(3, 1)];
    expect(withoutUnliked(items, new Set([2])).map((item) => item.track.id)).toEqual([1, 3]);
    expect(withoutUnliked(items, new Set())).toBe(items);
  });
});
