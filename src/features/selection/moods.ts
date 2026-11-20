import type { Track } from "@/api/types";
import { tr } from "@/i18n";

export type MoodId = "usual" | "fav" | "new" | "up" | "calm";

// Each mood's name and the line under «Подборка» live in the dictionary
// (`t.selection.moods[id]`, `t.selection.moodLine(id, likes)`).

export interface Mood {
  id: MoodId;
  /** Its name in the chosen language, read when it is asked for. */
  readonly label: string;
  /** How the light moves: height of the swell, speed, and a turn of the cover's hues. */
  light: { energy: number; pace: number; hueShift: number };
}

const moodOf = (id: MoodId, light: Mood["light"]): Mood => ({
  id,
  get label() {
    return tr().selection.moods[id];
  },
  light,
});

export const MOODS: readonly Mood[] = [
  moodOf("usual", { energy: 1, pace: 1, hueShift: 0 }),
  moodOf("fav", { energy: 0.85, pace: 0.8, hueShift: 0 }),
  moodOf("new", { energy: 1.1, pace: 1.2, hueShift: 140 }),
  moodOf("up", { energy: 1.45, pace: 2.1, hueShift: -25 }),
  moodOf("calm", { energy: 0.55, pace: 0.45, hueShift: 60 }),
];

export function moodById(id: MoodId): Mood {
  return MOODS.find((mood) => mood.id === id) ?? (MOODS[0] as Mood);
}

// SoundCloud gives no tempo or energy, so «бодрее» and «спокойнее» go by the
// genres and tags uploaders set. A rule, not a model: a track without telling
// genre or tags simply doesn't count for either.
const UPBEAT = [
  "phonk",
  "drum & bass",
  "drum and bass",
  "dnb",
  "jungle",
  "techno",
  "hardstyle",
  "house",
  "edm",
  "dubstep",
  "trap",
  "drill",
  "hyperpop",
  "breakbeat",
  "garage",
  "electro",
  "rock",
  "metal",
  "punk",
  "rave",
  "dance",
  "workout",
];
const CALM = [
  "ambient",
  "lo-fi",
  "lofi",
  "chill",
  "downtempo",
  "piano",
  "classical",
  "acoustic",
  "jazz",
  "sleep",
  "meditation",
  "folk",
  "instrumental",
  "soundtrack",
  "dream pop",
  "shoegaze",
  "lounge",
];

function describedAs(track: Track, words: readonly string[]): boolean {
  const labels = [track.genre ?? "", ...track.tags].map((label) => label.toLowerCase());
  return labels.some((label) => label && words.some((word) => label.includes(word)));
}

export const isUpbeat = (track: Track) => describedAs(track, UPBEAT) && !describedAs(track, CALM);
export const isCalm = (track: Track) => describedAs(track, CALM) && !describedAs(track, UPBEAT);
