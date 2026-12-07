import type { QueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo } from "react";
import { create } from "zustand";
import { isLocal } from "@/api/localFiles";
import { arrangePlaylist } from "@/api/myPlaylists";
import type { Playlist, Track } from "@/api/types";
import { UNDO_MS } from "@/features/library/likes";
import { usePlayer } from "@/features/player/store";
import { arranged, coversOf, inOrder, moved } from "@/features/playlists/arrange";
import { usePlaylistFiles } from "@/features/playlists/ownFiles";
import { useConnection } from "@/features/problems/store";
import { actionFailed, requestFailed, requestSucceeded } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { tr } from "@/i18n";

// Taking a track out of your own playlist and changing the order of its
// tracks. The page changes at once; SoundCloud is asked a moment later, and a
// refusal puts the page back as SoundCloud has it, with the reason in «Что не
// так». Every write sends the whole list (`PUT /playlists/{id}`), so Rust
// reads the list SoundCloud holds first, refuses one that comes back short,
// and changes only what was asked (see `arrangePlaylist`).
//
// A track taken out leaves the page at once, but SoundCloud is asked only
// when «Вернуть» is no longer offered, the way a like is taken off: «Вернуть»
// then simply shows it again in its own place, which a track added back would
// not have (it would go to the end). A new order is sent once the moves have
// stopped for `SAVE_MS`, so a few moves are one write.

/** How long after the last move the new order is sent. */
export const SAVE_MS = 1500;
/** A track taken out is sent once «Вернуть» is surely gone from the notice. */
const SEND_AFTER = UNDO_MS + 500;

/** What the page shows over what SoundCloud last said, for one playlist. */
export interface Draft {
  /** The ids in the order the person put them; `null`: as SoundCloud has them. */
  order: readonly number[] | null;
  /** Taken out, not yet confirmed by SoundCloud: while «Вернуть» is offered and while it is asked. */
  hidden: ReadonlySet<number>;
}

const NONE: Draft = { order: null, hidden: new Set() };

export const useTrackEdits = create<{ drafts: Readonly<Record<number, Draft>> }>()(() => ({
  drafts: {},
}));

const draftOf = (playlistId: number): Draft => useTrackEdits.getState().drafts[playlistId] ?? NONE;

function patch(playlistId: number, change: Partial<Draft>) {
  const next = { ...draftOf(playlistId), ...change };
  const drafts = { ...useTrackEdits.getState().drafts };
  if (next.order === null && next.hidden.size === 0) delete drafts[playlistId];
  else drafts[playlistId] = next;
  useTrackEdits.setState({ drafts });
}

function hide(playlistId: number, trackId: number) {
  patch(playlistId, { hidden: new Set(draftOf(playlistId).hidden).add(trackId) });
}

function show(playlistId: number, trackId: number) {
  const hidden = new Set(draftOf(playlistId).hidden);
  if (!hidden.delete(trackId)) return;
  patch(playlistId, { hidden });
}

/** A playlist's tracks as the page shows them: in the person's order, without those taken out. */
export function useArranged(playlistId: number, tracks: readonly Track[]): Track[] {
  const draft = useTrackEdits((s) => s.drafts[playlistId]);
  return useMemo(
    () => (draft ? arranged(tracks, draft.order, draft.hidden) : [...tracks]),
    [tracks, draft],
  );
}

/**
 * The playlist of your own whose tracks are on the page, if any: a track's
 * «…» menu there offers «Убрать из плейлиста».
 */
export const OwnPlaylist = createContext<Playlist | null>(null);
export const useOwnPlaylist = () => useContext(OwnPlaylist);

// --- talking to SoundCloud ---------------------------------------------------

/** One write at a time per playlist: each reads the list the one before it left. */
const turns = new Map<number, Promise<void>>();

function inTurn(playlistId: number, job: () => Promise<void>): Promise<void> {
  const next = (turns.get(playlistId) ?? Promise.resolve()).then(job);
  turns.set(playlistId, next);
  void next.finally(() => {
    if (turns.get(playlistId) === next) turns.delete(playlistId);
  });
  return next;
}

/**
 * What SoundCloud now holds, put into the caches: the opened playlist gets its
 * tracks in that order (with its count, length and mosaic), and the library's
 * lists and the home page's playlists are asked again.
 */
function settle(client: QueryClient, playlistId: number, ids: readonly number[]) {
  client.setQueryData<Playlist>(["playlist", playlistId], (old) => {
    if (!old?.tracks) return old;
    const tracks = inOrder(old.tracks, ids);
    const length = (list: readonly Track[]) => list.reduce((ms, t) => ms + t.durationMs, 0);
    return {
      ...old,
      tracks,
      trackCount: ids.length,
      // Tracks the app could not fill in keep their share of the length.
      durationMs: Math.max(0, old.durationMs - length(old.tracks) + length(tracks)),
      covers: coversOf(tracks),
    };
  });
  void client.invalidateQueries({ queryKey: ["library", "playlists"] });
}

/** Taken out, waiting for «Вернуть» to go: `${playlistId}:${trackId}`. */
const waiting = new Map<
  string,
  { client: QueryClient; playlist: Playlist; track: Track; timer: ReturnType<typeof setTimeout> }
>();
/** A new order waiting for the moves to stop, per playlist. */
const saving = new Map<
  number,
  { client: QueryClient; playlist: Playlist; timer: ReturnType<typeof setTimeout> }
>();

/**
 * Takes a track out of your own playlist: it leaves the page at once, the
 * player's notice offers «Вернуть», and SoundCloud is asked once that is gone
 * (at once without a network, so the track comes straight back and «Что не
 * так» says why).
 */
