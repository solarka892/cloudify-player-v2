// Lyrics in time: LRC's `[mm:ss.xx] words` lines, as LRCLIB sends them.

export interface Line {
  /** Seconds into the song. */
  at: number;
  text: string;
}

const STAMP = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const OFFSET = /^\[offset:\s*([+-]?\d+)\s*\]$/i;

/**
 * The lines in time order. A line may carry several stamps (a chorus sung
 * twice); `[offset:+250]` moves every line; tags like `[ar:…]` are skipped.
 * Empty lines keep their place: they are the pauses between verses.
 */
export function parseLrc(text: string): Line[] {
  let offset = 0;
  const lines: Line[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const row = raw.trim();
    const shift = row.match(OFFSET);
    if (shift?.[1]) {
      offset = Number(shift[1]) / 1000;
      continue;
    }
    const stamps: number[] = [];
    let rest = row;
    STAMP.lastIndex = 0;
    for (let match = STAMP.exec(row); match; match = STAMP.exec(row)) {
      const fraction = match[3] ?? "0";
      const seconds =
        Number(match[1]) * 60 + Number(match[2]) + Number(fraction) / 10 ** fraction.length;
      stamps.push(seconds);
      rest = row.slice(match.index + match[0].length);
    }
    if (stamps.length === 0) continue;
    const words = rest.replace(STAMP, "").trim();
    for (const at of stamps) lines.push({ at: Math.max(0, at - offset), text: words });
  }
  return lines.sort((a, b) => a.at - b.at);
}

/** The line being sung at `seconds`: the last that has started; -1 before the first. */
export function lineAt(lines: readonly Line[], seconds: number): number {
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if ((lines[middle]?.at ?? Number.POSITIVE_INFINITY) <= seconds) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return found;
}

/** Plain lyrics as lines, without times. */
export function plainLines(text: string): string[] {
  return text.split(/\r?\n/).map((line) => line.trim());
}

/** An upload this close in length (seconds) to the timed song is the same recording. */
export const CLOSE_SECONDS = 4;
/** The slowest and the fastest version the lines can still be stretched to. */
const FIT_FROM = 0.5;
const FIT_TO = 2;

/**
 * How much longer (1.25) or shorter (0.8) this upload is than the song the
 * lines were timed for — a «slowed» or «sped up» version. `null` when it is
 * about the same length (nothing to stretch) or so far apart that stretching
 * would be a guess.
 */
export function fitRatio(songSeconds: number, trackSeconds: number): number | null {
  if (!(songSeconds > 0) || !(trackSeconds > 0)) return null;
  if (Math.abs(songSeconds - trackSeconds) <= CLOSE_SECONDS) return null;
  const ratio = trackSeconds / songSeconds;
  return ratio >= FIT_FROM && ratio <= FIT_TO ? ratio : null;
}

/** The lines stretched by `ratio` and moved by `shift` seconds, never before the start. */
export function fitLines(lines: readonly Line[], ratio: number, shift: number): Line[] {
  if (ratio === 1 && shift === 0) return [...lines];
  return lines.map((line) => ({ at: Math.max(0, line.at * ratio + shift), text: line.text }));
}
