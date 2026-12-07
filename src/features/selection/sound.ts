import type { SoundProfile } from "@/api/sound";
import type { Taste } from "@/features/selection/taste";

// What the selection hears in a track: its energy, how bright it is and its
// tempo, as the app measured them from the audio. Two uses: «Бодрее» and
// «Спокойнее» judge by the sound when it is known (tags and genres only
// where it is not), and a learned selection leans towards tracks that sound
// like what you hear to the end, and away from what you leave early.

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
    const good = evidence.finished + 1.5 * evidence.again + evidence.liked + evidence.more;
    const bad = evidence.early + 2 * evidence.rejected;
    heard.push({ sound, weight: good - bad });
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
