import type { Track } from "@/api/types";
import { entry, type QueueEntry, type QueueOrder } from "@/features/player/queue";
import type { QueueSource, Repeat } from "@/features/player/store";

// Where the player stopped, as it is kept between runs, and how it comes back.
// Plain functions over the player's state, so every rule is a test away: what
// is kept, what comes back, and what is refused (another account's queue, an
// old or broken save).
//
// Two parts, because a queue can hold thousands of tracks and the place in it
// changes every second: the queue is written when it changes, the place on
// every track change, pause and seek and every few seconds of play. The place
// names the queue it belongs to; of two places for one queue the later wins.

/** Bumped whenever the shape changes: a save of another version is not read. */
export const RESUME_VERSION = 1;

/** Closer than this to the end, a track counts as heard: the next one waits instead. */
export const END_SLACK_S = 10;

/** Where in the queue the player was. */
export interface PlaceSave {
  version: number;
  /** The queue this place is in (`QueueSave.id`). */
  queueId: string;
  /** When it was taken, in ms since 1970. */
  savedAt: number;
  /** The playing entry, by its place in the queue. */
  index: number;
  /** Seconds into it. */
  position: number;
  /** Entries that have played, by their place in the queue: a shuffle leaves them behind. */
  heard: number[];
}

/** The queue itself. */
export interface QueueSave {
  version: number;
  /** The account that played it: another account never gets it back. */
  userId: number;
  /** Names this queue, for the places taken in it. */
  id: string;
  source: QueueSource | null;
  /** In play order, without the long descriptions nothing in the player shows. */
  tracks: Track[];
  /** Entries put there by hand («Играть следующим»), by place. */
  added: number[];
  /** The list's own order while shuffled, by place; `null` while it plays in that order. */
  original: number[] | null;
  /** What the queue's own source needs to go on (the selection's mood and reasons). */
  selection: unknown;
  /** Where it was when the queue was written. */
  place: PlaceSave;
}

/** What the player keeps of itself. */
export interface Resumable {
  queue: readonly QueueEntry[];
  index: number;
  original: readonly QueueEntry[] | null;
  heard: ReadonlySet<number>;
  source: QueueSource | null;
  position: number;
}

/** A save that passed every check, ready to become the player's state again. */
export interface Restored {
  /** The kept queue's name, so the place written next refers to it. */
  id: string;
  tracks: Track[];
  added: boolean[];
  index: number;
  position: number;
  original: number[] | null;
  heard: number[];
  source: QueueSource | null;
  selection: unknown;
  /** When the place was taken, in ms since 1970. */
  savedAt: number;
}

/** A track without its long texts: nothing in the player shows them, and a long queue stays small. */
export function leanTrack(track: Track): Track {
  if (track.description === null && (track.user?.description ?? null) === null) return track;
  return {
    ...track,
    description: null,
    user: track.user && { ...track.user, description: null },
  };
}

function placesOf(keys: Iterable<number>, at: ReadonlyMap<number, number>): number[] {
  const places: number[] = [];
  for (const key of keys) {
    const place = at.get(key);
    if (place !== undefined) places.push(place);
  }
  return places;
}

const placeByKey = (queue: readonly QueueEntry[]) => new Map(queue.map((e, i) => [e.key, i]));

/** The place to keep now; `null` when nothing is queued. */
export function placeSave(state: Resumable, queueId: string, now: number): PlaceSave | null {
  if (!state.queue[state.index]) return null;
  return {
    version: RESUME_VERSION,
    queueId,
    savedAt: now,
    index: state.index,
    position: Math.round(Math.max(0, state.position) * 10) / 10,
    heard: placesOf(state.heard, placeByKey(state.queue)),
  };
}

/** The queue to keep now, with its place; `null` when nothing is queued. */
export function queueSave(
  state: Resumable,
  userId: number,
  id: string,
  now: number,
  selection: unknown = null,
): QueueSave | null {
  const place = placeSave(state, id, now);
  if (!place) return null;
  const at = placeByKey(state.queue);
  return {
    version: RESUME_VERSION,
    userId,
    id,
    source: state.source,
    tracks: state.queue.map((e) => leanTrack(e.track)),
    added: state.queue.flatMap((e, i) => (e.added ? [i] : [])),
    original: state.original
      ? placesOf(
          state.original.map((e) => e.key),
          at,
        )
      : null,
    selection,
    place,
  };
}

// --- reading back: nothing is trusted that was not checked ---------------------

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown) => value === null || isText(value);
const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** Whether a kept track has everything the player, the queue and the diary read of it. */
export function isTrack(value: unknown): value is Track {
  if (!isObject(value)) return false;
  const { access, user } = value;
  return (
    isNumber(value.id) &&
    isText(value.urn) &&
    isText(value.title) &&
    isNumber(value.durationMs) &&
    value.durationMs >= 0 &&
    isNumber(value.fullDurationMs) &&
    isTextOrNull(value.artworkUrl) &&
    isTextOrNull(value.waveformUrl) &&
    isTextOrNull(value.permalinkUrl) &&
    Array.isArray(value.tags) &&
    isObject(access) &&
    isText(access.policy) &&
    isText(access.monetization) &&
    typeof access.goPlus === "boolean" &&
    typeof access.preview === "boolean" &&
    typeof access.playable === "boolean" &&
    (user === null || (isObject(user) && isNumber(user.id) && isText(user.username)))
  );
}

