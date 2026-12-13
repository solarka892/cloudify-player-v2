import type { SoundAlike, SoundProfile, SoundTwin, Weighed } from "@/api/sound";
import type { Evidence, Taste } from "@/features/selection/taste";

// What the selection hears in a track: its energy, how bright it is and its
// tempo, as the app measured them from the audio. Two uses: «Бодрее» and
// «Спокойнее» judge by the sound when it is known (tags and genres only
// where it is not), and a learned selection leans towards tracks that sound
// like what you hear to the end, and away from what you leave early.
//
// Where the app can hear (a desktop build with its small neural network), a
// track also has a print: 512 numbers, alike for tracks that sound alike. The
// network only describes the sound; the rules below decide how much that leans,
// and the print never replaces the three numbers: it is heard beside them.

export type Sounds = ReadonlyMap<number, SoundProfile>;

/** Plays with a known sound it takes before the sound has a say. */
export const SOUND_PLAYS = 8;

/** Sounds lively: loud and busy, or a quick beat with some push. */
export function soundsUpbeat(sound: SoundProfile): boolean {
  return sound.energy >= 0.62 || ((sound.bpm ?? 0) >= 118 && sound.energy >= 0.5);
}

/** Sounds calm: little energy, and no quick beat. */
export function soundsCalm(sound: SoundProfile): boolean {
  return sound.energy <= 0.42 && (sound.bpm === null || sound.bpm < 108);
}

type Point = readonly [number, number, number];

/** Energy, brightness and tempo, each 0…1 (an unknown tempo sits in the middle). */
function pointOf(sound: SoundProfile): Point {
  const tempo = sound.bpm === null ? 0.5 : Math.max(0, Math.min(1, (sound.bpm - 60) / 140));
  return [sound.energy, sound.brightness, tempo];
}

/** How a person's kept and left tracks sound, on average. */
export interface SoundTaste {
  kept: Point;
  left: Point | null;
  /** Tracks with a known sound it was learned from. */
  count: number;
}

/**
 * How much a track counts as kept (above 0) or left (below 0), from what the
 * diary says you did with it. One formula for the three numbers and for the
 * prints, so the two can never learn different things from the same diary.
 */
export function keptWeight(evidence: Evidence): number {
  const good = evidence.finished + 1.5 * evidence.again + evidence.liked + evidence.more;
  const bad = evidence.early + 2 * evidence.rejected;
  return good - bad;
}

/**
 * The sound of what you hear to the end (heard out, started over, liked and
 * «больше такого» weigh in) against what you leave early or send away.
 * `null` until enough heard-out tracks have a known sound.
 */
export function soundTaste(taste: Taste | null, sounds: Sounds): SoundTaste | null {
  if (!taste || sounds.size === 0) return null;
  const heard: { sound: SoundProfile; weight: number }[] = [];
  for (const [id, evidence] of taste.tracks) {
    const sound = sounds.get(id);
    if (!sound) continue;
    heard.push({ sound, weight: keptWeight(evidence) });
  }
  return soundTasteOf(heard, SOUND_PLAYS);
}

/**
 * The kept and the left sound from tracks weighed for (above 0) or against
 * (below 0): the diary's long memory, or this session's short one. `null`
 * until at least `least` tracks were kept.
 */
export function soundTasteOf(
  heard: readonly { sound: SoundProfile; weight: number }[],
  least: number,
): SoundTaste | null {
  const kept = [0, 0, 0];
  const left = [0, 0, 0];
  let keptWeight = 0;
  let leftWeight = 0;
  let count = 0;
  for (const { sound, weight } of heard) {
    if (weight === 0) continue;
    const point = pointOf(sound);
    const into = weight > 0 ? kept : left;
    point.forEach((value, axis) => {
      into[axis] = (into[axis] ?? 0) + value * Math.abs(weight);
    });
    if (weight > 0) {
      keptWeight += weight;
      count += 1;
    } else leftWeight -= weight;
  }
  if (count < least || keptWeight === 0) return null;
  const mean = (sum: number[], weight: number): Point => [
    (sum[0] ?? 0) / weight,
    (sum[1] ?? 0) / weight,
    (sum[2] ?? 0) / weight,
  ];
  return {
    kept: mean(kept, keptWeight),
    left: leftWeight > 0 ? mean(left, leftWeight) : null,
    count,
  };
}

const closeness = (a: Point, b: Point) =>
  1 - Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / Math.sqrt(3);

/**
 * How much a track sounds like what you keep rather than what you leave:
 * about −0.5 … +0.5, 0 for a track in between or when nothing is known.
 */
export function soundLean(sound: SoundProfile | undefined, taste: SoundTaste | null): number {
  if (!sound || !taste) return 0;
  const point = pointOf(sound);
  // Around the average distance a track sits from the kept sound, nothing changes.
  const toKept = closeness(point, taste.kept) - 0.75;
  const toLeft = taste.left ? closeness(point, taste.left) - 0.75 : 0;
  return Math.max(-0.5, Math.min(0.5, 2 * toKept - 1.2 * toLeft));
}

// ── Prints ──────────────────────────────────────────────────────────────────

