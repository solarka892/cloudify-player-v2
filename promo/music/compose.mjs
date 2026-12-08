// Cloudify promo theme: an original 62 s deep-house cue, synthesised from scratch.
// No samples, no dependencies. Run: node compose.mjs
// Writes ../public/music/theme.wav (48 kHz, stereo, 16-bit) and theme.json (markers).

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(HERE, '..', 'public', 'music');

// ---------------------------------------------------------------- constants
const SR = 48000;
const BPM = 120;
const BEAT = 60 / BPM; // 0.5 s
const BAR = BEAT * 4; // 2.0 s
const DUR = 62;
const N = SR * DUR;
const TARGET_LUFS = -14;
const CEILING_DB = -1.5;
const TAU = Math.PI * 2;

const barT = (bar) => (bar - 1) * BAR; // bars are 1-indexed
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// deterministic noise
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261208);
const noise = () => rand() * 2 - 1;

// ---------------------------------------------------------------- DSP bits
// Topology-preserving state-variable filter (Zavalishin), safe to modulate.
class SVF {
  constructor(fc = 1000, q = 0.707) {
    this.ic1 = 0;
    this.ic2 = 0;
    this.lp = 0;
    this.bp = 0;
    this.hp = 0;
    this.set(fc, q);
  }
  set(fc, q) {
    const g = Math.tan((Math.PI * clamp(fc, 10, SR * 0.45)) / SR);
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }
  run(v0) {
    const v3 = v0 - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2;
    this.bp = v1;
    this.hp = v0 - this.k * v1 - v2;
    return v2;
  }
}

// polyBLEP residual for band-limited saw/square
function blep(t, dt) {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}
const sawB = (ph, dt) => 2 * ph - 1 - blep(ph, dt);
const sqrB = (ph, dt) => {
  let v = ph < 0.5 ? 1 : -1;
  v += blep(ph, dt);
  v -= blep((ph + 0.5) % 1, dt);
  return v;
};

// raised-cosine attack, hold, raised-cosine release: no clicks at either end
function gate(t, a, len, r) {
  if (t < 0) return 0;
  let e = t < a ? 0.5 - 0.5 * Math.cos((Math.PI * t) / a) : 1;
  if (t > len) {
    const u = (t - len) / r;
    if (u >= 1) return 0;
    e *= 0.5 + 0.5 * Math.cos(Math.PI * u);
  }
  return e;
}
const panL = (p) => Math.cos(((p + 1) * Math.PI) / 4);
const panR = (p) => Math.sin(((p + 1) * Math.PI) / 4);

// keyframe automation: [[t, v], ...] linear in between
function automation(keys) {
  const a = new Float32Array(N);
  let k = 0;
  for (let n = 0; n < N; n++) {
    const t = n / SR;
    while (k < keys.length - 2 && t >= keys[k + 1][0]) k++;
    const [t0, v0] = keys[k];
    const [t1, v1] = keys[k + 1];
    const u = t1 > t0 ? clamp((t - t0) / (t1 - t0), 0, 1) : 1;
    a[n] = v0 + (v1 - v0) * u;
  }
  return a;
}
// same, but interpolated in log space (for filter cutoffs)
function automationExp(keys) {
  const a = automation(keys.map(([t, v]) => [t, Math.log(v)]));
  for (let n = 0; n < N; n++) a[n] = Math.exp(a[n]);
  return a;
}

const mkBus = () => [new Float32Array(N), new Float32Array(N)];
const span = (t0, len) => [Math.max(0, Math.round(t0 * SR)), Math.min(N, Math.round((t0 + len) * SR))];

// ---------------------------------------------------------------- harmony
// F minor, one chord per bar: Fm9 | Dbmaj7 | Abmaj7(add9) | Eb6 (sus4 -> 3)
const ROOTS = [41, 37, 32, 39]; // F2 Db2 Ab1 Eb2
// four voice-led pad voices (bass supplies the roots)
const VOX = [
  [56, 60, 63, 67], // Fm9:     Ab3 C4 Eb4 G4
  [56, 60, 61, 65], // Dbmaj7:  Ab3 C4 Db4 F4
  [55, 58, 60, 63], // Abmaj7/9: G3 Bb3 C4 Eb4
  [58, 60, 63, 68], // Eb6 sus: Bb3 C4 Eb4 Ab4 -> G4 on beat 3
];
const chordIdx = (bar) => (bar - 1) % 4;
function voicingAt(bar, beat) {
  const v = VOX[chordIdx(bar)].slice();
  if (chordIdx(bar) === 3 && beat >= 2) v[3] = 67;
  return v;
}

// ---------------------------------------------------------------- buses
const B = {
  pad: mkBus(),
  arp: mkBus(),
  lead: mkBus(),
  bell: mkBus(),
  stab: mkBus(),
  bass: mkBus(),
  kick: mkBus(),
  clap: mkBus(),
  hat: mkBus(),
  fill: mkBus(),
  fx: mkBus(),
};
const markers = { kicks: [], claps: [], impacts: [], fills: [] };
const kickTimes = [];

