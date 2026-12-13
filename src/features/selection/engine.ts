import type { SoundAlike } from "@/api/sound";
import type { Track } from "@/api/types";
import { shuffled } from "@/features/library/shuffle";
import { proxyReady } from "@/features/proxy/store";
import {
  fitsActivity,
  type Moment,
  type MomentTaste,
  momentLean,
  soundMoodLean,
  strictActivity,
} from "@/features/selection/context";
import { isCalm, isUpbeat, type MoodId } from "@/features/selection/moods";
import { placeOf, random } from "@/features/selection/random";
import {
  ALIKE_SAYS,
  type Alike,
  type AlikeRequest,
  alikeOf,
  alikeRequestOf,
  SOUND_PLAYS,
  type Sounds,
  soundLean,
  soundOpinion,
  soundsCalm,
  soundsUpbeat,
  soundTaste,
  soundTasteOf,
} from "@/features/selection/sound";
import {
  affinity,
  type Evidence,
  known,
  LONG_S,
  refused,
  type Taste,
} from "@/features/selection/taste";

// «Подборка»: tracks from several sources, a score for each from what you did
// with it (the listening diary), and a queue that mixes the familiar and the
// new the way the slider says. Rules you can read, and no model ranks anything.
//
// With nothing in the diary and nothing steered, it is exactly the first
// version: your likes shuffled, two of them, then one track from SoundCloud's
// radio. One rule on top: a new track of fifteen minutes or more (a DJ set, a
// podcast) waits until you have shown you hear long ones out. What the diary
// teaches comes in gradually: after 30 plays it has half the say, after 300
// almost all of it.
//
// On top of the diary's long memory sits this session's short one: what you
// heard out, liked, left or pressed in the last half hour or so leans at once
// (by artist, by genre, by the radio it grew from, by sound) and fades by
// itself. Once anything is learned or steered the queue also behaves like a
// wave: a favourite you really hear out opens it, SoundCloud's own ranking of
// a radio says which new tracks are closest, newer likes weigh a bit more than
// old ones, and one artist plays at most twice in any twelve tracks.

/** Where a candidate comes from. */
export type SourceId = "likes" | "history" | "winter" | "yearAgo" | "stations" | "related";
export type Side = "familiar" | "new";

export const SOURCES: readonly SourceId[] = [
  "likes",
  "history",
  "winter",
  "yearAgo",
  "stations",
  "related",
];

export const SIDE: Readonly<Record<SourceId, Side>> = {
  likes: "familiar",
  history: "familiar",
  winter: "familiar",
  yearAgo: "familiar",
  stations: "new",
  related: "new",
};

/**
 * How often each source fills its side's places when all are «как обычно»:
 * likes lead the familiar side, the radio and related tracks share the new one.
 */
const BASE_WEIGHT: Readonly<Record<SourceId, number>> = {
  likes: 4,
  history: 2,
  winter: 1,
  yearAgo: 1,
  stations: 1,
  related: 1,
};

export interface SourceSetting {
  on: boolean;
  /** 1 as usual; 0.5 less often, 2 more often. */
  weight: number;
}

export interface SelectionSettings {
  /** How much of the queue is new, in twelfths: 0 only the familiar, 12 only the new. */
  novelty: number;
  sources: Readonly<Record<SourceId, SourceSetting>>;
}

export const NOVELTY_STEPS = 12;
/**
 * Two new tracks in three. «Моя волна» as it is by default plays almost no
 * likes (they are its «Любимое» setting) — new tracks, mostly by artists you
 * know and their neighbours (checked on the owner's account, 2026-12-11). Ours
 * keeps a third familiar: SoundCloud's radios are a thinner source than Yandex's.
 */
export const DEFAULT_NOVELTY = 8;

export const DEFAULT_SETTINGS: SelectionSettings = {
  novelty: DEFAULT_NOVELTY,
  sources: {
    likes: { on: true, weight: 1 },
    history: { on: true, weight: 1 },
    winter: { on: true, weight: 1 },
    yearAgo: { on: true, weight: 1 },
    stations: { on: true, weight: 1 },
    related: { on: true, weight: 1 },
  },
};

/** What a radio or a related list grew from, and why that track. */
export interface Seed {
  track: Track;
  /** Heard to the end lately; played last; the latest like; «больше такого»; started from it. */
  reason: "finished" | "played" | "liked" | "more" | "from";
  /** When that happened, if known. */
  at: number | null;
}

/** One source's candidates. A radio and a related list carry the track they grew from. */
export interface Pool {
  source: SourceId;
  seed?: Seed | null | undefined;
  tracks: readonly Track[];
  /** How many times each was heard in the window it comes from (last winter, a year ago). */
  heard?: ReadonlyMap<number, number> | undefined;
}

/**
 * A press in the player while the selection plays, or an early skip. Lasts the
 * session. «from» is the track a selection was started from («подборка по
 * треку»): it leans like «больше такого», a little harder, and fades the same way.
 */
export interface Steer {
  kind: "more" | "less" | "skip" | "from";
  track: Track;
  /** The track the steered one's radio or related list grew from, if it came from one. */
  from: number | null;
  at: number;
}

/**
 * Something heard while the selection played, this session: the short memory
 * on top of the diary's long one. It leans at once and fades within an hour or so.
 */
export interface SessionPlay {
  track: Track;
  /** Heard to the end (or left in its last quarter); liked while it played; left in the middle. */
  how: "finished" | "liked" | "mid";
  /** The track its radio or related list grew from, if it came from one. */
  from: number | null;
  at: number;
}