export function removeTrack(client: QueryClient, playlist: Playlist, track: Track) {
  // An own file is kept here, not on SoundCloud: it goes at once, «Вернуть» puts it back.
  if (isLocal(track)) {
    const undo = usePlaylistFiles.getState().remove(playlist.id, track.id);
    if (!undo) return;
    const own = tr().playlists.tracks;
    usePlayer
      .getState()
      .say(
        own.removed(track.title, playlist.title),
        { label: own.undo, run: undo },
        own.removedShort(track.title),
      );
    return;
  }
  const key = `${playlist.id}:${track.id}`;
  if (waiting.has(key) || draftOf(playlist.id).hidden.has(track.id)) return;
  listenForExit();
  hide(playlist.id, track.id);
  if (useConnection.getState().offline) {
    void sendRemoval(client, playlist, track);
    return;
  }
  const timer = setTimeout(() => {
    waiting.delete(key);
    void sendRemoval(client, playlist, track);
  }, SEND_AFTER);
  waiting.set(key, { client, playlist, track, timer });
  const words = tr().playlists.tracks;
  usePlayer
    .getState()
    .say(
      words.removed(track.title, playlist.title),
      { label: words.undo, run: () => takeBack(playlist.id, track.id) },
      words.removedShort(track.title),
    );
}

/**
 * «Вернуть»: SoundCloud was never asked, so the track is simply back in its
 * place. Sending waits a little past the notice's life, so «Вернуть» never
 * comes too late (only a window closing sends earlier).
 */
export function takeBack(playlistId: number, trackId: number): boolean {
  const key = `${playlistId}:${trackId}`;
  const held = waiting.get(key);
  if (!held) return false;
  clearTimeout(held.timer);
  waiting.delete(key);
  show(playlistId, trackId);
  return true;
}

function sendRemoval(client: QueryClient, playlist: Playlist, track: Track): Promise<void> {
  return inTurn(playlist.id, async () => {
    try {
      const ids = await arrangePlaylist(playlist.id, [], [track.id]);
      requestSucceeded();
      // Gone on SoundCloud too: out of the cache for good, not only hidden.
      settle(client, playlist.id, ids);
    } catch (error) {
      requestFailed(error);
      const failed = tr().playlists.failed.takeOut;
      actionFailed(
        `playlist-take-out:${playlist.id}:${track.id}`,
        actionWords(failed.title, failed.what(track.title, playlist.title), error),
        error,
      );
    } finally {
      // Settled, it is out of the list; refused, it is back in its place.
      show(playlist.id, track.id);
    }
  });
}

/**
 * Moves the track at `from` to `to` among `shown` (the page's whole list, as
 * it stands). The page takes the new order at once; it is sent once the moves
 * have stopped for `SAVE_MS`.
 */
export function moveTrack(
  client: QueryClient,
  playlist: Playlist,
  shown: readonly Track[],
  from: number,
  to: number,
) {
  if (from === to || from < 0 || from >= shown.length || to < 0 || to >= shown.length) return;
  listenForExit();
  const next = moved(shown, from, to);
  // Own files hold their place by the track before them: they follow the move.
  usePlaylistFiles.getState().follow(playlist.id, next);
  patch(playlist.id, { order: next.map((track) => track.id) });
  const pending = saving.get(playlist.id);
  if (pending) clearTimeout(pending.timer);
  const timer = setTimeout(() => {
    saving.delete(playlist.id);
    void sendOrder(client, playlist);
  }, SAVE_MS);
  saving.set(playlist.id, { client, playlist, timer });
}

function sendOrder(client: QueryClient, playlist: Playlist): Promise<void> {
  return inTurn(playlist.id, async () => {
    // The newest order, read when its turn comes.
    const order = draftOf(playlist.id).order;
    if (!order) return;
    try {
      const ids = await arrangePlaylist(playlist.id, order, []);
      requestSucceeded();
      settle(client, playlist.id, ids);
      // Moved again meanwhile: that order stays shown, and is sent next.
      if (draftOf(playlist.id).order === order) patch(playlist.id, { order: null });
    } catch (error) {
      requestFailed(error);
      // Refused: the page goes back to SoundCloud's order, moves still waiting included.
      const pending = saving.get(playlist.id);
      if (pending) clearTimeout(pending.timer);
      saving.delete(playlist.id);
      patch(playlist.id, { order: null });
      const failed = tr().playlists.failed.order;
      actionFailed(
        `playlist-order:${playlist.id}`,
        actionWords(failed.title, failed.what(playlist.title), error),
        error,
      );
    }
  });
}

/**
 * Sends at once whatever still waits: a track taken out, a new order. Before
 * signing out, and when the window goes away.
 */
export function sendPlaylistEditsNow(): Promise<unknown> {
  for (const [key, { client, playlist, track, timer }] of waiting) {
    clearTimeout(timer);
    waiting.delete(key);
    void sendRemoval(client, playlist, track);
  }
  for (const [id, { client, playlist, timer }] of saving) {
    clearTimeout(timer);
    saving.delete(id);
    void sendOrder(client, playlist);
  }
  return Promise.allSettled([...turns.values()]);
}

let listening = false;
/** A window that goes away still sends what it showed as done. */
function listenForExit() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("pagehide", () => void sendPlaylistEditsNow());
}

/** For tests: nothing waiting, nothing shown differently. */
export function forgetPlaylistEdits() {
  for (const { timer } of waiting.values()) clearTimeout(timer);
  for (const { timer } of saving.values()) clearTimeout(timer);
  waiting.clear();
  saving.clear();
  turns.clear();
  useTrackEdits.setState({ drafts: {} });
}