// ---------------------------------------------------------------- instruments
function padNote(t0, len, midi, amp, att, rel) {
  const f = mtof(midi);
  const det = [-13, -6.5, 0, 6.5, 13];
  const pans = [-0.85, -0.45, 0, 0.45, 0.85];
  const osc = det.map((c, i) => ({
    ph: rand(),
    dt: (f * 2 ** (c / 1200)) / SR,
    l: panL(pans[i]),
    r: panR(pans[i]),
  }));
  let sph = rand();
  const sdt = f / SR;
  const [n0, n1] = span(t0, len + rel);
  const g = amp / Math.sqrt(det.length);
  const [L, R] = B.pad;
  for (let n = n0; n < n1; n++) {
    const e = gate((n - n0) / SR, att, len, rel);
    let l = 0;
    let r = 0;
    for (const o of osc) {
      const s = sawB(o.ph, o.dt);
      o.ph += o.dt;
      if (o.ph >= 1) o.ph -= 1;
      l += s * o.l;
      r += s * o.r;
    }
    const sine = Math.sin(TAU * sph) * 0.9; // warm body under the saws
    sph += sdt;
    if (sph >= 1) sph -= 1;
    L[n] += e * (g * l + amp * sine * 0.5);
    R[n] += e * (g * r + amp * sine * 0.5);
  }
}

// two-operator FM: soft pluck (ratio 2) or bell (ratio 3.5)
function fmNote(bus, t0, midi, amp, pan, { ratio = 2, index = 1.8, idxDecay = 0.08, decay = 0.3, len = 1.2 } = {}) {
  const f = mtof(midi);
  const [n0, n1] = span(t0, len);
  const gl = panL(pan) * amp;
  const gr = panR(pan) * amp;
  let pc = 0;
  let pm = 0;
  const dc = f / SR;
  const dm = (f * ratio) / SR;
  const [L, R] = bus;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    const I = index * Math.exp(-t / idxDecay) + 0.12;
    const y = Math.sin(TAU * pc + I * Math.sin(TAU * pm));
    pc += dc;
    pm += dm;
    if (pc >= 1) pc -= 1;
    if (pm >= 1) pm -= 1;
    const e = gate(t, 0.003, len - 0.04, 0.04) * Math.exp(-t / decay);
    L[n] += y * e * gl;
    R[n] += y * e * gr;
  }
}

function leadNote(t0, len, midi, amp, bright = 1, pan = 0) {
  const f = mtof(midi);
  const rel = 0.14;
  const [n0, n1] = span(t0, len + rel);
  const ph = [rand(), rand(), rand()];
  const det = [2 ** (-6 / 1200), 2 ** (6 / 1200), 1];
  const lp = new SVF(1500, 0.9);
  const [L, R] = B.lead;
  let vib = 0;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    if ((n - n0) % 16 === 0) lp.set(700 + bright * (900 + 2600 * Math.exp(-t / 0.22)), 0.9);
    const vibAmt = t > 0.25 ? Math.min(1, (t - 0.25) / 0.3) * 0.0045 : 0;
    vib += 5.2 / SR;
    const fm = 1 + vibAmt * Math.sin(TAU * vib);
    let s = 0;
    for (let i = 0; i < 3; i++) {
      const dt = (f * det[i] * fm) / SR;
      s += i < 2 ? sawB(ph[i], dt) * 0.5 : sqrB(ph[i], dt) * 0.35;
      ph[i] += dt;
      if (ph[i] >= 1) ph[i] -= 1;
    }
    const y = lp.run(s);
    const e = gate(t, 0.008, len, rel) * (0.82 + 0.18 * Math.exp(-t / 0.15));
    L[n] += y * e * amp * panL(pan);
    R[n] += y * e * amp * panR(pan);
  }
}

function stab(t0, midis, amp) {
  const len = 0.15;
  const rel = 0.12;
  midis.forEach((m, i) => {
    const f = mtof(m);
    const pan = (i / (midis.length - 1) - 0.5) * 1.1;
    const [n0, n1] = span(t0, len + rel);
    const lp = new SVF(2000, 1.1);
    const ph = [rand(), rand()];
    const det = [2 ** (-9 / 1200), 2 ** (9 / 1200)];
    const [L, R] = B.stab;
    for (let n = n0; n < n1; n++) {
      const t = (n - n0) / SR;
      if ((n - n0) % 16 === 0) lp.set(450 + 2600 * Math.exp(-t / 0.07), 1.1);
      let s = 0;
      for (let k = 0; k < 2; k++) {
        const dt = (f * det[k]) / SR;
        s += sawB(ph[k], dt);
        ph[k] += dt;
        if (ph[k] >= 1) ph[k] -= 1;
      }
      const y = lp.run(s * 0.5) * gate(t, 0.004, len, rel) * amp;
      L[n] += y * panL(pan);
      R[n] += y * panR(pan);
    }
  });
}