/** One fact behind a pick, worked out here; the «почему» line only words it. */
export type Fact =
  /** Close to a track «больше такого» was pressed on. */
  | { kind: "more"; track: Track }
  /** Close to the track the selection was started from. */
  | { kind: "from"; track: Track }
  /** By the artist of a track liked a moment ago, in this session. */
  | { kind: "likedNow"; track: Track }
  | { kind: "liked" }
  | { kind: "station"; seed: Seed }
  | { kind: "related"; seed: Seed }
  | { kind: "history"; at: number | null }
  | { kind: "winter"; times: number }
  | { kind: "yearAgo"; times: number }
  /** Heard to the end (or started over) `times` of `of` plays. */
  | { kind: "finished"; times: number; of: number }
  | { kind: "again"; times: number }
  /** Heard to the end more than once, and not since then. */
  | { kind: "missed"; at: number }
  /** An artist you hear to the end. */
  | { kind: "artist"; name: string; finished: number; plays: number }
  /** An artist that is not in your likes or your diary. */
  | { kind: "stranger" }
  /** Sounds like what you hear to the end (measured from the audio); its tempo when known. */
  | { kind: "sound"; bpm: number | null }
  /** Sounds, by its print, most like this track you hear to the end. */
  | { kind: "soundsLike"; track: Track }
  /** Nothing learned yet: the rules the selection starts with. */
  | { kind: "rules" };

export interface Pick {
  track: Track;
  source: SourceId;
  seed: Seed | null;
  facts: readonly Fact[];
}

export interface SelectionInput {
  likes: readonly Track[];
  /** SoundCloud's own play history, latest first: its first thirty count as just played. */
  history: readonly Track[];
  pools: readonly Pool[];
  /** What the diary taught; `null` (or nothing in it) is the cold start. */
  taste: Taste | null;
  steers?: readonly Steer[] | undefined;
  /** «Не то» and early skips: never offered again. */
  skipped: ReadonlySet<number>;
  /**
   * Artists and genres left out for today («без этого артиста на сегодня»):
   * an artist by account, and by name (see {@link nameKey}) for re-uploads
   * that name them in the title.
   */
  hidden?:
    | {
        artists: ReadonlySet<number>;
        names?: ReadonlySet<string> | undefined;
        genres: ReadonlySet<string>;
      }
    | undefined;
  /** Already in the queue: not offered twice. */
  exclude?: ReadonlySet<number> | undefined;
  mood: MoodId;
  settings?: SelectionSettings | undefined;
  seed: number;
  now?: number | undefined;
  /** Places from an earlier build, so a rebuild moves only what changed. */
  places?: ReadonlyMap<number, number> | undefined;
  /** What plays just before this queue, latest last: its artists are kept apart from the start. */
  before?: readonly Track[] | undefined;
  /** How tracks sound, where it was measured: moods judge by it, a learned selection leans by it. */
  sounds?: Sounds | undefined;
  /** The moment: part of the day, what you are doing, the weather, the mood sliders. */
  moment?: Moment | undefined;
  /** The diary's plays at moments like this one. */
  momentTaste?: MomentTaste | null | undefined;
  /** What was heard out, liked and left in this session: the short memory. */
  session?: readonly SessionPlay[] | undefined;
  /**
   * An outside lean, −1 (away) … +1 (towards), for signals this engine does not
   * work out itself — e.g. how well a track's description matches what was
   * asked for in words. Leans from the first play, like the mood sliders.
   */
  describedBy?: ((track: Track) => number) | undefined;
  /** An outside «не сегодня» for whole kinds of music («только фонк»): true leaves the track out. */
  keepOut?: ((track: Track) => boolean) | undefined;
  /**
   * How alike the candidates sound, by their prints, to what the diary says you
   * keep and leave (the request: {@link alikeRequest}). Only where the app can
   * hear; without it the three measured numbers lean alone.
   */
  alike?: SoundAlike | null | undefined;
  /** The same for this session's kept and left tracks (the request: {@link sessionAlikeRequest}). */
  sessionAlike?: SoundAlike | null | undefined;
  /** Track id → twin group: one recording uploaded more than once is one song. */
  twins?: ReadonlyMap<number, number> | undefined;
}

export interface SourceCount {
  /** Candidates the source offered after the rules (what can play, what is not refused). */
  offered: number;
  /** How many of them are in this queue. */
  picked: number;
}

export interface Selection {
  picks: Pick[];
  /** Each candidate's place, to hand back for a rebuild. */
  places: ReadonlyMap<number, number>;
  /** How much of the score is learned, 0 (nothing yet) to almost 1. */
  learned: number;
  sources: Readonly<Record<SourceId, SourceCount>>;
}

/** A mood needs at least this many matching tracks, or it honestly says it found none. */
export const MIN_MOOD_TRACKS = 5;
export const MAX_QUEUE = 200;
/** SoundCloud history's first tracks count as just played. */
const RECENT = 30;
/** The diary's plays this recent count as just played. */
const RECENT_MS = 24 * 3_600_000;
const DAY_MS = 86_400_000;
/** Plays after which what was learned has half the say (spec 26's k). */
export const LEARNING_PLAYS = 30;
/** Doubt before the counts speak: a few plays lean little. */
const TRACK_PRIOR = 2;
const ARTIST_PRIOR = 4;
/** An artist's lean counts for a bit more than half of a track's own. */
const ARTIST_SHARE = 0.6;
/** A favourite not heard for a month comes forward a little. */
const MISSED_DAYS = 30;
const MISSED_BONUS = 0.3;
/** Learned queues keep an artist out of the next three places… */
const SPREAD = 3;
/** …and play one artist at most twice in any twelve tracks. */
const ARTIST_WINDOW = 12;
const ARTIST_MOST = 2;
/**
 * In those twelve, one genre at most half, and one radio or related list (what
 * grew from one track) at most a quarter: a like or «больше такого» brings more
 * of it, and the rest of the music still comes between. The genre rule needs
 * at least three genres on offer: with two, half of each is just the plain mix.
 */
const GENRE_MOST = 6;
const GENRES_FOR_RULE = 3;
const SEED_MOST = 3;
/** This session's presses and plays count half after this long… */
const SESSION_HALF_MS = 30 * 60_000;
/** …but a skip is «не сейчас» more often than «не нравится»: it fades three times as fast. */
const SKIP_HALF_MS = 10 * 60_000;
/**
 * However many presses and plays agree, the session moves a track at most this
 * far (a track's own place spans 0…1). One press tilts what comes next; it
 * takes several saying the same to turn it. «Не то» is apart: it is meant.
 */
