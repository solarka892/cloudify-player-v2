import { create } from "zustand";
import { type KnownSound, soundProfile } from "@/api/sound";
import { BANDS, EQ_RANGE, isFlat, type SoundSettings } from "@/features/sound/settings";

// The one Web Audio graph every deck of the player plays through:
//
//   deck ─ gate ─ level ─ shape ─ fade ┐
//   deck ─ gate ─ level ─ shape ─ fade ┴─ preamp ─ ten bands ─┬─ dry ──────────────┬─ balance ─ volume ─ out
//                                                     └─ compressor ─ wet ─┘      └─ analyser (the light)
//
// «gate» goes quiet over a seek (see `startAudioEngine`); «level» evens tracks out by their measured loudness; «shape» is an own
// file's own gain and fades (set in its edit panel); «fade» crosses one
// track into the next; the compressor is the night mode. Nothing is switched
// in and out: a flat band, a dry path and a zero balance change nothing, so
// changes ramp smoothly instead of clicking.

/** What every track is levelled to, in LUFS (where streaming services level). */
export const TARGET_LUFS = -14;
/** The most a quiet track is raised and a loud one lowered, in dB. */
const MAX_RAISE = 6;
const MAX_LOWER = 12;
/** Room kept under full scale when a quiet track is raised. */
const HEADROOM_DB = 1;
/** How quickly settings and levels move, as a time constant in seconds. */
const GLIDE = 0.04;

export interface DeckNodes {
  gate: GainNode;
  level: GainNode;
  shape: GainNode;
  fade: GainNode;
}

export interface Graph {
  context: AudioContext;
  analyser: AnalyserNode;
  /** Routes an element through the graph, for good: an element is routed once. */
  route: (element: HTMLMediaElement) => DeckNodes;
  apply: (settings: SoundSettings, volume: number) => void;
  /** The equaliser's curve in dB at these frequencies, as it is set now. */
  response: (frequencies: Float32Array) => Float32Array;
}

/**
 * Why the sound goes around the equaliser: this window has no Web Audio, or
 * the graph gave only silence. The sound desk says it (`t.sound.reasons`).
 */
export type DirectReason = "noWebAudio" | "silence";

/** How the sound goes out, for the sound desk to say. */
interface Routing {
  /** «graph»: through the equaliser; «direct»: around it (no Web Audio here, or it gave silence). */
  mode: "graph" | "direct";
  /** Why it goes around, when it does. */
  reason: DirectReason | null;
  /** The playing track's level: its measured loudness and what was done about it. */
  level: { trackId: number; lufs: number; gainDb: number } | null;
  setDirect: (reason: DirectReason) => void;
  /** Back through the equaliser after silence: the engine rebuilds its decks and tries again. */
  retry: () => void;
  setLevel: (level: Routing["level"]) => void;
}

export const useRouting = create<Routing>()((set) => ({
  mode: "graph",
  reason: null,
  level: null,
  setDirect: (reason) => set({ mode: "direct", reason }),
  retry: () => set((s) => (s.reason === "silence" ? { mode: "graph", reason: null } : s)),
  setLevel: (level) => set({ level }),
}));

let graph: Graph | null = null;