function bassNote(t0, len, midi, amp) {
  const f = mtof(midi);
  const rel = 0.04;
  const [n0, n1] = span(t0, len + rel);
  const lp = new SVF(300, 0.8);
  let ph = 0;
  let sp = rand();
  const dt = f / SR;
  const [L, R] = B.bass;
  const drive = 1.7;
  const norm = Math.tanh(drive);
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    if ((n - n0) % 16 === 0) lp.set(220 + 380 * Math.exp(-t / 0.06), 0.8);
    const sub = Math.sin(TAU * ph);
    const grit = lp.run(sawB(sp, dt));
    ph += dt;
    sp += dt;
    if (ph >= 1) ph -= 1;
    if (sp >= 1) sp -= 1;
    const y = Math.tanh(drive * (sub + 0.45 * grit)) / norm;
    const e = gate(t, 0.005, len, rel) * (0.85 + 0.15 * Math.exp(-t / 0.08));
    L[n] += y * e * amp;
    R[n] += y * e * amp;
  }
}

function kick(t0, amp) {
  const len = 0.5;
  const [n0, n1] = span(t0, len);
  let ph = 0;
  const [L, R] = B.kick;
  const hp = new SVF(1800, 0.7);
  const clickLp = new SVF(8000, 0.7);
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    const f = 46 + 120 * Math.exp(-t / 0.032) + 260 * Math.exp(-t / 0.004);
    ph += f / SR;
    const body = Math.sin(TAU * ph) * Math.exp(-t / 0.3) * gate(t, 0.0012, len - 0.06, 0.06);
    hp.run(noise());
    const click = clickLp.run(hp.hp) * Math.exp(-t / 0.0018) * 0.35;
    const y = Math.tanh(1.5 * (body + click)) * amp;
    L[n] += y;
    R[n] += y;
  }
  kickTimes.push(t0);
  markers.kicks.push(t0);
}

function clap(t0, amp) {
  const len = 0.45;
  const [n0, n1] = span(t0, len);
  const offs = [0, 0.0105, 0.0215, 0.0305];
  const bpL = new SVF(1250, 1.3);
  const bpR = new SVF(1350, 1.3);
  const [L, R] = B.clap;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    let e = 0;
    for (let i = 0; i < offs.length; i++) {
      const u = t - offs[i];
      if (u >= 0) e = Math.max(e, Math.min(1, u / 0.0006) * Math.exp(-u / 0.0065) * (i === 3 ? 1 : 0.8));
    }
    const tu = t - offs[3];
    if (tu > 0) e = Math.max(e, 0.55 * Math.exp(-tu / 0.085));
    e *= gate(t, 0.0003, len - 0.05, 0.05);
    const n1v = noise();
    const n2v = noise();
    bpL.run(n1v);
    bpR.run(0.75 * n1v + 0.66 * n2v);
    L[n] += bpL.bp * e * amp * 2.2;
    R[n] += bpR.bp * e * amp * 2.2;
  }
  markers.claps.push(t0);
}

function hat(t0, amp, open = false, pan = 0.15) {
  const len = open ? 0.42 : 0.07;
  const dec = open ? 0.13 : 0.022;
  const [n0, n1] = span(t0, len);
  const hp = new SVF(open ? 6500 : 7500, 0.75);
  const lp = new SVF(10500, 0.6);
  const [L, R] = B.hat;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    hp.run(noise());
    const y = lp.run(hp.hp) * Math.exp(-t / dec) * gate(t, 0.0008, len - 0.03, 0.03) * amp;
    L[n] += y * panL(pan);
    R[n] += y * panR(pan);
  }
}

function shaker(t0, amp, pan) {
  const len = 0.11;
  const [n0, n1] = span(t0, len);
  const bp = new SVF(5800, 1.1);
  const [L, R] = B.hat;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    bp.run(noise());
    const e = gate(t, 0.006, len - 0.03, 0.03) * Math.exp(-t / 0.03);
    L[n] += bp.bp * e * amp * panL(pan);
    R[n] += bp.bp * e * amp * panR(pan);
  }
}

function crash(t0, amp) {
  const len = 2.2;
  const [n0, n1] = span(t0, len);
  const hpL = new SVF(5200, 0.7);
  const hpR = new SVF(5400, 0.7);
  const lpL = new SVF(10000, 0.6);
  const lpR = new SVF(10000, 0.6);
  const [L, R] = B.hat;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    hpL.run(noise());
    hpR.run(noise());
    const e = gate(t, 0.002, len - 0.4, 0.4) * Math.exp(-t / 0.55);
    L[n] += lpL.run(hpL.hp) * e * amp;
    R[n] += lpR.run(hpR.hp) * e * amp;
  }
}

function tom(t0, fStart, amp, pan) {
  const len = 0.35;
  const [n0, n1] = span(t0, len);
  let ph = 0;
  const [L, R] = B.fill;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    const f = fStart * (0.72 + 0.28 * Math.exp(-t / 0.05));
    ph += f / SR;
    const y = (Math.sin(TAU * ph) + 0.08 * noise() * Math.exp(-t / 0.01)) * Math.exp(-t / 0.13) * gate(t, 0.001, len - 0.05, 0.05) * amp;
    L[n] += y * panL(pan);
    R[n] += y * panR(pan);
  }
}

function snare(t0, amp) {
  const len = 0.22;
  const [n0, n1] = span(t0, len);
  let ph = 0;
  const bp = new SVF(2300, 0.9);
  const [L, R] = B.fill;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    ph += (185 + 60 * Math.exp(-t / 0.01)) / SR;
    bp.run(noise());
    const y = (0.5 * Math.sin(TAU * ph) * Math.exp(-t / 0.04) + 1.4 * bp.bp * Math.exp(-t / 0.07)) * gate(t, 0.0008, len - 0.04, 0.04) * amp;
    L[n] += y;
    R[n] += y;
  }
}