const SESSION_MOST = 0.45;
/** Ones faded below this say nothing any more. */
const SESSION_QUIET = 0.05;
/** A session's genre leans at most this much either way. */
const SESSION_GENRE_MOST = 0.5;
/** How much the session's own sound leans, and how many kept tracks it takes. */
const SESSION_SOUND_SHARE = 0.5;
const SESSION_SOUND_TRACKS = 2;
/** SoundCloud ranks a radio and a related list: the top of the list leans this much… */
const NEAR_SHARE = 0.6;
/** …and a track more than one list offers, this much per extra list (two at most). */
const AGREE_SHARE = 0.2;
/** The newest like leans this much, halving every hundred and fifty likes back (scaled by what was learned). */
const FRESH_LIKE = 0.12;
const FRESH_LIKES = 150;
/**
 * A like already says yes: hearing it out often is no reason to hear it again
 * sooner, so its own record leans it forward at most this much…
 */
const LIKED_OWN_MOST = 0.15;
/** …and a like that has rested comes forward this much: never heard here, all of it; heard two weeks ago, half. */
const LIKE_REST = 0.35;
const LIKE_REST_DAYS = 14;
/** An outside lean (`describedBy`) counts this much against a track's own record (1). */
const DESCRIBED_SHARE = 0.5;
/** The opening track is one of the few strongest familiar ones: within this share of the best. */
const OPEN_SHARE = 0.75;
const OPEN_FEW = 5;
const OPEN_LEAST = 0.3;
/** How far down a source's list to look for another artist: far enough for a library of favourites. */
const LOOK = 600;
/**
 * Radios and related lists are full of hour-long DJ sets and podcasts, and one
 * from a stranger derails an endless mix. A new one that long waits until the
 * diary has seen this many long plays heard out: once could be chance, twice is
 * a habit. A «больше такого» or «подборка по треку» on a long track lets them in
 * at once: that was asked for. Your likes and what you already hear are never held back.
 */
const LONG_HEARD_ENOUGH = 2;
/** At least {@link LONG_S} long: a set or a podcast rather than a song. */
const long = (track: Track) => track.durationMs >= LONG_S * 1000;
/** A recent track goes behind everything else. */
const BACK = 10;
/** How much a track's sound leans, against a track's own record (1). */
const SOUND_SHARE = 0.6;
/** A lean by sound this strong is worth saying in the «почему» line. */
const SOUND_SAYS = 0.25;
const NO_SOUNDS: Sounds = new Map();
/** How much heard-out-at-times-like-this leans, against a track's own record (1). */
const MOMENT_SHARE = 0.7;

const NONE: ReadonlySet<number> = new Set();

/** How a press or a session play pulls on the tracks like it: by artist, by the list it grew, by genre, by sound. */
interface Pull {
  artist: number;
  /** Grown from that very track (its radio, its related list). */
  child: number;
  /** From the same list that track came from. */
  sibling: number;
  genre: number;
  sound: number;
}

const PULL: Readonly<Record<Steer["kind"] | SessionPlay["how"], Pull>> = {
  more: { artist: 0.5, child: 0.4, sibling: 0.15, genre: 0.12, sound: 0.6 },
  from: { artist: 0.6, child: 0.5, sibling: 0.2, genre: 0.15, sound: 0.7 },
  liked: { artist: 0.4, child: 0.3, sibling: 0.1, genre: 0.1, sound: 0.5 },
  finished: { artist: 0.15, child: 0.2, sibling: 0.05, genre: 0.04, sound: 0.3 },
  mid: { artist: -0.1, child: 0, sibling: -0.03, genre: -0.02, sound: -0.15 },
  skip: { artist: -0.2, child: 0, sibling: -0.06, genre: -0.04, sound: -0.25 },
  less: { artist: -1.5, child: 0, sibling: -0.3, genre: -0.25, sound: -1 },
};

/** A press or a session play, with how much of it is left after fading. */
interface Signal {
  id: number;
  artist: number | null;
  genre: string;
  from: number | null;
  pull: Pull;
  weight: number;
  track: Track;
  kind: Steer["kind"] | SessionPlay["how"];
}

const genreOf = (track: Track) => (track.genre ?? "").trim().toLowerCase();

/** How much of a session press or play is left `now`: half after half an hour (a skip: ten minutes). */
export function sessionFade(at: number, now: number, half = SESSION_HALF_MS): number {
  return 0.5 ** (Math.max(0, now - at) / half);
}

/**
 * What this session kept and left, as a request about prints: each press and
 * play with how much is left of it after fading, times how much it pulls by
 * sound — the same numbers the session's own sound lean is learned from.
 */
export function sessionAlikeRequest(
  steers: readonly Steer[],
  session: readonly SessionPlay[],
  now: number,
  likedIds: ReadonlySet<number>,
): AlikeRequest {
  const weights = new Map<number, number>();
  for (const signal of signalsOf(steers, session, now, likedIds)) {
    weights.set(signal.id, (weights.get(signal.id) ?? 0) + signal.weight * signal.pull.sound);
  }
  return alikeRequestOf(weights);
}

function signalsOf(
  steers: readonly Steer[],
  session: readonly SessionPlay[],
  now: number,
  likedIds: ReadonlySet<number>,
): Signal[] {
  const out: Signal[] = [];
  const add = (track: Track, kind: Signal["kind"], from: number | null, at: number) => {
    // Skipping a track you like is «не сейчас»: it moves that track, not its artist or genre.
    if (kind === "skip" && likedIds.has(track.id)) return;
    const weight = sessionFade(at, now, kind === "skip" ? SKIP_HALF_MS : SESSION_HALF_MS);
    if (weight < SESSION_QUIET) return;
    out.push({
      id: track.id,
      artist: artistOf(track),
      genre: genreOf(track),
      from,
      pull: PULL[kind],
      weight,
      track,
      kind,
    });
  };
  for (const steer of steers) add(steer.track, steer.kind, steer.from, steer.at);
  for (const play of session) add(play.track, play.how, play.from, play.at);
  return out;
}

/**
 * Whether this account can hear the track here at all. A track SoundCloud
 * closes for this region still counts when the person's own proxy is set up
 * and on: it may open through it (and is skipped like any other if it does not).
 */
export function canPlay(track: Track): boolean {
  return canPlayHere(track) || proxyReady();
}

