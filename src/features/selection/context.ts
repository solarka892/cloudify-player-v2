import { create } from "zustand";
import type { SoundProfile } from "@/api/sound";
import type { Track } from "@/api/types";
import type { Weather } from "@/api/weather";
import { isCalm, isUpbeat } from "@/features/selection/moods";
import { type Evidence, OUTCOME, type PlayRow } from "@/features/selection/taste";

// The selection's sense of the moment. Not presets: more terms in the same
// score. The part of the day leans towards what you heard out at this time
// before («ночью тянет к тому, что ты слушал прошлыми ночами»). What you are
// doing is yours to say, never guessed — and running and falling asleep hold
// the music to a tempo and a loudness strictly. Two mood sliders (calmer ↔
// harder, lighter ↔ darker) fade back by themselves within an hour or so.
// The weather counts only when turned on. And the check: a week leaning on
// all this, a week not, and the share of tracks heard out compared honestly.

/** The packed setting of a play (`PlayRow[8]`), as the diary writes it. */
export const CTX = {
  partMask: 0b111,
  activityShift: 3,
  weatherShift: 6,
  contextOn: 1 << 10,
  fromSelection: 1 << 11,
} as const;

export type Part = 0 | 1 | 2 | 3;
export type Activity = "work" | "reading" | "running" | "road" | "sleep";
export const ACTIVITIES: readonly { id: Activity; name: string; line: string }[] = [
  { id: "work", name: "Работа", line: "ровно и не мешает думать" },
  { id: "reading", name: "Чтение", line: "тише и мягче" },
  { id: "running", name: "Бег", line: "только 150–190 ударов в минуту, бодро" },
  { id: "road", name: "Дорога", line: "чуть бодрее обычного" },
  { id: "sleep", name: "Засыпаю", line: "только тихое и медленное" },
];
const ACTIVITY_CODE: Readonly<Record<Activity, number>> = {
  work: 1,
  reading: 2,
  running: 3,
  road: 4,
  sleep: 5,
};
const WEATHER_CODE: Readonly<Record<Weather["kind"], number>> = {
  clear: 1,
  clouds: 2,
  rain: 3,
  snow: 4,
  fog: 5,
  storm: 6,
};

/** The part of the day by the local clock, as the diary counts it. */
export function partOf(at: number): Part {
  const hour = new Date(at).getHours();
  return (hour < 6 ? 0 : hour < 12 ? 1 : hour < 18 ? 2 : 3) as Part;
}

/** A mood slider fades to nothing: a fifth left after 50 minutes, a twentieth after 90. */
const FADE_MS = 30 * 60_000;

export interface Slider {
  /** −1 … +1 as it was set. */
  value: number;
  at: number;
}

/** Where a slider stands now, faded since it was set. */
export function faded(slider: Slider | null, now: number): number {
  if (!slider) return 0;
  const left = slider.value * Math.exp(-(now - slider.at) / FADE_MS);
  return Math.abs(left) < 0.04 ? 0 : left;
}

// --- what the person set ----------------------------------------------------------

const KEY = "cloudify.selection.context";

interface ContextState {
  activity: Activity | null;
  /** «Спокойнее ↔ жёстче»: −1 calmer … +1 harder. */
  hard: Slider | null;
  /** «Светлее ↔ темнее»: −1 lighter … +1 darker. */
  dark: Slider | null;
  weatherOn: boolean;
  weather: Weather | null;
  /** The check: alternate weeks lean on the setting and do not. */
  checking: boolean;
  setActivity: (activity: Activity | null) => void;
  setHard: (value: number) => void;
  setDark: (value: number) => void;
  setWeatherOn: (on: boolean) => void;
  setWeather: (weather: Weather | null) => void;
  setChecking: (on: boolean) => void;
}

function read(): Pick<ContextState, "weatherOn" | "checking"> {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<ContextState> | null;
    return { weatherOn: kept?.weatherOn === true, checking: kept?.checking === true };
  } catch {
    return { weatherOn: false, checking: false };
  }
}