function riser(t0, t1, amp) {
  const len = t1 - t0;
  const [n0, n1] = span(t0, len);
  const fL = new SVF(300, 2.2);
  const fR = new SVF(300, 2.2);
  let ph = 0;
  const [L, R] = B.fx;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    const u = t / len;
    if ((n - n0) % 16 === 0) {
      const fc = 250 * 36 ** u; // 250 Hz -> 9 kHz
      fL.set(fc, 2.2);
      fR.set(fc * 1.04, 2.2);
    }
    fL.run(noise());
    fR.run(noise());
    ph += (180 * 6 ** u) / SR; // faint tonal sweep underneath
    const e = u * u * gate(t, 0.05, len - 0.03, 0.03);
    const tone = Math.sin(TAU * ph) * 0.12;
    L[n] += (fL.bp + tone) * e * amp;
    R[n] += (fR.bp + tone) * e * amp;
  }
}

function impact(t0, amp) {
  const len = 3.2;
  const [n0, n1] = span(t0, len);
  let ph = 0;
  const lpL = new SVF(6000, 0.7);
  const lpR = new SVF(6000, 0.7);
  const [L, R] = B.fx;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    const f = 33 + 30 * Math.exp(-t / 0.35);
    ph += f / SR;
    const g = gate(t, 0.002, len - 0.5, 0.5);
    const boom = Math.sin(TAU * ph) * Math.exp(-t / 0.85) * g;
    if ((n - n0) % 16 === 0) {
      const fc = 180 + 5500 * Math.exp(-t / 0.18);
      lpL.set(fc, 0.7);
      lpR.set(fc, 0.7);
    }
    lpL.run(noise());
    lpR.run(noise());
    const ne = Math.exp(-t / 0.32) * g * 0.6;
    L[n] += (boom + lpL.lp * ne) * amp;
    R[n] += (boom + lpR.lp * ne) * amp;
  }
  markers.impacts.push(t0);
}

// ---------------------------------------------------------------- arrangement
const inRange = (bar, a, b) => bar >= a && bar <= b;
const grooveBars = (bar) => inRange(bar, 5, 14) || inRange(bar, 17, 26);
const FILL_BARS = [14, 16, 20, 24];

// --- pad: per-voice events, common tones tied across bar lines
{
  const events = [[], [], [], []];
  for (let bar = 1; bar <= 29; bar++) {
    const halves = bar === 29 ? [0] : [0, 2];
    for (const beat of halves) {
      const v = voicingAt(bar, beat);
      const t = barT(bar) + beat * BEAT;
      const end = bar === 29 ? 60.2 : t + 2 * BEAT;
      for (let i = 0; i < 4; i++) {
        const prev = events[i][events[i].length - 1];
        if (prev && prev.midi === v[i] && Math.abs(prev.end - t) < 1e-9) prev.end = end;
        else events[i].push({ midi: v[i], start: t, end });
      }
    }
  }
  for (const voice of events) {
    for (const e of voice) {
      const first = e.start === 0;
      const att = first ? 2.5 : 0.18;
      const rel = e.end > 59 ? 1.7 : 0.45;
      padNote(e.start, e.end - e.start, e.midi, 0.16, att, rel);
    }
  }
  // final chord also gets a low F root that rings out
  padNote(barT(29), 4.2, 53, 0.1, 0.4, 1.7);
}

// --- arp: chord tones in swung 16ths
{
  const PATTERN = [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 1, 3, 2, 4, 3, 1];
  const ACCENT = [1, 0.55, 0.75, 0.55, 0.9, 0.55, 0.75, 0.6, 1, 0.55, 0.75, 0.55, 0.9, 0.6, 0.75, 0.55];
  const swing = (0.54 - 0.5) * 2 * (BEAT / 4); // late offbeat 16ths
  for (let bar = 1; bar <= 28; bar++) {
    for (let step = 0; step < 16; step++) {
      if (bar <= 2 && step % 2 === 1) continue; // first two bars: 8ths only
      const beat = step / 4;
      const tones = voicingAt(bar, beat).map((m) => m + 12);
      tones.push(tones[0] + 12);
      const t = barT(bar) + beat * BEAT + (step % 2 ? swing : 0);
      const pan = [-0.3, 0.35, 0.3, -0.35][step % 4];
      fmNote(B.arp, t, tones[PATTERN[step]], 0.2 * ACCENT[step], pan, { ratio: 2, index: 1.6, idxDecay: 0.06, decay: 0.26, len: 0.9 });
    }
  }
}