/** The same without the proxy: what the selection picks from (it never goes hunting). */
export function canPlayHere(track: Track): boolean {
  return track.access.playable && track.access.policy !== "block";
}

const artistOf = (track: Track): number | null => track.user?.id ?? null;

function unique(tracks: Iterable<Track>, keep: (track: Track) => boolean): Track[] {
  const seen = new Set<number>();
  const out: Track[] = [];
  for (const track of tracks) {
    if (seen.has(track.id) || !keep(track)) continue;
    seen.add(track.id);
    out.push(track);
  }
  return out;
}

interface Candidate {
  track: Track;
  source: SourceId;
  seed: Seed | null;
  place: number;
  /** Lower plays sooner: the place, moved by what was learned and steered. */
  value: number;
}

/**
 * Builds the queue. Deterministic: the same input and seed give the same
 * queue, and with an empty diary it is the first version's queue.
 */
export function select(input: SelectionInput): Selection {
  const settings = input.settings ?? DEFAULT_SETTINGS;
  const now = input.now ?? Date.now();
  const steers = input.steers ?? [];
  const session = input.session ?? [];
  const describedBy = input.describedBy;
  const taste = input.taste && input.taste.plays > 0 ? input.taste : null;
  const learned = taste ? taste.plays / (taste.plays + LEARNING_PLAYS) : 0;
  const cold = learned === 0 && steers.length === 0 && session.length === 0 && !describedBy;
  const sounds = input.sounds ?? NO_SOUNDS;
  const heard = soundTaste(taste, sounds);
  // Where a track has a print, it leans by it beside the three numbers, with the same say.
  const alike = alikeOf(input.alike, SOUND_PLAYS);
  const sessionAlike = alikeOf(input.sessionAlike, SESSION_SOUND_TRACKS);
  const songKeys = songKeysOf(input.twins);
  /** The three numbers' opinion of a track; none when it was not measured or nothing is learned. */
  const moment = input.moment;
  const exclude = input.exclude ?? NONE;
  const on = (source: SourceId) => settings.sources[source].on;
  const evidence = (id: number) => taste?.tracks.get(id);
  const artistEvidence = (track: Track) => {
    const artist = artistOf(track);
    return artist === null ? undefined : taste?.artists.get(artist);
  };

  const sentAway = new Set(steers.filter((s) => s.kind === "less").map((s) => s.track.id));
  const hidden = input.hidden;
  const leftOut = (track: Track) => {
    if (!hidden) return false;
    const artist = artistOf(track);
    if (artist !== null && hidden.artists.has(artist)) return true;
    if (hidden.genres.has(genreOf(track))) return true;
    const names = hidden.names;
    return names !== undefined && names.size > 0 && artistNames(track).some((n) => names.has(n));
  };
  // A Go+ preview is half a minute of a song: fine when picked by hand, not in an endless mix.
  const usable = (track: Track) =>
    canPlayHere(track) &&
    !track.access.preview &&
    !input.skipped.has(track.id) &&
    !sentAway.has(track.id) &&
    !leftOut(track) &&
    !input.keepOut?.(track) &&
    !refused(evidence(track.id), likedIds.has(track.id)) &&
    !exclude.has(track.id);

  const likedIds = new Set(input.likes.map((track) => track.id));
  // A re-upload of a song you liked, or just played, is not new to you, whoever uploaded it.
  const heardSongs = new Set([...input.likes, ...input.history.slice(0, RECENT)].flatMap(songKeys));
  const recent = new Set(input.history.slice(0, RECENT).map((track) => track.id));
  if (taste) {
    for (const [id, e] of taste.tracks) if (now - e.lastAt < RECENT_MS) recent.add(id);
  }

  const places = new Map<number, number>();
  const given = input.places;
  const next = random(input.seed);
  const placeFor = (id: number) => given?.get(id) ?? placeOf(input.seed, id);

  // The familiar side: your likes, recently played ones last…
  const likes = on("likes") ? unique(input.likes, usable) : [];
  if (given) {
    for (const track of likes) places.set(track.id, placeFor(track.id));
  } else {
    const order = [
      ...shuffled(
        likes.filter((track) => !recent.has(track.id)),
        next,
      ),
      ...shuffled(
        likes.filter((track) => recent.has(track.id)),
        next,
      ),
    ];
    order.forEach((track, i) => {
      places.set(track.id, i / order.length);
    });
  }

  // …then what the diary says you hear to the end: history, last winter, a year ago.
  const familiar = new Map<number, { source: SourceId; pool: Pool | null; track: Track }>();
  for (const track of likes) familiar.set(track.id, { source: "likes", pool: null, track });
  const welcome = (pool: Pool, track: Track) => {
    if (pool.source !== "history") return true;
    // History is only what you have been hearing out: the diary has to say so.
    const own = evidence(track.id);
    if (own) return affinity(own, TRACK_PRIOR) > 0.15;
    const artist = artistEvidence(track);
    return artist !== undefined && affinity(artist, ARTIST_PRIOR) > 0.25;
  };
  for (const pool of input.pools) {
    if (SIDE[pool.source] !== "familiar" || pool.source === "likes" || !on(pool.source)) continue;
    for (const track of pool.tracks) {
      if (familiar.has(track.id) || recent.has(track.id) || !usable(track)) continue;
      if (on("likes") && likedIds.has(track.id)) continue;
      if (!welcome(pool, track)) continue;
      familiar.set(track.id, { source: pool.source, pool, track });
      places.set(track.id, placeFor(track.id));
    }
  }

  // The new side: the radio and related tracks, without what you like, just
  // heard, or already know from the diary.
  const newPools = input.pools.filter((pool) => SIDE[pool.source] === "new" && on(pool.source));
  const origin = new Map<number, Pool>();
  // How close SoundCloud says each one is (the top of its list), and how many lists agree.
  const near = new Map<number, { near: number; lists: number }>();
  for (const pool of newPools) {
    const inThis = new Set<number>();
    pool.tracks.forEach((track, i) => {
      if (!origin.has(track.id)) origin.set(track.id, pool);
      if (inThis.has(track.id)) return;
      inThis.add(track.id);
      const closeness = 1 - i / pool.tracks.length;
      const seen = near.get(track.id);
      if (seen) {
        seen.near = Math.max(seen.near, closeness);
        seen.lists += 1;
      } else near.set(track.id, { near: closeness, lists: 1 });
    });
  }
  const longWelcome =
    (taste?.longHeard ?? 0) >= LONG_HEARD_ENOUGH ||
    steers.some((s) => (s.kind === "more" || s.kind === "from") && long(s.track));
  const fresh = unique(
    newPools.flatMap((pool) => pool.tracks),
    (track) =>
      usable(track) &&
      (longWelcome || !long(track)) &&
      !likedIds.has(track.id) &&
      !songKeys(track).some((key) => heardSongs.has(key)) &&
      !recent.has(track.id) &&
      !familiar.has(track.id) &&
      !known(evidence(track.id)),
  );
  if (given) {
    for (const track of fresh) places.set(track.id, placeFor(track.id));
  } else {
    shuffled(fresh, next).forEach((track, i) => {
      places.set(track.id, i / fresh.length);
    });
  }

  // What the diary taught, and what was pressed this session.
  // How much the like rules below moved each like: the opening track is chosen without them.
  const likeShift = new Map<number, number>();
  const lean = (track: Track): number => {
    if (!taste) return 0;
    let score = 0;
    const own = evidence(track.id);
    const isLiked = likedIds.has(track.id);
    // The whole like list takes turns, not only the ones heard most: the longer a like rested, the sooner.
    if (isLiked) {
      const rest =
        LIKE_REST * (own ? 1 - 0.5 ** ((now - own.lastAt) / DAY_MS / LIKE_REST_DAYS) : 1);
      const mine = own ? affinity(own, TRACK_PRIOR) : 0;
      score += rest;
      likeShift.set(track.id, learned * (rest + Math.min(LIKED_OWN_MOST, mine) - mine));
    }
    if (own) {
      const mine = affinity(own, TRACK_PRIOR);
      score += isLiked ? Math.min(LIKED_OWN_MOST, mine) : mine;
      const days = (now - own.lastAt) / DAY_MS;
      if (own.finished + own.again >= 2 && days > MISSED_DAYS) score += MISSED_BONUS;
      // Heard in the last week: let it rest a while longer.
      if (days < 7) score -= 0.6 * 0.5 ** (days / 2);
    }
    const artist = artistEvidence(track);
    if (artist) score += ARTIST_SHARE * affinity(artist, ARTIST_PRIOR);
    score +=
      SOUND_SHARE * soundOpinion(soundLean(sounds.get(track.id), heard), alike?.lean.get(track.id));
    if (moment?.lean) score += MOMENT_SHARE * momentLean(track.id, input.momentTaste ?? null);
    return learned * score;
  };
  // The mood sliders and a soft activity are asked for now: they lean from the first play.
  const asked = (track: Track): number =>
    moment ? soundMoodLean(track, sounds.get(track.id), moment) : 0;
  // This session: presses and plays, each fading by itself.
  const signals = signalsOf(steers, session, now, likedIds);
  const sessionSound = soundTasteOf(
    signals.flatMap((signal) => {
      const sound = sounds.get(signal.id);
      return sound ? [{ sound, weight: signal.weight * signal.pull.sound }] : [];
    }),
    SESSION_SOUND_TRACKS,
  );
  const steered = (track: Track, seed: Seed | null): number => {
    if (signals.length === 0) return 0;
    let score = 0;
    let meant = 0;
    let genreLean = 0;
    const artist = artistOf(track);
    const genre = genreOf(track);
    for (const signal of signals) {
      const same = artist !== null && artist === signal.artist;
      // Grown from that track itself, or a sibling from the list it came from.
      const child = seed !== null && seed.track.id === signal.id;
      const sibling = seed !== null && signal.from !== null && seed.track.id === signal.from;
      const pull = signal.pull;
      const lean =
        signal.weight *
        ((same ? pull.artist : 0) + (child ? pull.child : sibling ? pull.sibling : 0));
      if (signal.kind === "less") meant += lean;
      else score += lean;
      if (genre !== "" && genre === signal.genre) genreLean += signal.weight * pull.genre;
    }
    score += Math.max(-SESSION_GENRE_MOST, Math.min(SESSION_GENRE_MOST, genreLean));
    score +=
      SESSION_SOUND_SHARE *
      soundOpinion(soundLean(sounds.get(track.id), sessionSound), sessionAlike?.lean.get(track.id));
    // Agreeing signals add up, but softly: the session tilts the queue, it never takes it over.
    return SESSION_MOST * Math.tanh(score / SESSION_MOST) + meant;
  };
  // Newer likes are nearer to your taste now than ones from years ago.
  const likeAge = new Map<number, number>();
  if (!cold) {
    input.likes.forEach((track, i) => {
      if (!likeAge.has(track.id)) likeAge.set(track.id, i);
    });
  }
  const wave = (track: Track, source: SourceId): number => {
    if (cold) return 0;
    let score = 0;
    if (source === "likes") {
      const age = likeAge.get(track.id);
      if (age !== undefined) score += learned * FRESH_LIKE * 0.5 ** (age / FRESH_LIKES);
    } else if (SIDE[source] === "new") {
      const said = near.get(track.id);
      if (said) score += NEAR_SHARE * said.near + AGREE_SHARE * Math.min(2, said.lists - 1);
    }
    if (describedBy) {
      score += DESCRIBED_SHARE * Math.max(-1, Math.min(1, describedBy(track) || 0));
    }
    return score;
  };
  const candidate = (track: Track, source: SourceId, seed: Seed | null): Candidate => {
    const place = places.get(track.id) ?? placeFor(track.id);
    const value =
      place +
      (recent.has(track.id) ? BACK : 0) -
      lean(track) -
      steered(track, seed) -
      asked(track) -
      wave(track, source);
    return { track, source, seed, place, value };
  };

  // Running and falling asleep keep strictly to the measured sound; nothing unmeasured passes.
  const strict = moment && strictActivity(moment.activity) ? moment.activity : null;
  // «Бодрее» and «Спокойнее» judge by the sound where it is known, by tags and genre elsewhere.
  const moodFits =
    input.mood === "up"
      ? (track: Track) => {
          const sound = sounds.get(track.id);
          return sound ? soundsUpbeat(sound) : isUpbeat(track);
        }
      : input.mood === "calm"
        ? (track: Track) => {
            const sound = sounds.get(track.id);
            return sound ? soundsCalm(sound) : isCalm(track);
          }
        : () => true;
  const fits = strict
    ? (track: Track) => fitsActivity(strict, sounds.get(track.id)) && moodFits(track)
    : moodFits;
  const lists = new Map<SourceId, Candidate[]>();
  const push = (c: Candidate) => {
    if (!fits(c.track)) return;
    const list = lists.get(c.source);
    if (list) list.push(c);
    else lists.set(c.source, [c]);
  };
  for (const { source, track } of familiar.values()) push(candidate(track, source, null));
  let newOnes = fresh;
  if (input.mood === "new") {
    // «Незнакомое»: artists who are not in your likes, when there are enough of them.
    const likedArtists = new Set(input.likes.map((track) => track.user?.id).filter(Boolean));
    const strangers = fresh.filter((track) => !likedArtists.has(track.user?.id));
    if (strangers.length >= MIN_MOOD_TRACKS) newOnes = strangers;
  }
  for (const track of newOnes) {
    const pool = origin.get(track.id);
    if (pool) push(candidate(track, pool.source, pool.seed ?? null));
  }
  for (const list of lists.values()) {
    list.sort((a, b) => a.value - b.value || a.place - b.place || a.track.id - b.track.id);
  }

  const counts = Object.fromEntries(
    SOURCES.map((source) => [source, { offered: lists.get(source)?.length ?? 0, picked: 0 }]),
  ) as Record<SourceId, SourceCount>;

  // Fill the queue: familiar and new places as the slider says; within a side,
  // each source as often as its weight; within a source, the best first.
  const novelty =
    input.mood === "fav"
      ? 0
      : input.mood === "new"
        ? NOVELTY_STEPS
        : Math.max(0, Math.min(NOVELTY_STEPS, Math.round(settings.novelty)));
  const only = novelty === 0 ? "familiar" : novelty === NOVELTY_STEPS ? "new" : null;
  const gap = cold ? 0 : SPREAD;
  const used = new Set<number>();
  // One song plays once, whoever uploaded it: «… (slowed)» or «artist - …» is the same song,
  // and so is the same recording uploaded twice, where the app heard both.
  const songs = new Set((input.before ?? []).flatMap(songKeys));
  const taken = (c: Candidate) =>
    used.has(c.track.id) || songKeys(c.track).some((key) => songs.has(key));
  const cursor = new Map<SourceId, number>();
  const credit = new Map<SourceId, number>();
  /** What played last, newest last: its artist, genre and the track its list grew from. */
  interface Mark {
    artist: number | null;
    genre: string;
    seed: number | null;
  }
  const markOf = (track: Track, seed: Seed | null): Mark => ({
    artist: artistOf(track),
    genre: genreOf(track),
    seed: seed?.track.id ?? null,
  });
  const offeredGenres = new Set<string>();
  for (const list of lists.values()) for (const c of list) offeredGenres.add(genreOf(c.track));
  offeredGenres.delete("");
  const genreRule = offeredGenres.size >= GENRES_FOR_RULE;
  const lastMarks: Mark[] = (input.before ?? [])
    .slice(-ARTIST_WINDOW)
    .map((track) => markOf(track, origin.get(track.id)?.seed ?? null));
  const tally = <K>(keys: (K | null)[], most: number, into: Set<K>) => {
    const counts = new Map<K, number>();
    for (const key of keys) {
      if (key === null || key === "") continue;
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      if (count >= most) into.add(key);
    }
  };
  /** What is kept out of the next place: the last few artists, and whatever has had its share of the last twelve. */
  const avoided = () => {
    const window = lastMarks.slice(-ARTIST_WINDOW);
    const artists = new Set<number>();
    for (const mark of lastMarks.slice(-gap)) if (mark.artist !== null) artists.add(mark.artist);
    tally(
      window.map((m) => m.artist),
      ARTIST_MOST,
      artists,
    );
    const genres = new Set<string>();
    if (genreRule) {
      tally(
        window.map((m) => m.genre),
        GENRE_MOST,
        genres,
      );
    }
    const seeds = new Set<number>();
    tally(
      window.map((m) => m.seed),
      SEED_MOST,
      seeds,
    );
    return { artists, genres, seeds };
  };

  const firstFree = (source: SourceId): number => {
    const list = lists.get(source) ?? [];
    let at = cursor.get(source) ?? 0;
    while (at < list.length && taken(list[at] as Candidate)) at += 1;
    cursor.set(source, at);
    return at;
  };
  const live = (side: Side) =>
    SOURCES.filter(
      (source) => SIDE[source] === side && firstFree(source) < (lists.get(source)?.length ?? 0),
    );
  const takeFrom = (side: Side): Candidate | null => {
    const sources = live(side);
    if (sources.length === 0) return null;
    // Smooth weighted round-robin: each source as often as its weight, evenly spread.
    let total = 0;
    let best: SourceId | null = null;
    for (const source of sources) {
      const weight = BASE_WEIGHT[source] * Math.max(0, settings.sources[source].weight);
      const credited = (credit.get(source) ?? 0) + weight;
      credit.set(source, credited);
      total += weight;
      if (best === null || credited > (credit.get(best) ?? 0)) best = source;
    }
    const chosen = best as SourceId;
    credit.set(chosen, (credit.get(chosen) ?? 0) - total);
    const first = (lists.get(chosen) ?? [])[firstFree(chosen)] ?? null;
    if (gap === 0) return first;
    // Keep the last artists apart, and no genre or radio taking over: the chosen
    // source's next ones first, then the side's others. If only the genre and radio
    // rules cannot be kept (a library of one genre), the artists still are.
    const avoid = avoided();
    const others = sources
      .filter((source) => source !== chosen)
      .sort((a, b) => (credit.get(b) ?? 0) - (credit.get(a) ?? 0));
    const fine = (c: Candidate) => {
      const artist = artistOf(c.track);
      return artist === null || !avoid.artists.has(artist);
    };
    const varied = (c: Candidate) =>
      fine(c) &&
      !avoid.genres.has(genreOf(c.track)) &&
      !(c.seed !== null && avoid.seeds.has(c.seed.track.id));
    for (const ok of [varied, fine]) {
      for (const source of [chosen, ...others]) {
        const list = lists.get(source) ?? [];
        const start = firstFree(source);
        for (let at = start; at < Math.min(list.length, start + LOOK); at++) {
          const c = list[at] as Candidate;
          if (!taken(c) && ok(c)) return c;
        }
      }
    }
    return first;
  };

  // A fresh start opens with one of the few favourites you really hear out, not just any like.
  const opening = !cold && !given && (input.before?.length ?? 0) === 0 && only !== "new";
  const opener = (): Candidate | null => {
    const strong: { c: Candidate; strength: number }[] = [];
    for (const source of SOURCES) {
      if (SIDE[source] !== "familiar") continue;
      for (const c of (lists.get(source) ?? []).slice(0, LOOK)) {
        // The favourites you really hear out: their own record, without the like list's turn-taking.
        const strength = c.place - c.value - (likeShift.get(c.track.id) ?? 0);
        if (strength >= OPEN_LEAST) strong.push({ c, strength });
      }
    }
    if (strong.length === 0) return null;
    strong.sort((a, b) => b.strength - a.strength || a.c.track.id - b.c.track.id);
    const best = (strong[0] as { strength: number }).strength;
    const few = strong.filter((one) => one.strength >= OPEN_SHARE * best).slice(0, OPEN_FEW);
    // Which of them: the seed's order, so each start opens differently.
    few.sort((a, b) => a.c.place - b.c.place || a.c.track.id - b.c.track.id);
    return few[0]?.c ?? null;
  };

  const chosen: Candidate[] = [];
  // The mix counts what just played too: a queue picked again after every track
  // would otherwise start each time with the familiar side and never reach the new.
  const lately = (input.before ?? []).slice(-NOVELTY_STEPS);
  let familiarCount = lately.filter(
    (track) => likedIds.has(track.id) || !origin.has(track.id),
  ).length;
  while (chosen.length < MAX_QUEUE) {
    const wantFamiliar =
      only === "familiar" ||
      (only === null &&
        familiarCount * NOVELTY_STEPS <
          (NOVELTY_STEPS - novelty) * (lately.length + chosen.length + 1));
    const want: Side = wantFamiliar ? "familiar" : "new";
    let c = chosen.length === 0 && opening && want === "familiar" ? opener() : null;
    c ??= takeFrom(want);
    if (!c && only === null) c = takeFrom(want === "familiar" ? "new" : "familiar");
    if (!c) break;
    used.add(c.track.id);
    for (const key of songKeys(c.track)) songs.add(key);
    chosen.push(c);
    if (SIDE[c.source] === "familiar") familiarCount += 1;
    lastMarks.push(markOf(c.track, c.seed));
    counts[c.source].picked += 1;
  }
  if ((input.mood === "up" || input.mood === "calm" || strict) && chosen.length < MIN_MOOD_TRACKS) {
    return { picks: [], places, learned, sources: counts };
  }

  const explain = explainer({ ...input, taste, steers, now });
  return {
    picks: chosen.map((c) => ({
      track: c.track,
      source: c.source,
      seed: c.seed,
      facts: explain(c),
    })),
    places,
    learned,
    sources: counts,
  };
}

