import { create } from "zustand";
import { type KeptResume, resumeForget, resumeKeep, resumeRead } from "@/api/resume";
import {
  ownerOf,
  placeSave,
  queueOf,
  queueSave,
  type Restored,
  restoredFrom,
} from "@/features/player/resume";
import { currentTrack, type QueueOptions, usePlayer } from "@/features/player/store";
import { useProblems } from "@/features/problems/store";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { resumeSelection, saveSelection } from "@/features/selection/session";

// «Продолжить с места»: after a restart the queue the last run left is back,
// paused where it stopped, with where it came from, and nothing plays until
// asked. The shell starts this when it opens: what was kept is put back into
// the player, and from then on it is kept — the queue when it changes, the
// place on every track change, pause and seek and every few seconds of play,
// never on every tick. Writes go to Rust one after another, each with the
// player as it is by then, so a burst of changes is one write.

/** While playing, the place is written at most this often. */
export const PLACE_EVERY_MS = 5_000;
/** How long «Продолжил с 3:41» stays when nothing takes it away sooner. */
export const HINT_MS = 6_000;
/** Problems are filed under this id (as `action:resume`). */
const PROBLEM = "resume";

type State = ReturnType<typeof usePlayer.getState>;

interface ResumeView {
  /** Where the player picked up after the restart, in seconds, while the hint shows. */
  hint: number | null;
  /** The track that came back and when it had stopped, until it plays again. */
  stopped: { trackId: number; savedAt: number } | null;
}

/** What the restart brought back, for the hint in the player and «Продолжить» on the home screen. */
export const useResume = create<ResumeView>()(() => ({ hint: null, stopped: null }));

const NOTHING: KeptResume = { queue: null, place: null };

interface Reading {
  promise: Promise<KeptResume>;
  /** The answer, once it is here. */
  value: KeptResume | null;
}

/** A read started before the shell opened, waiting to be used. */
let early: Reading | null = null;
/** The account whose queue is kept; `null` while nobody's is. */
let owner: number | null = null;
/** What the queue file holds: the queue it was written from (by reference) and its name. */
let onDisk: Pick<State, "queue" | "original" | "source"> & { id: string } = blank();
let wantQueue = false;
let wantPlace = false;
/** A write is waiting in the chain; changes until it runs ride along with it. */
let queued = false;
let lastPlaceAt = 0;
/** A write failed and «Что не так» says so, until one gets through. */
let failing = false;
let chain: Promise<void> = Promise.resolve();
let hintTimer: ReturnType<typeof setTimeout> | null = null;

function blank() {
  return { queue: [], original: null, source: null, id: "" };
}

function failed(error: unknown, reading: boolean) {
  if (failing) return;
  failing = true;
  actionFailed(
    PROBLEM,
    reading
      ? actionWords(
          "Очередь с прошлого раза не открылась",
          "Плеер начал с пустого места, а музыка играет как обычно.",
          error,
        )
      : actionWords(
          "Место в очереди не запоминается",
          "После перезапуска плеер не вспомнит очередь и где ты остановился. Музыка играет как обычно.",
          error,
        ),
    error,
  );
}

/** Runs `job` after everything asked before it. */
function later(job: () => Promise<void>) {
  chain = chain.then(job).then(
    () => {
      if (!failing) return;
      failing = false;
      useProblems.getState().resolve(`action:${PROBLEM}`);
    },
    (error: unknown) => failed(error, false),
  );
}

function startReading(): Reading {
  const reading: Reading = { promise: Promise.resolve(NOTHING), value: null };
  // After whatever was asked before it, so a read never overtakes a forget.
  reading.promise = chain
    .then(resumeRead)
    .catch((error: unknown) => {
      failed(error, true);
      return NOTHING;
    })
    .then((kept) => {
      reading.value = kept;
      return kept;
    });
  return reading;
}

/**
 * Starts reading what was kept while the app still asks who is signed in, so
 * the shell finds it at hand. Resolves once it is read.
 */
export function preloadResume(): Promise<unknown> {
  try {
    // The first version kept one track in the window's own storage; nothing reads it any more.
    localStorage.removeItem("cloudify.resume");
  } catch {
    // No storage, nothing to tidy.
  }
  early ??= startReading();
  return early.promise;
}

const holds = (s: State) =>
  onDisk.id !== "" &&
  onDisk.queue === s.queue &&
  onDisk.original === s.original &&
  onDisk.source === s.source;

/** Writes what changed, from the player as it is by now. */
async function flush() {
  const user = owner;
  if (user === null) return;
  const s = usePlayer.getState();
  const now = Date.now();
  if (!currentTrack(s)) {
    // Stopped (signing out, another account): nothing to pick up next time.
    wantQueue = false;
    wantPlace = false;
    onDisk = blank();
    await resumeForget();
    return;
  }
  if (wantQueue || !holds(s)) {
    wantQueue = false;
    wantPlace = false;
    const id = crypto.randomUUID();
    const selection =
      s.source?.kind === "selection" ? saveSelection(s.queue.map((e) => e.track)) : null;
    const save = queueSave(s, user, id, now, selection);
    if (!save) return;
    onDisk = { queue: s.queue, original: s.original, source: s.source, id };
    lastPlaceAt = now;
    try {
      await resumeKeep("queue", save);
    } catch (error) {
      // Written again with the next change.
      onDisk = blank();
      throw error;
    }
    return;
  }
  if (wantPlace) {
    wantPlace = false;
    const save = placeSave(s, onDisk.id, now);
    if (!save) return;
    lastPlaceAt = now;
    await resumeKeep("place", save);
  }
}