export const useMoment = create<ContextState>()((set, get) => {
  const keep = () => {
    try {
      const { weatherOn, checking } = get();
      localStorage.setItem(KEY, JSON.stringify({ weatherOn, checking }));
    } catch {
      // Storage unavailable: it holds for this run.
    }
  };
  return {
    // What you are doing and the sliders are for now, not for the next start.
    activity: null,
    hard: null,
    dark: null,
    ...read(),
    weather: null,
    setActivity: (activity) => set({ activity }),
    setHard: (value) => set({ hard: value === 0 ? null : { value, at: Date.now() } }),
    setDark: (value) => set({ dark: value === 0 ? null : { value, at: Date.now() } }),
    setWeatherOn: (weatherOn) => {
      set({ weatherOn, weather: weatherOn ? get().weather : null });
      keep();
    },
    setWeather: (weather) => set({ weather }),
    setChecking: (checking) => {
      set({ checking });
      keep();
    },
  };
});

/** The ISO week number: the check leans on even weeks and not on odd ones. */
export function isoWeek(at: number): number {
  const date = new Date(at);
  const day = (date.getDay() + 6) % 7;
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - day + 3);
  const firstThursday = new Date(date.getFullYear(), 0, 4);
  return (
    1 +
    Math.round(
      ((date.getTime() - firstThursday.getTime()) / 86_400_000 -
        3 +
        ((firstThursday.getDay() + 6) % 7)) /
        7,
    )
  );
}

/** Whether the setting is leaned on now: always, or on even weeks while checking. */
export function leaningNow(checking: boolean, now: number): boolean {
  return !checking || isoWeek(now) % 2 === 0;
}

/** What the engine reads about the moment. */
export interface Moment {
  part: Part;
  activity: Activity | null;
  weather: Weather["kind"] | null;
  hard: number;
  dark: number;
  /** The part of the day, the activity and the weather lean (the check may turn them off). */
  lean: boolean;
}

export function momentNow(now: number): Moment {
  const s = useMoment.getState();
  return {
    part: partOf(now),
    activity: s.activity,
    weather: s.weatherOn ? (s.weather?.kind ?? null) : null,
    hard: faded(s.hard, now),
    dark: faded(s.dark, now),
    lean: leaningNow(s.checking, now),
  };
}

/** What a play's start tells the diary about the moment. */
export function playExtra(now: number, fromSelection: boolean) {
  const s = useMoment.getState();
  const hard = faded(s.hard, now);
  const dark = faded(s.dark, now);
  return {
    activity: s.activity,
    weather: s.weatherOn && s.weather ? s.weather : null,
    mood: hard !== 0 || dark !== 0 ? { hard, dark } : null,
    context: fromSelection ? leaningNow(s.checking, now) : null,
  };
}

// --- leaning by the moment ----------------------------------------------------------

/** Heard out and left, counted only over plays in the same moment (the part of the day, what you did, the weather). */
export interface MomentTaste {
  tracks: ReadonlyMap<number, { good: number; bad: number }>;
  plays: number;
}

/**
 * The diary's plays at moments like this one: the same part of the day, and
 * — when said — the same activity and weather. Older plays count less.
 */
export function momentTaste(rows: readonly PlayRow[], moment: Moment, now: number): MomentTaste {
  const tracks = new Map<number, { good: number; bad: number }>();
  let plays = 0;
  for (const row of rows) {
    const ctx = row[8];
    if (ctx === undefined) continue;
    if ((ctx & CTX.partMask) !== moment.part) continue;
    if (moment.activity && ((ctx >> CTX.activityShift) & 0b111) !== ACTIVITY_CODE[moment.activity])
      continue;
    if (moment.weather && ((ctx >> CTX.weatherShift) & 0b1111) !== WEATHER_CODE[moment.weather])
      continue;
    const [track, , at, outcome, heardS] = row;
    const weight = 0.5 ** ((now - at) / (180 * 86_400_000));
    const one = tracks.get(track) ?? { good: 0, bad: 0 };
    if (outcome === OUTCOME.finished || outcome === OUTCOME.again) one.good += weight;
    else if (outcome === OUTCOME.rejected) one.bad += 2 * weight;
    else if (outcome === OUTCOME.skipped && heardS < 30) one.bad += weight;
    else continue;
    tracks.set(track, one);
    plays += 1;
  }
  return { tracks, plays };
}

/** How much the moment leans a track: heard out at times like this, or left. */
export function momentLean(trackId: number, taste: MomentTaste | null): number {
  const one = taste?.tracks.get(trackId);
  if (!one) return 0;
  // Two plays of doubt before the counts speak, as the diary's own lean does.
  return (one.good - one.bad) / (one.good + one.bad + 2);
}