/** What to compare candidates with: the kept tracks and the left ones, each with its weight (above 0). */
export interface AlikeRequest {
  kept: Weighed[];
  left: Weighed[];
}

/** Tracks weighed for (above 0) or against (below 0), split into the two sets. */
export function alikeRequestOf(weights: Iterable<readonly [number, number]>): AlikeRequest {
  const kept: Weighed[] = [];
  const left: Weighed[] = [];
  for (const [trackId, weight] of weights) {
    if (weight > 0) kept.push({ trackId, weight });
    else if (weight < 0) left.push({ trackId, weight: -weight });
  }
  return { kept, left };
}

/** The diary's long memory as a request: every track it weighs for or against. */
export function alikeRequest(taste: Taste | null): AlikeRequest {
  if (!taste) return { kept: [], left: [] };
  return alikeRequestOf(
    [...taste.tracks].map(([id, evidence]) => [id, keptWeight(evidence)] as const),
  );
}

/**
 * How much being like the left tracks counts against being like the kept ones:
 * the same proportion {@link soundLean} uses (2 to 1.2). A first setting, to be
 * tuned from a measurement on a real diary.
 */
export const LEFT_SHARE = 0.6;
/**
 * A candidate one standard deviation more alike to the kept tracks than the
 * usual candidate leans this much. Set from a measurement on a real diary
 * (`docs/ear-trial.md`): a print was not shown to tell kept tracks from left
 * ones better than the three numbers, so it gets the same say and no more.
 * The three numbers' own lean spread by 0.057 over the diary's long memory and
 * by about 0.07 within a session there; this is that, rounded.
 */
export const ALIKE_STEP = 0.06;
/** However unlike the rest, a candidate counts as at most this many standard deviations away. */
const ALIKE_FAR = 3;
/**
 * A print's lean from this on is worth a word in the «почему» line: one and a
 * half standard deviations more alike than the usual candidate, about one
 * track in fifteen.
 */
export const ALIKE_SAYS = 1.5 * ALIKE_STEP;
/**
 * Fewer candidates with a print than this, and the spread among them says
 * nothing yet: no lean at all. A first setting, to be tuned from a
 * measurement on a real diary.
 */
export const ALIKE_SCORED = 8;
/** One candidate's raw likeness: like the kept, less like the left. `null` when it cannot be scored. */
export function alikeRaw(track: SoundAlike["tracks"][number]): number | null {
  if (track.kept === null) return null;
  return track.kept - LEFT_SHARE * (track.left ?? 0);
}

/** An answer about prints, ready for the engine: each scored candidate's lean, and what it sounds most like. */
export interface Alike {
  /** Per candidate that has a print and was scored: its step times how many standard deviations it sits from the usual one. */
  lean: ReadonlyMap<number, number>;
  /** The kept track each candidate sounds most like. */
  like: ReadonlyMap<number, number>;
}

/**
 * Leans from an answer about prints. The model's numbers mean nothing on their
 * own, so each candidate is measured only against the other candidates of the
 * same answer: how far above or below the usual one it sits. `null` (no lean
 * at all) when fewer than `least` kept tracks have a print, when too few
 * candidates were scored, or when they all sound equally alike.
 */
export function alikeOf(answer: SoundAlike | null | undefined, least: number): Alike | null {
  if (!answer || answer.kept < least || answer.kept === 0) return null;
  const scored: { id: number; raw: number }[] = [];
  for (const track of answer.tracks) {
    const raw = alikeRaw(track);
    if (raw !== null && Number.isFinite(raw)) scored.push({ id: track.trackId, raw });
  }
  if (scored.length < ALIKE_SCORED) return null;
  const mean = scored.reduce((sum, one) => sum + one.raw, 0) / scored.length;
  const sd = Math.sqrt(scored.reduce((sum, one) => sum + (one.raw - mean) ** 2, 0) / scored.length);
  if (!(sd > 1e-9)) return null;
  const lean = new Map<number, number>();
  for (const { id, raw } of scored) {
    lean.set(id, ALIKE_STEP * Math.max(-ALIKE_FAR, Math.min(ALIKE_FAR, (raw - mean) / sd)));
  }
  const like = new Map<number, number>();
  for (const track of answer.tracks) if (track.like !== null) like.set(track.trackId, track.like);
  return { lean, like };
}

/**
 * Two opinions about one thing: the three numbers ({@link soundLean}) and the
 * print each say how much a track sounds like what you keep. On a real diary
 * the two together did no worse than the three numbers alone
 * (`docs/ear-trial.md`), so a track that has a print leans by both, each with
 * the same say (see {@link ALIKE_STEP}); a track without one, by the three
 * numbers as before. The same range `soundLean` has, so the engine's shares
 * keep their meaning.
 */
export function soundOpinion(byNumbers: number, byPrint: number | undefined): number {
  return Math.max(-0.5, Math.min(0.5, byNumbers + (byPrint ?? 0)));
}

/** Track id → its twin group: one recording uploaded more than once. */
export type Twins = ReadonlyMap<number, number>;

export function twinsOf(list: readonly SoundTwin[]): Twins {
  return new Map(list.map((one) => [one.trackId, one.twin]));
}
