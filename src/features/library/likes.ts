import { type InfiniteData, type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";
import { likeTrack, unlikeTrack } from "@/api/library";
import { isLocal } from "@/api/localFiles";
import type { LikedTrack, Page, Track } from "@/api/types";
import { noteLiked } from "@/features/diary/record";
import { useAllLikes } from "@/features/library/queries";
import { hideLike, showLike } from "@/features/library/unliked";
import { useLocalLikes } from "@/features/local/likes";
import { usePlayer } from "@/features/player/store";
import { useConnection } from "@/features/problems/store";
import { actionFailed, requestFailed, requestSucceeded } from "@/features/problems/watch";
import { likeWords } from "@/features/problems/words";
import { tr } from "@/i18n";
import { haptic } from "@/ui/haptics";

const ALL_LIKES = ["library", "likes", "all"] as const;
/** The latest two hundred: the home screen's list and the player's heart. */
const LATEST_LIKES = ["library", "likes"] as const;

/** How long «Вернуть» is offered after a like is taken off: as long as the player's notice shows. */
export const UNDO_MS = 7000;

type LikePages = InfiniteData<Page<LikedTrack>, string | null>;

/** The ids of every liked track, for hearts anywhere in the library. */
export function useLikedIds(): ReadonlySet<number> {
  const likes = useAllLikes();
  // Own files' hearts live on this computer (`useLocalLikes`); their ids never meet SoundCloud's.
  const local = useLocalLikes((s) => s.ids);
  return useMemo(
    () => new Set([...likes.items.map((like) => like.track.id), ...local]),
    [likes.items, local],
  );
}

function pageWithout(page: Page<LikedTrack>, id: number): Page<LikedTrack> {
  return { ...page, items: page.items.filter((like) => like.track.id !== id) };
}

/** Every like but the one of track `id`. */
export function withoutTrack(data: LikePages, id: number): LikePages {
  return { ...data, pages: data.pages.map((page) => pageWithout(page, id)) };
}

/** `like` first, as SoundCloud lists a new like; never twice. */
export function withFirst(data: LikePages, like: LikedTrack): LikePages {
  const [first, ...rest] = withoutTrack(data, like.track.id).pages;
  if (!first) return data;
  return { ...data, pages: [{ ...first, items: [like, ...first.items] }, ...rest] };
}

/** Both lists of likes at once: a new like first in each, or a track gone from both. */
function edit(client: QueryClient, change: { add: LikedTrack } | { drop: number }) {
  client.setQueryData<LikePages>(ALL_LIKES, (data) => {
    if (!data) return data;
    return "add" in change ? withFirst(data, change.add) : withoutTrack(data, change.drop);
  });
  client.setQueryData<Page<LikedTrack>>(LATEST_LIKES, (page) => {
    if (!page) return page;
    if (!("add" in change)) return pageWithout(page, change.drop);
    return { ...page, items: [change.add, ...pageWithout(page, change.add.track.id).items] };
  });
}

/** Taken off here, SoundCloud not asked yet: what will ask it, once «Вернуть» is gone. */
const waiting = new Map<number, { track: Track; timer: ReturnType<typeof setTimeout> }>();
/** Being asked of SoundCloud right now. */
const asking = new Map<number, Promise<void>>();

/**
 * Takes a like off. The cover leaves every list at once, and SoundCloud is
 * asked only when «Вернуть» is no longer offered: a like made again would be a
 * new one at the top, while taking it back before that leaves the track where
 * it always was. Without a network SoundCloud is asked at once, so the cover
 * comes straight back and «Что не так» says why.
 */
export function unlike(client: QueryClient, track: Track) {
  if (waiting.has(track.id) || asking.has(track.id)) return;
  hideLike(track.id);
  if (useConnection.getState().offline) {
    void ask(client, track);
    return;
  }
  const timer = setTimeout(() => {
    waiting.delete(track.id);
    void ask(client, track);
  }, UNDO_MS);
  waiting.set(track.id, { track, timer });
  const words = tr().library.likes;
  usePlayer.getState().say(words.removed(track.title), {
    label: words.undo,
    // Pressed in the very moment SoundCloud was asked: the like is simply made again.
    run: () => {
      if (!takeBack(track.id)) like(client, track);
    },
  });
}

/**
 * Takes several likes off at once (the likes' cleanup): every cover leaves
 * at once, one notice says how many, and its «Вернуть» brings them all back;
 * SoundCloud is asked for each when «Вернуть» is no longer offered.
 */
export function unlikeMany(client: QueryClient, tracks: readonly Track[]) {
  const fresh = tracks.filter((track) => !waiting.has(track.id) && !asking.has(track.id));
  if (fresh.length === 0) return;
  if (fresh.length === 1 && fresh[0]) {
    unlike(client, fresh[0]);
    return;
  }
  const offline = useConnection.getState().offline;
  for (const track of fresh) {
    hideLike(track.id);
    if (offline) {
      void ask(client, track);
      continue;
    }
    const timer = setTimeout(() => {
      waiting.delete(track.id);
      void ask(client, track);
    }, UNDO_MS);
    waiting.set(track.id, { track, timer });
  }
  if (offline) return;
  const words = tr().library.likes;
  usePlayer.getState().say(words.removedMany(fresh.length), {
    label: words.undo,
    run: () => {
      for (const track of fresh) if (!takeBack(track.id)) like(client, track);
    },
  });
}

/** Taken off here and SoundCloud not asked yet: «Вернуть» still simply shows it again. */
export function unlikeWaits(id: number): boolean {
  return waiting.has(id);
}

/** «Вернуть»: SoundCloud was never asked, so the like is simply back where it was. */
export function takeBack(id: number): boolean {
  const held = waiting.get(id);
  if (!held) return false;
  clearTimeout(held.timer);
  waiting.delete(id);
  showLike(id);
  return true;
}

function ask(client: QueryClient, track: Track): Promise<void> {
  const job = unlikeTrack(track.id).then(
    () => {
      requestSucceeded();
      // Gone on SoundCloud too: out of the lists for good, not only hidden.
      edit(client, { drop: track.id });
      showLike(track.id);
      noteLiked(track.id, false);
    },
    (error: unknown) => {
      requestFailed(error);
      // Refused: the cover comes back to its place, and «Что не так» says why.
      showLike(track.id);
      actionFailed(`like:${track.id}`, likeWords(track.title, false, error), error);
    },
  );
  const done = job.finally(() => asking.delete(track.id));
  asking.set(track.id, done);
  return done;
}

/**
 * Puts a heart on a track: it is first in the likes at once, and leaves them
 * again if SoundCloud refuses. A like still waiting to be taken off is taken
 * back instead, so the track keeps its place.
 */
export function like(client: QueryClient, track: Track) {
  if (takeBack(track.id)) return;
  const unliking = asking.get(track.id);
  if (unliking) {
    // SoundCloud is being asked to take it off: like it again once that is settled.
    void unliking.then(() => {
      const liked = client
        .getQueryData<LikePages>(ALL_LIKES)
        ?.pages.some((page) => page.items.some((item) => item.track.id === track.id));
      if (!liked) like(client, track);
    });
    return;
  }
  edit(client, { add: { likedAt: new Date().toISOString(), track } });
  likeTrack(track.id).then(
    () => {
      requestSucceeded();
      // Liked (or not) while it plays: the diary keeps that with the play.
      noteLiked(track.id, true);
      usePlayer.getState().say(tr().library.likes.added(track.title));
    },
    (error: unknown) => {
      requestFailed(error);
      edit(client, { drop: track.id });
      actionFailed(`like:${track.id}`, likeWords(track.title, true, error), error);
    },
  );
}

/** Asks SoundCloud now for every like still waiting to be taken off: before signing out. */
export function sendUnlikesNow(client: QueryClient): Promise<unknown> {
  for (const { track, timer } of waiting.values()) {
    clearTimeout(timer);
    waiting.delete(track.id);
    void ask(client, track);
  }
  return Promise.allSettled([...asking.values()]);
}

/** Mounted once by the shell: a window that goes away still sends what it promised. */
export function useUnlikesOnExit() {
  const client = useQueryClient();
  useEffect(() => {
    const send = () => void sendUnlikesNow(client);
    window.addEventListener("pagehide", send);
    return () => window.removeEventListener("pagehide", send);
  }, [client]);
}

/** A heart anywhere in the window: on to off, off to on. */
export function useToggleLike() {
  const client = useQueryClient();
  return useCallback(
    (track: Track, liked: boolean) => {
      if (!liked) haptic("thud");
      if (isLocal(track)) {
        // Not on SoundCloud: the like is kept here.
        useLocalLikes.getState().set(track.id, !liked);
        const words = tr().library.likes;
        usePlayer.getState().say(liked ? words.removed(track.title) : words.added(track.title), {
          label: words.undo,
          run: () => useLocalLikes.getState().set(track.id, liked),
        });
        return;
      }
      if (liked) unlike(client, track);
      else like(client, track);
    },
    [client],
  );
}