/** What facts are worked out from: the same as a build's. */
export interface Explaining {
  likes: readonly Track[];
  pools: readonly Pool[];
  /** `null` (or empty): nothing learned yet, the rules speak. */
  taste: Taste | null;
  steers?: readonly Steer[] | undefined;
  now?: number | undefined;
  sounds?: Sounds | undefined;
  session?: readonly SessionPlay[] | undefined;
  /** The long memory's answer about prints, as for a build. */
  alike?: SoundAlike | null | undefined;
  /** Track id → twin group, as for a build. */
  twins?: ReadonlyMap<number, number> | undefined;
}

/** A like this session still says why its artist comes sooner while it has this much left. */
const LIKED_NOW_SAYS = 0.25;

/**
 * The facts behind picks, worked out from the diary as it is now: a pick's
 * «почему» never quotes a diary that has since changed or been erased.
 */
export function explainer(context: Explaining): (pick: Omit<Pick, "facts">) => Fact[] {
  const taste = context.taste && context.taste.plays > 0 ? context.taste : null;
  const steers = context.steers ?? [];
  const now = context.now ?? Date.now();
  const likedArtists = new Set(context.likes.map(artistOf).filter((a) => a !== null));
  const sounds = context.sounds ?? NO_SOUNDS;
  const heard = soundTaste(taste, sounds);
  const alike: Alike | null = taste ? alikeOf(context.alike, SOUND_PLAYS) : null;
  const songKeys = songKeysOf(context.twins);
  const sameSong = (a: Track, b: Track) => {
    const keys = songKeys(b);
    return songKeys(a).some((key) => keys.includes(key));
  };
  // The tracks a print can name: whatever the explainer was handed.
  const named = new Map<number, Track>();
  if (alike) {
    const add = (track: Track) => {
      if (!named.has(track.id)) named.set(track.id, track);
    };
    context.likes.forEach(add);
    for (const pool of context.pools) pool.tracks.forEach(add);
    for (const play of context.session ?? []) add(play.track);
    for (const steer of steers) add(steer.track);
  }
  // Last winter's and a year ago's counts, for tracks picked from another source too.
  const heardThen = new Map<number, Fact>();
  for (const pool of context.pools) {
    if ((pool.source !== "winter" && pool.source !== "yearAgo") || !pool.heard) continue;
    for (const [id, times] of pool.heard) {
      if (!heardThen.has(id)) heardThen.set(id, { kind: pool.source, times });
    }
  }
  return ({ track, source, seed }) => {
    const facts: Fact[] = [];
    const artist = artistOf(track);
    // Brought by a «больше такого» — on another track: the one pressed on is not «like itself».
    // The track a selection was started from says it the same way.
    const asked = steers.find(
      (steer) =>
        (steer.kind === "more" || steer.kind === "from") &&
        steer.track.id !== track.id &&
        ((artist !== null && artist === artistOf(steer.track)) ||
          (seed !== null && seed.track.id === steer.track.id)),
    );
    if (asked) facts.push({ kind: asked.kind === "from" ? "from" : "more", track: asked.track });
    else {
      // Liked a moment ago, by the same artist: that is why it comes now.
      const liked = (context.session ?? []).find(
        (play) =>
          play.how === "liked" &&
          play.track.id !== track.id &&
          artist !== null &&
          artist === artistOf(play.track) &&
          sessionFade(play.at, now) >= LIKED_NOW_SAYS,
      );
      if (liked) facts.push({ kind: "likedNow", track: liked.track });
    }
    const own = taste?.tracks.get(track.id);
    switch (source) {
      case "likes":
        facts.push({ kind: "liked" });
        break;
      case "stations":
        if (seed) facts.push({ kind: "station", seed });
        break;
      case "related":
        if (seed) facts.push({ kind: "related", seed });
        break;
      case "history":
        facts.push({ kind: "history", at: own?.lastFinishedAt ?? own?.lastAt ?? null });
        break;
      case "winter":
      case "yearAgo":
        facts.push(heardThen.get(track.id) ?? { kind: source, times: 1 });
        break;
    }
    if (own) {
      const heardOut = own.finished + own.again;
      if (heardOut > 0) facts.push({ kind: "finished", times: heardOut, of: own.plays });
      if (own.again >= 2) facts.push({ kind: "again", times: own.again });
      if (heardOut >= 2 && now - own.lastAt > MISSED_DAYS * DAY_MS)
        facts.push({ kind: "missed", at: own.lastAt });
    }
    const theirs = artist === null ? undefined : taste?.artists.get(artist);
    if (theirs && theirs.finished + theirs.again >= 3 && affinity(theirs, ARTIST_PRIOR) > 0.3) {
      facts.push({
        kind: "artist",
        name: track.user?.username ?? "",
        finished: theirs.finished + theirs.again,
        plays: theirs.plays,
      });
    }
    const then = heardThen.get(track.id);
    if (then && source !== "winter" && source !== "yearAgo") facts.push(then);
    if (SIDE[source] === "new" && artist !== null && !likedArtists.has(artist) && !theirs) {
      facts.push({ kind: "stranger" });
    }
    const sound = sounds.get(track.id);
    // The same lean the build used: the print beside the three numbers, or the one there is.
    const printLean = alike?.lean.get(track.id);
    const soundSays = soundOpinion(soundLean(sound, heard), printLean) >= SOUND_SAYS;
    if (printLean !== undefined && printLean >= ALIKE_SAYS) {
      const likeId = alike?.like.get(track.id);
      const like = likeId === undefined || likeId === track.id ? undefined : named.get(likeId);
      // Another upload of this very song does not "sound like" it: it is the song.
      if (like && !sameSong(like, track)) facts.push({ kind: "soundsLike", track: like });
    }
    if (!own && soundSays) {
      facts.push({ kind: "sound", bpm: sound?.bpm ?? null });
    }
    if (!taste) facts.push({ kind: "rules" });
    return facts;
  };
}