// --- lead motif: C Eb F . Eb C | Ab C F~   (answer: ... | Bb C G~)
const PHRASE_A = [
  [0, 72, 0.45],
  [0.5, 75, 0.45],
  [1, 77, 1.25],
  [2.5, 75, 0.45],
  [3, 72, 1],
  [4.5, 68, 0.45],
  [5, 72, 0.45],
  [5.5, 77, 2.3],
];
const PHRASE_B = [
  [8, 72, 0.45],
  [8.5, 75, 0.45],
  [9, 77, 1.25],
  [10.5, 75, 0.45],
  [11, 72, 1],
  [12.5, 70, 0.45],
  [13, 72, 0.45],
  [13.5, 67, 2.3],
];
function playLead(startBar, notes, amp, big) {
  for (const [b, m, len] of notes) {
    const t = barT(startBar) + b * BEAT;
    leadNote(t, len * BEAT, m, amp, big ? 1.25 : 0.9);
    if (big) {
      leadNote(t + 0.004, len * BEAT, m + 12, amp * 0.38, 1.0, 0.0);
      fmNote(B.bell, t, m + 12, amp * 0.55, 0, { ratio: 3.5, index: 2.2, idxDecay: 0.25, decay: 0.7, len: 1.6 });
    }
  }
}
playLead(9, [...PHRASE_A, ...PHRASE_B], 0.2, false);
playLead(13, PHRASE_A, 0.2, false);
playLead(25, PHRASE_A, 0.24, true);

// --- chord stabs: breakdown and peak
for (let bar = 15; bar <= 26; bar++) {
  let hits = null;
  if (inRange(bar, 15, 16)) hits = [0, 1.5, 3];
  else if (bar >= 21) hits = [0.75, 1.5, 2.75, 3.5];
  if (!hits) continue;
  for (const beat of hits) {
    const v = voicingAt(bar, beat).slice(1).map((m) => m + 12);
    stab(barT(bar) + beat * BEAT, v, bar <= 16 ? 0.13 : 0.1);
  }
}

// --- bass: roots with syncopation, octave pops
{
  const PAT = [
    [0, 0.42, 0],
    [0.75, 0.2, 0],
    [1.5, 0.45, 0],
    [2.5, 0.32, 0],
    [2.75, 0.2, 12],
    [3.5, 0.42, 0],
  ];
  for (let bar = 5; bar <= 26; bar++) {
    if (!grooveBars(bar)) continue;
    const root = ROOTS[chordIdx(bar)];
    for (const [b, len, off] of PAT) {
      if (FILL_BARS.includes(bar) && b >= 3) continue;
      bassNote(barT(bar) + b * BEAT, len * BEAT, root + off, off ? 0.3 : 0.42);
    }
  }
}

// --- drums
for (let bar = 5; bar <= 26; bar++) {
  if (!grooveBars(bar)) continue;
  const peak = bar >= 21;
  for (let beat = 0; beat < 4; beat++) {
    const t = barT(bar) + beat * BEAT;
    kick(t, 0.9);
    const fillBeat = FILL_BARS.includes(bar) && beat === 3;
    if (bar >= 7 && (beat === 1 || beat === 3) && !fillBeat) clap(t, peak ? 0.42 : 0.38);
    if (!fillBeat || bar === 24) {
      hat(t + BEAT / 2, peak ? 0.2 : 0.17, peak, peak ? -0.15 : 0.2);
      if (bar >= 9) {
        hat(t + BEAT / 4, 0.06, false, 0.3);
        hat(t + (3 * BEAT) / 4, 0.07, false, -0.25);
      }
    }
    if (peak) {
      for (let s = 0; s < 4; s++) shaker(t + (s * BEAT) / 4 + (s % 2 ? 0.01 : 0), s === 2 ? 0.13 : 0.08, s % 2 ? 0.45 : -0.45);
    }
  }
}
crash(16, 0.07);
crash(32, 0.08);
crash(40, 0.07);
crash(48, 0.09);

// --- fills on the last beat of bars 14, 16, 20, 24
for (const bar of FILL_BARS) {
  const t = barT(bar) + 3 * BEAT;
  markers.fills.push(t);
  const s16 = BEAT / 4;
  if (bar === 14 || bar === 20) {
    [210, 175, 145, 118].forEach((f, i) => tom(t + i * s16, f, 0.32, 0.5 - i * 0.33));
    for (let i = 0; i < 4; i++) snare(t + BEAT / 2 + i * (s16 / 2), 0.08 + i * 0.03);
  } else if (bar === 16) {
    for (let i = 0; i < 4; i++) snare(t + i * (s16 / 2) * 2, 0.08 + i * 0.03);
    for (let i = 0; i < 4; i++) snare(t + BEAT / 2 + i * (s16 / 2), 0.16 + i * 0.03);
  } else {
    [190, 160, 132].forEach((f, i) => tom(t + i * s16, f, 0.3, 0.4 - i * 0.4));
    for (let i = 0; i < 6; i++) snare(t + BEAT * 0.25 + i * (s16 / 2), 0.08 + i * 0.025);
  }
}

// --- fx: risers and impacts
riser(barT(3), 8.0, 0.32);
riser(28.5, 32.0, 0.34);
riser(46.0, 48.0, 0.22);
riser(50.5, 52.0, 0.2);
impact(8.0, 0.6);
impact(52.0, 0.85);

// --- final chord: FM bell strum on bar 29
voicingAt(29, 0)
  .map((m) => m + 12)
  .forEach((m, i) => fmNote(B.bell, barT(29) + i * 0.035, m, 0.13, -0.4 + i * 0.27, { ratio: 3.5, index: 1.6, idxDecay: 0.5, decay: 1.6, len: 5.5 }));

