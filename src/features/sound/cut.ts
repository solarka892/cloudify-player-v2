import type { LocalSound } from "@/api/localFiles";

// How an own file is played without touching the file: where it starts and
// ends, how it fades in and out, and how much louder or quieter it is. The
// player works in «played» seconds (0 is the trim's start); the file in its
// own seconds. Mirrors `local_files::SoundEdit` on the Rust side.

/** A trimmed file still plays at least this many seconds. Mirrors `MIN_LENGTH`. */
export const MIN_LENGTH = 1;
/** The longest fade, in seconds. Mirrors `MAX_FADE`. */
export const MAX_FADE = 30;
/** How far the gain goes either way, in dB. Mirrors `MAX_GAIN`. */
export const MAX_GAIN = 12;
/** A normalised file's loudest moment sits this far under full scale, in dB. */
export const NORMAL_PEAK_DB = -1;

/** As the file is. */
export const PLAIN: LocalSound = { start: 0, end: null, fadeIn: 0, fadeOut: 0, gainDb: 0 };

export function isPlain(cut: LocalSound | null | undefined): boolean {
  return (
    !cut ||
    (cut.start === 0 &&
      cut.end === null &&
      cut.fadeIn === 0 &&
      cut.fadeOut === 0 &&
      cut.gainDb === 0)
  );
}

export function sameCut(a: LocalSound, b: LocalSound): boolean {
  return (
    a.start === b.start &&
    a.end === b.end &&
    a.fadeIn === b.fadeIn &&
    a.fadeOut === b.fadeOut &&
    a.gainDb === b.gainDb
  );
}

const finite = (value: number) => (Number.isFinite(value) ? value : 0);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Made safe to play for a file of `full` seconds (0: length unknown): inside
 * the file, at least a second long, fades that fit, gain in range. The same
 * rules as Rust's `SoundEdit::sane`, so what the panel shows is what is kept.
 */
export function saneCut(cut: LocalSound, full: number): LocalSound {
  const length = Math.max(0, finite(full));
  let start = Math.max(0, finite(cut.start));
  if (length > 0) start = Math.min(start, Math.max(0, length - MIN_LENGTH));
  let end: number | null = null;
  if (cut.end !== null && Number.isFinite(cut.end)) {
    const wanted = Math.max(cut.end, start + MIN_LENGTH);
    end =
      length > 0 && wanted >= length - 0.01 ? null : length > 0 ? Math.min(wanted, length) : wanted;
  }
  const millis = (value: number) => Math.round(value * 1000) / 1000;
  start = millis(start);
  end = end === null ? null : millis(end);
  const plays = end !== null ? end - start : length > 0 ? length - start : Number.POSITIVE_INFINITY;
  let fadeIn = clamp(finite(cut.fadeIn), 0, MAX_FADE);
  let fadeOut = clamp(finite(cut.fadeOut), 0, MAX_FADE);
  if (fadeIn + fadeOut > plays) {
    const share = plays / (fadeIn + fadeOut);
    fadeIn *= share;
    fadeOut *= share;
  }
  return {
    start,
    end,
    fadeIn: Math.floor(fadeIn * 10) / 10,
    fadeOut: Math.floor(fadeOut * 10) / 10,
    gainDb: Math.round(clamp(finite(cut.gainDb), -MAX_GAIN, MAX_GAIN) * 10) / 10,
  };
}

/** The part of the file that plays, in the file's own seconds; `to` is `NaN` while the length is unknown. */
export function span(cut: LocalSound | null, fileSeconds: number): { from: number; to: number } {
  const known = Number.isFinite(fileSeconds) && fileSeconds > 0 ? fileSeconds : Number.NaN;
  if (!cut) return { from: 0, to: known };
  const to = cut.end === null ? known : Number.isNaN(known) ? cut.end : Math.min(cut.end, known);
  return { from: Number.isNaN(known) ? cut.start : Math.min(cut.start, known), to };
}

/** How long the cut plays, for a file of so many seconds; `NaN` while unknown. */
export function playedLength(cut: LocalSound | null, fileSeconds: number): number {
  const { from, to } = span(cut, fileSeconds);
  return Math.max(0, to - from);
}