/**
 * The keys a track is one song by: its {@link songOf}, and its twin group where
 * the app heard it is the same recording as another upload.
 */
function songKeysOf(twins: ReadonlyMap<number, number> | undefined): (track: Track) => string[] {
  if (!twins || twins.size === 0) return (track) => [songOf(track)];
  return (track) => {
    const twin = twins.get(track.id);
    return twin === undefined ? [songOf(track)] : [songOf(track), `twin:${twin}`];
  };
}

/** Words a title carries for its version, not for the song: «(slowed)», «— radio edit», «[HQ]». */
const VERSION_WORDS = new Set([
  "radio",
  "edit",
  "extended",
  "mix",
  "remix",
  "live",
  "slowed",
  "reverb",
  "sped",
  "speed",
  "up",
  "instrumental",
  "acoustic",
  "version",
  "remaster",
  "remastered",
  "cover",
  "hq",
  "hd",
  "nightcore",
  "8d",
  "lyrics",
  "official",
  "audio",
  "video",
  "премьера",
  "ремикс",
  "кавер",
]);
const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/**
 * A song, whoever uploaded it and in whichever version: «Скриптонит - Положение
 * (live)» from an archive and Скриптонит's own «Положение» are one song. The
 * artist from a «name - title» title, else the uploader; the title without
 * what is in brackets and without the words for a version.
 */