// ---------------------------------------------------------------- bus processing
// sidechain duck shape from the real kick times
const duck = new Float32Array(N);
for (const t0 of kickTimes) {
  const [n0, n1] = span(t0, 0.32);
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    let v;
    if (t < 0.004) v = 0.5 - 0.5 * Math.cos((Math.PI * t) / 0.004);
    else if (t < 0.03) v = 1;
    else v = 0.5 + 0.5 * Math.cos((Math.PI * (t - 0.03)) / 0.29);
    if (v > duck[n]) duck[n] = v;
  }
}

function processBus([L, R], { hp = 0, lp = null, sc = 0, level = null }) {
  const hpL = [new SVF(hp || 20, 0.54), new SVF(hp || 20, 1.31)];
  const hpR = [new SVF(hp || 20, 0.54), new SVF(hp || 20, 1.31)];
  const lpL = new SVF(20000, 0.7);
  const lpR = new SVF(20000, 0.7);
  for (let n = 0; n < N; n++) {
    let l = L[n];
    let r = R[n];
    if (hp) {
      for (const f of hpL) {
        f.run(l);
        l = f.hp;
      }
      for (const f of hpR) {
        f.run(r);
        r = f.hp;
      }
    }
    if (lp) {
      if (n % 16 === 0) {
        lpL.set(lp[n], 0.75);
        lpR.set(lp[n], 0.75);
      }
      l = lpL.run(l);
      r = lpR.run(r);
    }
    const g = (1 - sc * duck[n]) * (level ? level[n] : 1);
    L[n] = l * g;
    R[n] = r * g;
  }
}

processBus(B.pad, {
  hp: 150,
  sc: 0.45,
  lp: automationExp([[0, 260], [8, 2600], [16, 2800], [28, 3600], [29, 1700], [32, 6000], [32.01, 3200], [40, 3600], [40.01, 5200], [52, 5200], [62, 850]]),
  level: automation([[0, 1], [8, 1], [8.5, 0.82], [28, 0.82], [29, 1.05], [32, 1.0], [32.5, 0.8], [52, 0.8], [53, 1.0], [62, 1.0]]),
});
processBus(B.arp, {
  hp: 160,
  sc: 0.25,
  lp: automationExp([[0, 650], [8, 3000], [16, 3200], [16.01, 6000], [28, 6000], [29, 3500], [32, 8000], [32.01, 4200], [40, 4200], [40.01, 8000], [52, 7000], [58, 1800], [62, 1500]]),
  level: automation([[0, 0.8], [8, 1], [8.01, 0.6], [16, 0.6], [16.01, 0.8], [28, 0.8], [28.01, 1.0], [32, 1.0], [32.01, 0.75], [40, 0.75], [40.01, 0.85], [52, 0.85], [52.01, 1.0], [62, 1.0]]),
});
processBus(B.lead, { hp: 200, sc: 0.15 });
processBus(B.bell, { hp: 220 });
processBus(B.stab, { hp: 220, sc: 0.3 });
processBus(B.bass, { sc: 0.8 });
processBus(B.clap, { hp: 300 });
processBus(B.hat, { hp: 400 });
processBus(B.fill, { hp: 70 });
processBus(B.fx, { hp: 25 });

// ---------------------------------------------------------------- send effects
function freeverb(inp, fb = 0.86, damp = 0.32) {
  const sc = SR / 44100;
  const combT = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const apT = [556, 441, 341, 225];
  const pre = Math.round(0.022 * SR);
  const chan = (spread) => {
    const out = new Float32Array(N);
    const combs = combT.map((t) => ({ buf: new Float32Array(Math.round((t + spread) * sc)), i: 0, f: 0 }));
    const aps = apT.map((t) => ({ buf: new Float32Array(Math.round((t + spread) * sc)), i: 0 }));
    for (let n = 0; n < N; n++) {
      const x = (n >= pre ? inp[n - pre] : 0) * 0.02;
      let y = 0;
      for (const c of combs) {
        const o = c.buf[c.i];
        c.f = o * (1 - damp) + c.f * damp;
        c.buf[c.i] = x + c.f * fb;
        if (++c.i >= c.buf.length) c.i = 0;
        y += o;
      }
      for (const a of aps) {
        const b = a.buf[a.i];
        a.buf[a.i] = y + b * 0.5;
        y = b - y;
        if (++a.i >= a.buf.length) a.i = 0;
      }
      out[n] = y;
    }
    return out;
  };
  return [chan(0), chan(23)];
}

function pingPong(inp, delaySec, fb) {
  const D = Math.round(delaySec * SR);
  const wL = new Float32Array(N);
  const wR = new Float32Array(N);
  const oL = new Float32Array(N);
  const oR = new Float32Array(N);
  const lpA = new SVF(3800, 0.6);
  const lpB = new SVF(3800, 0.6);
  const hp = new SVF(280, 0.7);
  for (let n = 0; n < N; n++) {
    const eL = n >= D ? wL[n - D] : 0;
    const eR = n >= D ? wR[n - D] : 0;
    hp.run(inp[n]);
    wL[n] = hp.hp + fb * lpA.run(eR);
    wR[n] = fb * lpB.run(eL);
    oL[n] = eL;
    oR[n] = eR;
  }
  return [oL, oR];
}

