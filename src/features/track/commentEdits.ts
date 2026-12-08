import type { QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { create } from "zustand";
import { deleteComment, postComment } from "@/api/tracks";
import type { Comment, Track, User } from "@/api/types";
import { UNDO_MS } from "@/features/library/likes";
import { usePlayer } from "@/features/player/store";
import { useConnection } from "@/features/problems/store";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { tr } from "@/i18n";

// Writing a comment on a track, and deleting your own.
//
// A comment sent shows at once at the top of the list and over the waveform,
// dimmed while SoundCloud is asked; a refusal (its bot filter can refuse any
// write) takes it back and «Что не так» says why. Nothing pretends it worked.
// What was written here is kept beside SoundCloud's list rather than inside
// its cache, so a list asked again too soon (before SoundCloud lists the new
// comment) cannot make it vanish; once the list holds it, it shows only once.
//
// A comment deleted leaves at once, but SoundCloud is asked only once
// «Вернуть» is no longer offered, the way a like is taken off: «Вернуть»
// simply shows it again in its place.

/** A comment taken out is sent once «Вернуть» is surely gone from the notice. */
const SEND_AFTER = UNDO_MS + 500;

interface CommentEdits {
  /** Written here, per track, newest first. Ids below zero are the app's own until SoundCloud answers. */
  written: Readonly<Record<number, readonly Comment[]>>;
  /** Written here and still being asked. */
  sending: ReadonlySet<number>;
  /** Deleted: waiting for «Вернуть» to go, being asked, or gone on SoundCloud. */
  hidden: ReadonlySet<number>;
}

export const useCommentEdits = create<CommentEdits>()(() => ({
  written: {},
  sending: new Set(),
  hidden: new Set(),
}));

const NO_COMMENTS: readonly Comment[] = [];

let lastLocalId = 0;
/** An id of the app's own for a comment SoundCloud has not numbered yet. */
const localId = () => --lastLocalId;

function setWritten(trackId: number, change: (list: readonly Comment[]) => readonly Comment[]) {
  const written = { ...useCommentEdits.getState().written };
  const next = change(written[trackId] ?? NO_COMMENTS);
  if (next.length === 0) delete written[trackId];
  else written[trackId] = next;
  useCommentEdits.setState({ written });
}

function setFlag(key: "sending" | "hidden", id: number, on: boolean) {
  const next = new Set(useCommentEdits.getState()[key]);
  if (on ? next.has(id) : !next.delete(id)) return;
  if (on) next.add(id);
  useCommentEdits.setState({ [key]: next });
}

/** The same comment, by its id, or for one the app numbered itself, by who wrote what where. */
function sameComment(mine: Comment, theirs: Comment): boolean {
  if (mine.id > 0) return mine.id === theirs.id;
  return (
    theirs.user?.id === mine.user?.id &&
    theirs.body.trim() === mine.body.trim() &&
    theirs.timestampMs === mine.timestampMs
  );
}

/**
 * The comments to show: what was written here and SoundCloud's list does not
 * hold yet, then SoundCloud's list, without the ones deleted.
 */
export function shownComments(
  fetched: readonly Comment[],
  written: readonly Comment[],
  hidden: ReadonlySet<number>,
): Comment[] {
  const fresh = written.filter((mine) => !fetched.some((theirs) => sameComment(mine, theirs)));
  return [...fresh, ...fetched].filter((comment) => !hidden.has(comment.id));
}

/** A track's comments as the page shows them (see `shownComments`). */
export function useShownComments(trackId: number, fetched: readonly Comment[]): Comment[] {
  const written = useCommentEdits((s) => s.written[trackId] ?? NO_COMMENTS);
  const hidden = useCommentEdits((s) => s.hidden);
  return useMemo(() => shownComments(fetched, written, hidden), [fetched, written, hidden]);
}

const commentsKey = (trackId: number) => ["track", trackId, "comments"] as const;

/**
 * Sends a comment: it shows at once (dimmed while asked) and stays when
 * SoundCloud takes it. Resolves `true` then; `false` when refused, the
 * comment taken back and «Что не так» saying why.
 */
export async function sendComment(
  client: QueryClient,
  track: Track,
  me: User,
  body: string,
  timestampMs: number | null,
): Promise<boolean> {
  const text = body.trim();
  if (text === "") return false;
  const draft: Comment = {
    id: localId(),
    body: text,
    timestampMs,
    createdAt: new Date().toISOString(),
    user: me,
  };
  setWritten(track.id, (list) => [draft, ...list]);
  setFlag("sending", draft.id, true);
  try {
    const reply = await postComment(track.id, text, timestampMs);
    // SoundCloud's own copy when it sent one back (it numbers it, so it can be
    // deleted); else ours stays until the list asked again holds the real one.
    if (reply && reply.id > 0) {
      const real: Comment = {
        ...reply,
        body: reply.body.trim() === "" ? text : reply.body,
        timestampMs: reply.timestampMs ?? timestampMs,
        createdAt: reply.createdAt ?? draft.createdAt,
        user: reply.user ?? me,
      };
      setWritten(track.id, (list) => list.map((c) => (c.id === draft.id ? real : c)));
    }
    void client.invalidateQueries({ queryKey: commentsKey(track.id), exact: true });
    return true;
  } catch (error) {
    setWritten(track.id, (list) => list.filter((c) => c.id !== draft.id));
    const failed = tr().track.failed.post;
    actionFailed(
      `comment-post:${track.id}`,
      actionWords(failed.title, failed.what(track.title), error),
      error,
    );
    return false;
  } finally {
    setFlag("sending", draft.id, false);
  }
}

/** Deleted, waiting for «Вернуть» to go: by comment id. */
const waiting = new Map<
  number,
  { client: QueryClient; track: Track; comment: Comment; timer: ReturnType<typeof setTimeout> }
>();

/** Only a comment of your own that SoundCloud has numbered can be deleted. */
export function canDelete(comment: Comment, meId: number): boolean {
  return comment.id > 0 && comment.user?.id === meId;
}

/**
 * Deletes one of your own comments: it leaves the page at once, the player's
 * notice offers «Вернуть», and SoundCloud is asked once that is gone (at once
 * without a network, so the comment comes straight back and «Что не так»
 * says why).
 */
export function removeComment(client: QueryClient, track: Track, comment: Comment) {
  if (comment.id <= 0 || waiting.has(comment.id)) return;
  if (useCommentEdits.getState().hidden.has(comment.id)) return;
  listenForExit();
  setFlag("hidden", comment.id, true);
  if (useConnection.getState().offline) {
    void sendRemoval(client, track, comment);
    return;
  }
  const timer = setTimeout(() => {
    waiting.delete(comment.id);
    void sendRemoval(client, track, comment);
  }, SEND_AFTER);
  waiting.set(comment.id, { client, track, comment, timer });
  const words = tr().track;
  usePlayer
    .getState()
    .say(words.removed, { label: words.undo, run: () => takeBackComment(comment.id) });
}

/** «Вернуть»: SoundCloud was never asked, so the comment is simply back in its place. */
export function takeBackComment(commentId: number): boolean {
  const held = waiting.get(commentId);
  if (!held) return false;
  clearTimeout(held.timer);
  waiting.delete(commentId);
  setFlag("hidden", commentId, false);
  return true;
}

async function sendRemoval(client: QueryClient, track: Track, comment: Comment) {
  try {
    await deleteComment(comment.id);
    // Gone on SoundCloud: it stays hidden, and out of what was written here.
    setWritten(track.id, (list) => list.filter((c) => c.id !== comment.id));
    void client.invalidateQueries({ queryKey: commentsKey(track.id), exact: true });
  } catch (error) {
    setFlag("hidden", comment.id, false);
    const failed = tr().track.failed.remove;
    actionFailed(
      `comment-delete:${comment.id}`,
      actionWords(failed.title, failed.what(track.title), error),
      error,
    );
  }
}

/** Sends at once every deletion still waiting: before signing out, and when the window goes away. */
export function sendCommentDeletesNow(): Promise<unknown> {
  const asked: Promise<void>[] = [];
  for (const [id, { client, track, comment, timer }] of waiting) {
    clearTimeout(timer);
    waiting.delete(id);
    asked.push(sendRemoval(client, track, comment));
  }
  return Promise.allSettled(asked);
}

let listening = false;
/** A window that goes away still sends what it showed as done. */
function listenForExit() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("pagehide", () => void sendCommentDeletesNow());
}

/** For tests: nothing waiting, nothing written, nothing hidden. */
export function forgetCommentEdits() {
  for (const { timer } of waiting.values()) clearTimeout(timer);
  waiting.clear();
  useCommentEdits.setState({ written: {}, sending: new Set(), hidden: new Set() });
}
