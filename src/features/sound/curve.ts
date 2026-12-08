import { BANDS } from "@/features/sound/settings";

// The equaliser's curve, worked out the way Web Audio's own filters work
// (the RBJ cookbook: shelves at the two ends, peaks between), so the desk can
// draw it before any sound has played.

const RATE = 48_000;
const Q = 1.1;

type Kind = "lowshelf" | "highshelf" | "peaking";

/** One band's effect in dB at `hz`. */
function bandDb(kind: Kind, centre: number, gain: number, hz: number): number {
  if (gain === 0) return 0;
  const a = 10 ** (gain / 40);
  const w0 = (2 * Math.PI * centre) / RATE;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  let b0: number;
  let b1: number;
  let b2: number;
  let a0: number;
  let a1: number;
  let a2: number;
  if (kind === "peaking") {
    const alpha = sin / (2 * Q);
    b0 = 1 + alpha * a;
    b1 = -2 * cos;
    b2 = 1 - alpha * a;
    a0 = 1 + alpha / a;
    a1 = -2 * cos;
    a2 = 1 - alpha / a;
  } else {
    // Web Audio's shelves have a slope of 1.
    const alpha = (sin / 2) * Math.SQRT2;
    const root = 2 * Math.sqrt(a) * alpha;
    if (kind === "lowshelf") {
      b0 = a * (a + 1 - (a - 1) * cos + root);
      b1 = 2 * a * (a - 1 - (a + 1) * cos);
      b2 = a * (a + 1 - (a - 1) * cos - root);
      a0 = a + 1 + (a - 1) * cos + root;
      a1 = -2 * (a - 1 + (a + 1) * cos);
      a2 = a + 1 + (a - 1) * cos - root;
    } else {
      b0 = a * (a + 1 + (a - 1) * cos + root);
      b1 = -2 * a * (a - 1 + (a + 1) * cos);
      b2 = a * (a + 1 + (a - 1) * cos - root);
      a0 = a + 1 - (a - 1) * cos + root;
      a1 = 2 * (a - 1 - (a + 1) * cos);
      a2 = a + 1 - (a - 1) * cos - root;
    }
  }
  const w = (2 * Math.PI * hz) / RATE;
  const c1 = Math.cos(w);
  const s1 = Math.sin(w);
  const c2 = Math.cos(2 * w);
  const s2 = Math.sin(2 * w);
  const numRe = b0 + b1 * c1 + b2 * c2;
  const numIm = -(b1 * s1 + b2 * s2);
  const denRe = a0 + a1 * c1 + a2 * c2;
  const denIm = -(a1 * s1 + a2 * s2);
  const power = (numRe * numRe + numIm * numIm) / (denRe * denRe + denIm * denIm);
  return 10 * Math.log10(power);
}

/** The whole equaliser's effect in dB at each frequency. */
export function curveDb(
  gains: readonly number[],
  preamp: number,
  frequencies: readonly number[],
): number[] {
  return frequencies.map(
    (hz) =>
      preamp +
      BANDS.reduce((sum, centre, index) => {
        const kind: Kind =
          index === 0 ? "lowshelf" : index === BANDS.length - 1 ? "highshelf" : "peaking";
        return sum + bandDb(kind, centre, gains[index] ?? 0, hz);
      }, 0),
  );
}

/** `count` frequencies spread evenly on a log scale from 20 Hz to 20 kHz. */
export function logFrequencies(count: number): number[] {
  return Array.from({ length: count }, (_, i) => 20 * 1000 ** (i / (count - 1)));
}