/** The graph, made on first use; `null` where Web Audio is missing. */
export function soundGraph(): Graph | null {
  if (graph) return graph;
  if (useRouting.getState().mode === "direct") return null;
  const Context: typeof AudioContext | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) {
    useRouting.getState().setDirect("noWebAudio");
    return null;
  }
  const context = new Context({ latencyHint: "playback" });
  const input = context.createGain();
  const preamp = context.createGain();
  const bands = BANDS.map((hz, index) => {
    const filter = context.createBiquadFilter();
    filter.type = index === 0 ? "lowshelf" : index === BANDS.length - 1 ? "highshelf" : "peaking";
    filter.frequency.value = hz;
    filter.Q.value = 1.1;
    filter.gain.value = 0;
    return filter;
  });
  const dry = context.createGain();
  const compressor = context.createDynamicsCompressor();
  // Soft: lifts what is quiet and holds back what is loud, without pumping.
  compressor.threshold.value = -32;
  compressor.knee.value = 18;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.01;
  compressor.release.value = 0.35;
  const wet = context.createGain();
  wet.gain.value = 0;
  const balance = context.createStereoPanner();
  const volume = context.createGain();
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.72;

  input.connect(preamp);
  let previous: AudioNode = preamp;
  for (const band of bands) {
    previous.connect(band);
    previous = band;
  }
  previous.connect(dry);
  previous.connect(compressor);
  compressor.connect(wet);
  dry.connect(balance);
  wet.connect(balance);
  balance.connect(volume);
  balance.connect(analyser);
  volume.connect(context.destination);

  const glide = (param: AudioParam, value: number) =>
    param.setTargetAtTime(value, context.currentTime, GLIDE);

  graph = {
    context,
    analyser,
    route: (element) => {
      const source = context.createMediaElementSource(element);
      const gate = context.createGain();
      const level = context.createGain();
      const shape = context.createGain();
      const fade = context.createGain();
      source.connect(gate);
      gate.connect(level);
      level.connect(shape);
      shape.connect(fade);
      fade.connect(input);
      return { gate, level, shape, fade };
    },
    apply: (settings, volumeLevel) => {
      const eq = settings.equaliser;
      const flat = isFlat(eq);
      glide(preamp.gain, dbToGain(flat ? 0 : eq.preamp));
      bands.forEach((band, index) => {
        glide(band.gain, flat ? 0 : (eq.gains[index] ?? 0));
      });
      glide(dry.gain, settings.night ? 0 : 1);
      // The compressor's own make-up lifts the night mode back to about the same loudness.
      glide(wet.gain, settings.night ? 1 : 0);
      glide(balance.pan, settings.balance);
      glide(volume.gain, volumeLevel);
    },
    response: (frequencies) => {
      const at = new Float32Array(frequencies);
      const total = new Float32Array(at.length);
      const magnitude = new Float32Array(at.length);
      const phase = new Float32Array(at.length);
      for (const band of bands) {
        band.getFrequencyResponse(at, magnitude, phase);
        magnitude.forEach((value, i) => {
          total[i] = (total[i] ?? 0) + 20 * Math.log10(value || 1e-6);
        });
      }
      const pre = 20 * Math.log10(preamp.gain.value || 1e-6);
      return total.map((db) => Math.max(-EQ_RANGE * 2, Math.min(EQ_RANGE * 2, db + pre)));
    },
  };
  return graph;
}

/** The graph only if it has been made already. */
export function existingGraph(): Graph | null {
  return graph;
}

export function dbToGain(db: number): number {
  return 10 ** (db / 20);
}

/**
 * How much to raise or lower a track so it plays at the target: never more
 * than 6 dB up (and never into clipping) or 12 dB down.
 */
export function levelFor(profile: KnownSound["profile"]): number {
  const wanted = TARGET_LUFS - profile.lufs;
  const room = -HEADROOM_DB - profile.peakDb;
  return Math.max(-MAX_LOWER, Math.min(MAX_RAISE, wanted, Math.max(0, room)));
}

const known = new Map<number, KnownSound | null>();
const asking = new Map<number, Promise<KnownSound | null>>();

/** A track's measured sound: from memory, or measured now (once at a time per track). */
export function measured(trackId: number): Promise<KnownSound | null> {
  if (known.has(trackId)) return Promise.resolve(known.get(trackId) ?? null);
  const pending = asking.get(trackId);
  if (pending) return pending;
  const asked = soundProfile(trackId)
    .catch(() => null)
    .then((sound) => {
      asking.delete(trackId);
      // A failed measurement is asked again next time; a silent track is remembered as such.
      if (sound) known.set(trackId, sound);
      return sound;
    });
  asking.set(trackId, asked);
  return asked;
}

/** What is already in memory about a track's sound, without asking. */
export function measuredNow(trackId: number): KnownSound | null {
  return known.get(trackId) ?? null;
}
