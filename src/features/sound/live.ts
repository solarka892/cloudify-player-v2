import { existingGraph, useRouting } from "@/features/sound/graph";

// The sound as it plays, in three bands, for the light to dance to: the
// bass, the middle, the highs, each 0…1, rising fast and falling slower so
// the light follows a beat without jitter.

export interface LiveLevels {
  bass: number;
  mid: number;
  high: number;
}

const RANGES: Record<keyof LiveLevels, [number, number]> = {
  bass: [30, 160],
  mid: [160, 2000],
  high: [2000, 10000],
};

let bins: Uint8Array<ArrayBuffer> | null = null;
const shown: LiveLevels = { bass: 0, mid: 0, high: 0 };

/** The three levels now, or `null` when the sound does not go through the graph. */
export function liveLevels(): LiveLevels | null {
  const graph = existingGraph();
  if (!graph || useRouting.getState().mode === "direct") return null;
  const { analyser, context } = graph;
  if (!bins || bins.length !== analyser.frequencyBinCount) {
    bins = new Uint8Array(analyser.frequencyBinCount);
  }
  analyser.getByteFrequencyData(bins);
  const hz = context.sampleRate / analyser.fftSize;
  for (const key of Object.keys(RANGES) as (keyof LiveLevels)[]) {
    const [low, high] = RANGES[key];
    const from = Math.max(1, Math.floor(low / hz));
    const to = Math.min(bins.length - 1, Math.ceil(high / hz));
    let sum = 0;
    for (let i = from; i <= to; i++) sum += bins[i] ?? 0;
    const level = to >= from ? sum / ((to - from + 1) * 255) : 0;
    const ease = level > shown[key] ? 0.6 : 0.12;
    shown[key] += (level - shown[key]) * ease;
  }
  return shown;
}