function schedule() {
  if (queued) return;
  queued = true;
  later(async () => {
    queued = false;
    await flush();
  });
}

function clearHint() {
  if (hintTimer) clearTimeout(hintTimer);
  hintTimer = null;
  useResume.setState({ hint: null, stopped: null });
}

/** Hears the player: what changed decides what is written. */
function watch(s: State, prev: State) {
  const view = useResume.getState();
  // Taken in hand (played, sought, another track) or gone: the hint has said its piece.
  if (
    (view.hint !== null || view.stopped !== null) &&
    (s.playing ||
      s.seekId !== prev.seekId ||
      s.loadId !== prev.loadId ||
      s.index !== prev.index ||
      !currentTrack(s))
  ) {
    clearHint();
  }
  if (owner === null) return;
  if (s.queue !== prev.queue || s.original !== prev.original || s.source !== prev.source) {
    wantQueue = true;
  } else if (
    s.index !== prev.index ||
    s.heard !== prev.heard ||
    s.playing !== prev.playing ||
    s.seekId !== prev.seekId
  ) {
    wantPlace = true;
  } else if (
    s.position !== prev.position &&
    s.playing &&
    Date.now() - lastPlaceAt >= PLACE_EVERY_MS
  ) {
    wantPlace = true;
  } else {
    return;
  }
  schedule();
}

/** What the player needs to go on with a restored queue: the selection refills itself. */
function optionsFor(restored: Restored): QueueOptions {
  return restored.source?.kind === "selection"
    ? resumeSelection(restored.selection, restored.tracks)
    : {};
}

/** Puts what was kept back into an empty player; `true` when it did. */
function restore(kept: KeptResume, userId: number): boolean {
  const player = usePlayer.getState();
  if (player.index >= 0) return false;
  const restored = restoredFrom(kept, userId, player.repeat);
  if (!restored) {
    // Kept but unreadable (an old version, a broken file, a place without its
    // queue): forgotten. Another account's queue stays theirs, for when they
    // sign in again.
    const someone = ownerOf(kept);
    const anything = kept.queue !== null || kept.place !== null;
    if (anything && (someone === null || someone === userId)) later(resumeForget);
    return false;
  }
  const order = queueOf(restored);
  if (!player.restore(order, restored.source, restored.position, optionsFor(restored))) {
    return false;
  }
  onDisk = {
    queue: order.queue,
    original: order.original,
    source: restored.source,
    id: restored.id,
  };
  lastPlaceAt = Date.now();
  const track = restored.tracks[restored.index];
  useResume.setState({
    hint: restored.position >= 1 ? restored.position : null,
    stopped: track ? { trackId: track.id, savedAt: restored.savedAt } : null,
  });
  if (hintTimer) clearTimeout(hintTimer);
  hintTimer = setTimeout(() => {
    hintTimer = null;
    useResume.setState({ hint: null });
  }, HINT_MS);
  return true;
}

/**
 * Puts back the queue `userId` left last time and keeps it from now on.
 * Returns the function that stops keeping.
 */
export function startResume(userId: number): () => void {
  owner = userId;
  const reading = early ?? startReading();
  early = null;
  let live = true;
  let stopWatching: (() => void) | null = null;

  const begin = (kept: KeptResume) => {
    if (!live) return;
    const s = usePlayer.getState();
    // Something was started before the answer came: it is written at once instead.
    if (!restore(kept, userId) && currentTrack(s) && !holds(s)) {
      wantQueue = true;
      schedule();
    }
    stopWatching = usePlayer.subscribe(watch);
  };
  // Read before the shell opened: put back before the first frame, with no empty player first.
  if (reading.value) begin(reading.value);
  else void reading.promise.then(begin);

  // The window going away: one last place, if there is time for it (tests have no window).
  const page = typeof window === "undefined" ? null : window;
  const leaving = () => {
    if (!currentTrack(usePlayer.getState())) return;
    wantPlace = true;
    schedule();
  };
  page?.addEventListener("pagehide", leaving);

  return () => {
    live = false;
    stopWatching?.();
    page?.removeEventListener("pagehide", leaving);
    if (owner === userId) owner = null;
  };
}

/** Forgets the kept queue (signing out, another account): the next run starts empty. */
export function forgetResume() {
  onDisk = blank();
  wantQueue = false;
  wantPlace = false;
  clearHint();
  later(resumeForget);
}

/** Resolves once everything asked so far has been written (or has failed). */
export function resumeWritten(): Promise<void> {
  return chain;
}
