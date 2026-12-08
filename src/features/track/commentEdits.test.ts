import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/invoke";
import type { Comment, Track, User } from "@/api/types";
import { UNDO_MS } from "@/features/library/likes";
import { usePlayer } from "@/features/player/store";
import { useConnection, useProblems } from "@/features/problems/store";
import {
  canDelete,
  forgetCommentEdits,
  removeComment,
  sendComment,
  shownComments,
  takeBackComment,
  useCommentEdits,
} from "@/features/track/commentEdits";

// SoundCloud is stood in for: what it was asked, and what it answers.

const soundcloud = vi.hoisted(() => ({
  posted: [] as { trackId: number; body: string; timestampMs: number | null }[],
  deleted: [] as number[],
  reply: null as unknown,
  refuse: null as unknown,
}));

vi.mock("@/api/tracks", () => ({
  postComment: async (trackId: number, body: string, timestampMs: number | null) => {
    soundcloud.posted.push({ trackId, body, timestampMs });
    if (soundcloud.refuse) throw soundcloud.refuse;
    return soundcloud.reply;
  },
  deleteComment: async (commentId: number) => {
    soundcloud.deleted.push(commentId);
    if (soundcloud.refuse) throw soundcloud.refuse;
  },
}));

const ME = { id: 1, username: "me", avatarUrl: null } as User;
const OTHER = { id: 2, username: "other", avatarUrl: null } as User;
const TRACK = { id: 7, title: "Ночь" } as Track;

function comment(
  id: number,
  body: string,
  user: User | null,
  timestampMs: number | null = null,
): Comment {
  return { id, body, timestampMs, createdAt: null, user };
}

const bot = new ApiError("bot-filtered", "DataDome", 403);
let client: QueryClient;
const written = () => useCommentEdits.getState().written[7] ?? [];

beforeEach(() => {
  vi.useFakeTimers();
  forgetCommentEdits();
  soundcloud.posted = [];
  soundcloud.deleted = [];
  soundcloud.reply = null;
  soundcloud.refuse = null;
  client = new QueryClient();
  useProblems.setState({ list: [] });
  useConnection.setState({ offline: false });
  usePlayer.getState().say(null);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("what the page shows", () => {
  it("puts what was written here first, once, and leaves the deleted out", () => {
    const fetched = [comment(10, "старый", OTHER), comment(11, "мой", ME)];
    const mine = [comment(-1, "новый", ME, 5000), comment(11, "мой", ME)];
    expect(shownComments(fetched, mine, new Set()).map((c) => c.id)).toEqual([-1, 10, 11]);
    // Once SoundCloud lists the new one, the app's own copy steps aside.
    const later = [comment(12, "новый", ME, 5000), ...fetched];
    expect(shownComments(later, mine, new Set()).map((c) => c.id)).toEqual([12, 10, 11]);
    expect(shownComments(later, mine, new Set([10])).map((c) => c.id)).toEqual([12, 11]);
  });

  it("offers «Удалить» only on your own numbered comments", () => {
    expect(canDelete(comment(11, "x", ME), ME.id)).toBe(true);
    expect(canDelete(comment(-1, "x", ME), ME.id)).toBe(false);
    expect(canDelete(comment(10, "x", OTHER), ME.id)).toBe(false);
  });
});

describe("writing a comment", () => {
  it("shows it at once and keeps SoundCloud's copy", async () => {
    soundcloud.reply = comment(555, "привет", null, 83_000);
    const sent = sendComment(client, TRACK, ME, "  привет ", 83_000);
    expect(written().map((c) => c.body)).toEqual(["привет"]);
    expect(useCommentEdits.getState().sending.size).toBe(1);
    expect(await sent).toBe(true);
    expect(soundcloud.posted).toEqual([{ trackId: 7, body: "привет", timestampMs: 83_000 }]);
    // SoundCloud's id, so it can be deleted; the face is yours when it sent none.
    expect(written()).toEqual([expect.objectContaining({ id: 555, user: ME })]);
    expect(useCommentEdits.getState().sending.size).toBe(0);
  });

  it("keeps the app's own copy when SoundCloud answered nothing", async () => {
    expect(await sendComment(client, TRACK, ME, "класс", null)).toBe(true);
    expect(written()).toEqual([expect.objectContaining({ body: "класс", timestampMs: null })]);
    expect(written()[0]?.id).toBeLessThan(0);
  });

  it("takes it back when refused, and says why", async () => {
    soundcloud.refuse = bot;
    expect(await sendComment(client, TRACK, ME, "привет", 1000)).toBe(false);
    expect(written()).toEqual([]);
    const problems = useProblems.getState().list;
    expect(problems).toHaveLength(1);
    expect(problems[0]?.title).toBe("Комментарий не отправился");
  });
});

describe("deleting your own", () => {
  const mine = comment(11, "мой", ME);

  it("hides it at once and asks SoundCloud once «Вернуть» is gone", async () => {
    removeComment(client, TRACK, mine);
    expect(useCommentEdits.getState().hidden.has(11)).toBe(true);
    expect(usePlayer.getState().notice).toBe("Комментарий удалён");
    expect(usePlayer.getState().noticeAction?.label).toBe("Вернуть");
    await vi.advanceTimersByTimeAsync(UNDO_MS);
    expect(soundcloud.deleted).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(soundcloud.deleted).toEqual([11]);
    expect(useCommentEdits.getState().hidden.has(11)).toBe(true);
  });

  it("«Вернуть» brings it back without asking", async () => {
    removeComment(client, TRACK, mine);
    expect(takeBackComment(11)).toBe(true);
    expect(useCommentEdits.getState().hidden.has(11)).toBe(false);
    await vi.advanceTimersByTimeAsync(UNDO_MS + 1000);
    expect(soundcloud.deleted).toEqual([]);
  });

  it("comes back when refused, and says why", async () => {
    soundcloud.refuse = bot;
    useConnection.setState({ offline: true });
    removeComment(client, TRACK, mine);
    await vi.advanceTimersByTimeAsync(0);
    expect(soundcloud.deleted).toEqual([11]);
    expect(useCommentEdits.getState().hidden.has(11)).toBe(false);
    expect(useProblems.getState().list[0]?.title).toBe("Комментарий не удалился");
  });
});