/** A played second, as a second of the file. */
export function toFile(position: number, cut: LocalSound | null): number {
  return Math.max(0, position) + (cut?.start ?? 0);
}

/** A second of the file, as a played second (0 at the trim's start). */
export function fromFile(seconds: number, cut: LocalSound | null): number {
  return Math.max(0, seconds - (cut?.start ?? 0));
}

/**
 * The fades' share of the sound at a played second, 0…1, without the gain.
 * The curves are a quarter of a sine: they sound even, where a straight line
 * seems to rush at the quiet end.
 */
export function envelopeAt(position: number, length: number, cut: LocalSound | null): number {
  if (!cut) return 1;
  let level = 1;
  if (cut.fadeIn > 0 && position < cut.fadeIn) {
    level = Math.min(level, Math.sin((clamp(position / cut.fadeIn, 0, 1) * Math.PI) / 2));
  }
  if (cut.fadeOut > 0 && Number.isFinite(length)) {
    const left = length - position;
    if (left < cut.fadeOut) {
      level = Math.min(level, Math.sin((clamp(left / cut.fadeOut, 0, 1) * Math.PI) / 2));
    }
  }
  return level;
}

/** Points along each fade, so a straight ramp between them follows the curve. */
const FADE_STEPS = 24;

/**
 * Where the fades go from `position` on: played seconds and the fades' share
 * there, in order, for the player to ramp between. Empty when nothing fades ahead.
 */
export function envelopeAhead(
  position: number,
  length: number,
  cut: LocalSound | null,
): { at: number; level: number }[] {
  if (!cut) return [];
  const moments = new Set<number>();
  if (cut.fadeIn > 0) {
    for (let i = 0; i <= FADE_STEPS; i++) moments.add((cut.fadeIn * i) / FADE_STEPS);
  }
  if (cut.fadeOut > 0 && Number.isFinite(length)) {
    const from = Math.max(0, length - cut.fadeOut);
    for (let i = 0; i <= FADE_STEPS; i++) moments.add(from + ((length - from) * i) / FADE_STEPS);
  }
  return [...moments]
    .filter((at) => at > position)
    .sort((a, b) => a - b)
    .map((at) => ({ at, level: envelopeAt(at, length, cut) }));
}

/** The gain that brings a file's loudest moment to just under full scale, in dB. */
export function normalGain(peakDb: number): number {
  return Math.round(clamp(NORMAL_PEAK_DB - finite(peakDb), -MAX_GAIN, MAX_GAIN) * 2) / 2;
}

/** The part of a whole file's outline that plays. */
export function sliceOutline(
  outline: readonly number[],
  fileSeconds: number,
  cut: LocalSound | null,
): number[] {
  if (!cut || outline.length === 0 || !(fileSeconds > 0)) return [...outline];
  const { from, to } = span(cut, fileSeconds);
  const first = Math.floor((from / fileSeconds) * outline.length);
  const last = Math.ceil((to / fileSeconds) * outline.length);
  return outline.slice(clamp(first, 0, outline.length - 1), clamp(last, first + 1, outline.length));
}

/** Seconds as `m:ss.t` (`1:05.3`), for the exact time fields. */
export function clock(seconds: number): string {
  const tenths = Math.round(Math.max(0, finite(seconds)) * 10);
  const minutes = Math.floor(tenths / 600);
  const rest = (tenths % 600) / 10;
  return `${minutes}:${rest < 10 ? "0" : ""}${rest.toFixed(1)}`;
}

/** A time as typed (`1:05.3`, `65.3`, `1:05`, `1,5`), in seconds; `null` when it is not one. */
export function readClock(text: string): number | null {
  const clean = text.trim().replace(",", ".");
  const match = /^(?:(\d+):)?(\d+(?:\.\d*)?)$/.exec(clean);
  if (!match) return null;
  const minutes = match[1] ? Number(match[1]) : 0;
  const seconds = Number(match[2]);
  if (match[1] && seconds >= 60) return null;
  const total = minutes * 60 + seconds;
  return Number.isFinite(total) ? total : null;
}