export function songOf(track: Track): string {
  const bare = track.title.replace(/[([{][^)\]}]*[)\]}]/g, " ");
  const parts = bare.split(/\s+[-–—]\s+/);
  let artist = track.user?.username ?? "";
  let title = bare;
  if (parts.length >= 2) {
    const after = parts.slice(1).join(" ");
    // «Положение — radio edit»: the part after the dash is a version, not the title.
    if (wordsOf(after).every((word) => VERSION_WORDS.has(word))) title = parts[0] ?? bare;
    else {
      artist = parts[0] ?? artist;
      title = after;
    }
  }
  const name = wordsOf(title).filter((word) => !VERSION_WORDS.has(word));
  return `${wordsOf(artist).join(" ")}|${(name.length > 0 ? name : wordsOf(title)).join(" ")}`;
}

/** Just the tracks, for the places that only need what plays. */
export function tracksOf(selection: Selection): Track[] {
  return selection.picks.map((pick) => pick.track);
}

/** The evidence about a track, for the «почему» line of a track picked elsewhere. */
export type { Evidence };

/** An artist's name folded for comparing: case, spaces and signs do not count. */
export function nameKey(name: string): string {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * Every artist a track names: the uploader, and the ones a «name - title»
 * title puts before the dash («uglyhot, Boulevard Depo - …»), folded by {@link nameKey}.
 */
export function artistNames(track: Track): string[] {
  const names = [track.user?.username ?? ""];
  const dash = track.title.split(/\s+[-–—]\s+/);
  if (dash.length >= 2)
    names.push(...(dash[0] ?? "").split(/\s*(?:,|&|\bfeat\.?|\bft\.?|\bx\b)\s*/iu));
  return names.map(nameKey).filter(Boolean);
}