/** Running and falling asleep keep strictly to the sound; the rest only lean. */
export function strictActivity(activity: Activity | null): boolean {
  return activity === "running" || activity === "sleep";
}

/** Whether a track fits a strict activity: only by its measured sound, never guessed. */
export function fitsActivity(activity: Activity, sound: SoundProfile | undefined): boolean {
  if (!sound) return false;
  const bpm = sound.bpm ?? 0;
  if (activity === "running") {
    return sound.energy >= 0.55 && ((bpm >= 150 && bpm <= 190) || (bpm >= 75 && bpm <= 95));
  }
  if (activity === "sleep") {
    return sound.energy <= 0.38 && (sound.bpm === null || bpm <= 95) && sound.lufs <= -11;
  }
  return true;
}

/** A soft activity's lean, and the mood sliders', from the sound (tags where it is unknown). */
export function soundMoodLean(
  track: Track,
  sound: SoundProfile | undefined,
  moment: Moment,
): number {
  const energy = sound?.energy ?? (isUpbeat(track) ? 0.75 : isCalm(track) ? 0.3 : null);
  const brightness = sound?.brightness ?? null;
  let lean = 0;
  if (energy !== null) {
    lean += moment.hard * (energy - 0.5) * 1.6;
    if (moment.activity === "work") lean -= Math.abs(energy - 0.55) * 0.8;
    if (moment.activity === "reading") lean -= Math.max(0, energy - 0.45) * 1.2;
    if (moment.activity === "road") lean += (energy - 0.5) * 0.6;
  }
  if (brightness !== null) {
    lean += moment.dark * (0.5 - brightness) * 1.2;
    if (moment.activity === "reading") lean -= Math.max(0, brightness - 0.6) * 0.8;
  }
  return lean;
}

// --- the check ------------------------------------------------------------------------

export interface CheckSide {
  plays: number;
  finished: number;
}

export interface CheckResult {
  on: CheckSide;
  off: CheckSide;
  /** Enough plays on both sides to say anything. */
  enough: boolean;
  /** How many points more often tracks are heard out with the setting (negative: less). */
  difference: number;
}

/** Plays a side needs before the check says anything. */
export const CHECK_PLAYS = 40;
/** A difference this small is no difference. */
export const CHECK_POINTS = 5;

/** The selection's plays with and without the setting, and how often each was heard out. */
export function checkResult(rows: readonly PlayRow[]): CheckResult {
  const on: CheckSide = { plays: 0, finished: 0 };
  const off: CheckSide = { plays: 0, finished: 0 };
  for (const row of rows) {
    const ctx = row[8];
    if (ctx === undefined || !(ctx & CTX.fromSelection)) continue;
    const outcome = row[3];
    // A stopped play says nothing either way.
    if (outcome === OUTCOME.stopped) continue;
    const side = ctx & CTX.contextOn ? on : off;
    side.plays += 1;
    if (outcome === OUTCOME.finished || outcome === OUTCOME.again) side.finished += 1;
  }
  const share = (side: CheckSide) => (side.plays > 0 ? (100 * side.finished) / side.plays : 0);
  return {
    on,
    off,
    enough: on.plays >= CHECK_PLAYS && off.plays >= CHECK_PLAYS,
    difference: share(on) - share(off),
  };
}

/** The check's answer in plain words, never claiming more than the plays show. */
export function checkWords(result: CheckResult): string {
  const percent = (side: CheckSide) =>
    side.plays > 0 ? Math.round((100 * side.finished) / side.plays) : 0;
  if (!result.enough) {
    return `Пока мало прослушиваний: с обстановкой ${result.on.plays}, без — ${result.off.plays}; нужно хотя бы по ${CHECK_PLAYS}.`;
  }
  const on = percent(result.on);
  const off = percent(result.off);
  if (Math.abs(result.difference) < CHECK_POINTS) {
    return `Разницы нет: дослушиваешь ${on} % с обстановкой и ${off} % без. Обстановка не помогает — так и есть.`;
  }
  return result.difference > 0
    ? `С обстановкой дослушиваешь чаще: ${on} % против ${off} %.`
    : `Без обстановки дослушиваешь чаще: ${off} % против ${on} %. Её можно выключить.`;
}

export type { Evidence };