const REV_SEND = { pad: 0.35, arp: 0.32, lead: 0.22, bell: 0.45, stab: 0.3, clap: 0.22, hat: 0.04, fill: 0.18, fx: 0.3 };
const DLY_SEND = { arp: 0.22, lead: 0.32, bell: 0.3, stab: 0.3 };
const revIn = new Float32Array(N);
const dlyIn = new Float32Array(N);
for (let n = 0; n < N; n++) {
  let r = 0;
  let d = 0;
  for (const k in REV_SEND) r += (B[k][0][n] + B[k][1][n]) * REV_SEND[k];
  for (const k in DLY_SEND) d += (B[k][0][n] + B[k][1][n]) * DLY_SEND[k];
  dlyIn[n] = d * 0.5;
  revIn[n] = r * 0.5;
}
const dly = pingPong(dlyIn, BEAT * 0.75, 0.42); // dotted eighth
for (let n = 0; n < N; n++) revIn[n] += (dly[0][n] + dly[1][n]) * 0.15;
{
  // keep the reverb out of the mud and the fizz
  const hp = new SVF(220, 0.7);
  const lp = new SVF(7500, 0.7);
  for (let n = 0; n < N; n++) {
    hp.run(revIn[n]);
    revIn[n] = lp.run(hp.hp);
  }
}
const rev = freeverb(revIn);

// ---------------------------------------------------------------- mix
const LEVEL = { pad: 1.0, arp: 1.0, lead: 1.35, bell: 1.1, stab: 1.2, bass: 1.0, kick: 0.78, clap: 1.6, hat: 1.3, fill: 1.0, fx: 0.85 };
const mixL = new Float32Array(N);
const mixR = new Float32Array(N);
for (let n = 0; n < N; n++) {
  let l = 0;
  let r = 0;
  for (const k in LEVEL) {
    l += B[k][0][n] * LEVEL[k];
    r += B[k][1][n] * LEVEL[k];
  }
  l += dly[0][n] * 0.3 + rev[0][n] * 0.55;
  r += dly[1][n] * 0.3 + rev[1][n] * 0.55;
  mixL[n] = l;
  mixR[n] = r;
}

if (process.env.STEMS) {
  // diagnostic: RMS per bus per section
  const secs = [0, 8, 16, 28, 32, 40, 48, 52, 60, 62];
  for (const k of Object.keys(B)) {
    const row = [];
    for (let s = 0; s < secs.length - 1; s++) {
      const [a, b] = span(secs[s], secs[s + 1] - secs[s]);
      let acc = 0;
      for (let n = a; n < b; n++) acc += B[k][0][n] ** 2 + B[k][1][n] ** 2;
      row.push((10 * Math.log10(acc / (2 * (b - a)) + 1e-12)).toFixed(1).padStart(6));
    }
    console.log(k.padEnd(5), row.join(' '));
  }
}

// ---------------------------------------------------------------- master bus
// low cut ~30 Hz (4th-order), mono below ~120 Hz (side channel high-passed)
{
  const hL = [new SVF(30, 0.54), new SVF(30, 1.31)];
  const hR = [new SVF(30, 0.54), new SVF(30, 1.31)];
  const sHp = [new SVF(120, 0.54), new SVF(120, 1.31)];
  for (let n = 0; n < N; n++) {
    let l = mixL[n];
    let r = mixR[n];
    for (const f of hL) {
      f.run(l);
      l = f.hp;
    }
    for (const f of hR) {
      f.run(r);
      r = f.hp;
    }
    const m = (l + r) * 0.5;
    let s = (l - r) * 0.5;
    for (const f of sHp) {
      f.run(s);
      s = f.hp;
    }
    mixL[n] = m + s;
    mixR[n] = m - s;
  }
}

const fadeAt = (t) => (t < 60 ? 1 : t >= 61.9 ? 0 : Math.cos(((t - 60) / 1.9) * (Math.PI / 2)) ** 2);

function master(gain) {
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  // gentle bus compressor: stereo-linked, ratio 1.8:1, slow attack lets kicks through
  const thr = -11;
  const ratio = 1.6;
  const atk = Math.exp(-1 / (0.02 * SR));
  const rel = Math.exp(-1 / (0.25 * SR));
  let env = 0;
  for (let n = 0; n < N; n++) {
    const l = mixL[n] * gain;
    const r = mixR[n] * gain;
    const x = Math.max(l * l, r * r);
    env = x > env ? atk * env + (1 - atk) * x : rel * env + (1 - rel) * x;
    const db = 10 * Math.log10(env + 1e-12);
    const over = db - thr;
    const grDb = over > 0 ? over * (1 / ratio - 1) : 0;
    const g = 10 ** (grDb / 20);
    // soft saturation (odd-symmetric, so no DC)
    L[n] = Math.tanh(l * g * 0.8) / 0.8;
    R[n] = Math.tanh(r * g * 0.8) / 0.8;
  }
  // look-ahead limiter: window-min of required gain, box-smoothed (never overshoots)
  const ceil = 10 ** (CEILING_DB / 20);
  const H = Math.round(0.0025 * SR);
  const req = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    const p = Math.max(Math.abs(L[n]), Math.abs(R[n]));
    req[n] = p > ceil ? ceil / p : 1;
  }
  const wmin = slidingMin(req, H);
  // box average of the window-min over the same span (out of range counts as 1)
  const pre = new Float64Array(N + 1);
  for (let n = 0; n < N; n++) pre[n + 1] = pre[n] + wmin[n];
  const sm = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    const a = n - H;
    const b = n + H;
    const lo = Math.max(0, a);
    const hi = Math.min(N - 1, b);
    sm[n] = (pre[hi + 1] - pre[lo] + (lo - a) + (b - hi)) / (2 * H + 1);
  }
  const relC = 1 - Math.exp(-1 / (0.08 * SR));
  let g = 1;
  for (let n = 0; n < N; n++) {
    g = Math.min(sm[n], g + (1 - g) * relC);
    const f = fadeAt(n / SR);
    L[n] *= g * f;
    R[n] *= g * f;
  }
  return [L, R];
}