const BARE_SOURCES = new Set([
  "selection",
  "likes",
  "history",
  "reposts",
  "feed",
  "notifications",
  "downloads",
  "files",
]);
const TITLED_SOURCES = new Set(["artist", "station", "search", "diary", "messages"]);

/** Whether a kept source is one this player knows; an unknown one is simply left unnamed. */
export function isSource(value: unknown): value is QueueSource {
  if (!isObject(value) || !isText(value.kind)) return false;
  if (BARE_SOURCES.has(value.kind)) return true;
  if (TITLED_SOURCES.has(value.kind)) return isText(value.title);
  if (value.kind === "playlist") {
    return isText(value.title) && (value.id === undefined || isNumber(value.id));
  }
  return false;
}

/** Places that fit a queue of `length`, each once, in their order. */
function placesWithin(value: unknown, length: number): number[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<number>();
  for (const place of value) {
    if (!Number.isInteger(place) || place < 0 || place >= length) return null;
    seen.add(place);
  }
  return [...seen];
}

function placeOf(value: unknown, queueId: string, length: number): PlaceSave | null {
  if (!isObject(value) || value.version !== RESUME_VERSION || value.queueId !== queueId)
    return null;
  const heard = placesWithin(value.heard, length);
  const { index, position, savedAt } = value;
  if (!isNumber(index) || !Number.isInteger(index) || index < 0 || index >= length) return null;
  if (!isNumber(position) || position < 0 || !isNumber(savedAt) || !heard) return null;
  return { version: RESUME_VERSION, queueId, savedAt, index, position, heard };
}

/**
 * Where to pick up: the place that was kept, unless the track was all but
 * over — then the next one from its start (as its end would have done), or
 * this one again from its start when nothing follows.
 */
function pickUp(place: PlaceSave, tracks: readonly Track[], repeat: Repeat) {
  const track = tracks[place.index] as Track;
  const length = track.durationMs / 1000;
  const position = Math.min(place.position, length);
  if (position <= 0 || position < length - END_SLACK_S) return { index: place.index, position };
  if (repeat === "one") return { index: place.index, position: 0 };
  if (place.index + 1 < tracks.length) return { index: place.index + 1, position: 0 };
  if (repeat === "all") return { index: 0, position: 0 };
  return { index: place.index, position: 0 };
}

/** The account a kept queue belongs to, if it names one. */
export function ownerOf(kept: { queue: unknown }): number | null {
  return isObject(kept.queue) && isNumber(kept.queue.userId) ? kept.queue.userId : null;
}

/**
 * Turns what was kept back into a queue for `userId`, or `null`: nothing kept,
 * another account's queue, a save of another version, or one that does not
 * hold together. `repeat` says where a track at its very end goes on to.
 */
export function restoredFrom(
  kept: { queue: unknown; place: unknown },
  userId: number,
  repeat: Repeat = "off",
): Restored | null {
  const save = kept.queue;
  if (!isObject(save) || save.version !== RESUME_VERSION || save.userId !== userId) return null;
  const { id, tracks } = save;
  if (!isText(id) || !Array.isArray(tracks) || tracks.length === 0 || !tracks.every(isTrack)) {
    return null;
  }
  const added = placesWithin(save.added, tracks.length);
  const original = save.original === null ? null : placesWithin(save.original, tracks.length);
  if (!added || (save.original !== null && !original)) return null;

  // The queue's own place, or the place file's when it is for this queue and later.
  const own = placeOf(save.place, id, tracks.length);
  const later = placeOf(kept.place, id, tracks.length);
  const place = later && (!own || later.savedAt >= own.savedAt) ? later : own;
  if (!place) return null;

  const { index, position } = pickUp(place, tracks, repeat);
  const flags = new Set(added);
  return {
    id,
    tracks,
    added: tracks.map((_, i) => flags.has(i)),
    index,
    position,
    original,
    heard: [...new Set([...place.heard, index])],
    source: isSource(save.source) ? save.source : null,
    selection: save.selection ?? null,
    savedAt: place.savedAt,
  };
}

/** The restored queue as the player holds it: fresh entries, the list's own order and what was heard. */
export function queueOf(restored: Restored): QueueOrder & { heard: Set<number> } {
  const queue = restored.tracks.map((track, i) => entry(track, restored.added[i] ?? false));
  const at = (place: number) => queue[place] as QueueEntry;
  return {
    queue,
    index: restored.index,
    original: restored.original?.map(at) ?? null,
    heard: new Set(restored.heard.map((place) => at(place).key)),
  };
}