function slidingMin(a, H) {
  // min over [n-H, n+H] (monotonic deque)
  const out = new Float32Array(N);
  const dq = new Int32Array(N + 2 * H + 2);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < N + H; i++) {
    if (i < N) {
      while (tail > head && a[dq[tail - 1]] >= a[i]) tail--;
      dq[tail++] = i;
    }
    const c = i - H;
    if (c >= 0) {
      while (dq[head] < c - H) head++;
      out[c] = a[dq[head]];
    }
  }
  return out;
}

// ITU-R BS.1770 integrated loudness (K-weighted, gated)
function lufs(L, R) {
  const kw = (x) => {
    const y = new Float64Array(N);
    const st = [
      [[1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585]],
      [[1, -2, 1], [-1.99004745483398, 0.99007225036621]],
    ];
    let src = x;
    for (const [[b0, b1, b2], [a1, a2]] of st) {
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let n = 0; n < N; n++) {
        const v = src[n];
        const o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = v; y2 = y1; y1 = o;
        y[n] = o;
      }
      src = y.slice();
    }
    return src;
  };
  const kl = kw(L);
  const kr = kw(R);
  const blk = Math.round(0.4 * SR);
  const hop = Math.round(0.1 * SR);
  const zs = [];
  for (let s = 0; s + blk <= N; s += hop) {
    let acc = 0;
    for (let n = s; n < s + blk; n++) acc += kl[n] * kl[n] + kr[n] * kr[n];
    zs.push(acc / blk);
  }
  const L_ = (z) => -0.691 + 10 * Math.log10(z);
  const abs = zs.filter((z) => L_(z) > -70);
  const relT = L_(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const gated = abs.filter((z) => L_(z) > relT);
  return L_(gated.reduce((a, b) => a + b, 0) / gated.length);
}

let gain = 1;
let out;
for (let it = 0; it < 12; it++) {
  out = master(gain);
  const l = lufs(out[0], out[1]);
  console.log(`master pass ${it + 1}: gain ${gain.toFixed(3)} -> ${l.toFixed(2)} LUFS`);
  if (Math.abs(l - TARGET_LUFS) < 0.05) break;
  gain *= 10 ** ((1.5 * (TARGET_LUFS - l)) / 20);
}

// ---------------------------------------------------------------- write files
function writeWav(path, [L, R]) {
  const bytes = N * 4;
  const buf = Buffer.alloc(44 + bytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + bytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(bytes, 40);
  for (let n = 0; n < N; n++) {
    const d = fadeAt(n / SR); // TPDF dither, faded with the music so the end is digital zero
    const qL = Math.round(L[n] * 32767 + (rand() - rand()) * d);
    const qR = Math.round(R[n] * 32767 + (rand() - rand()) * d);
    buf.writeInt16LE(clamp(qL, -32768, 32767), 44 + n * 4);
    buf.writeInt16LE(clamp(qR, -32768, 32767), 46 + n * 4);
  }
  writeFileSync(path, buf);
}

mkdirSync(OUT_DIR, { recursive: true });
writeWav(join(OUT_DIR, 'theme.wav'), out);

const SECTIONS = [
  ['intro', 1],
  ['drop', 5],
  ['groove', 9],
  ['breakdown', 15],
  ['groove2', 17],
  ['peak', 21],
  ['nowPlaying', 25],
  ['outro', 27],
  ['tail', 31],
];
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const uniq = (a) => [...new Set(a.map(r6))].sort((x, y) => x - y);
const meta = {
  bpm: BPM,
  beatSec: BEAT,
  barSec: BAR,
  duration: DUR,
  sections: SECTIONS.map(([name, startBar]) => ({ name, startBar, startSec: barT(startBar) })),
  kicks: uniq(markers.kicks),
  claps: uniq(markers.claps),
  impacts: uniq(markers.impacts),
  fills: uniq(markers.fills),
};
writeFileSync(join(OUT_DIR, 'theme.json'), JSON.stringify(meta, null, 2) + '\n');
console.log(`wrote ${join(OUT_DIR, 'theme.wav')} and theme.json (${meta.kicks.length} kicks, ${meta.claps.length} claps)`);
