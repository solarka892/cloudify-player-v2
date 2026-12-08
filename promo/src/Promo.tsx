import type React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Easing,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import theme from "../public/music/theme.json";

// Cloudify in 62 seconds. The music is 120 BPM: a bar is 2 s = 60 frames, and
// every scene starts on a bar line (see public/music/theme.json).
export const FPS = 30;
export const DURATION = 62 * FPS;
const BAR = 60;

export interface PromoProps {
  lang: "ru" | "en";
  /** The soundtrack, a path inside public/. */
  music: string;
  /** Pulse the light on the theme's kicks (off for another track). */
  pulse?: boolean;
}

const T = {
  ru: {
    tagline: ["Твой SoundCloud —", "как дома."],
    room: ["Тёмная комната.", "Один свет — от обложки."],
    likes: ["Все лайки.", "А не последние двадцать."],
    shuffle: "Перемешать все",
    count: "1 312 из 1 312",
    mix: ["Подборка", "из твоего дневника."],
    mixSub: "Что дослушал, что пропустил — и почему.",
    all: ["Весь SoundCloud."],
    allSub: "Артисты, станции, жанры, лента.",
    cuts: ["Эквалайзер", "Тексты в такт", "Без интернета", "Свои файлы", "Last.fm и Discord", "⌘K — для всего", "Семь языков", "Светлая тема"],
    dance: ["Свет пляшет", "под музыку."],
    free: "Бесплатно · macOS · Windows · Linux",
    disc: "Неофициальный клиент. Не связан с SoundCloud.",
  },
  en: {
    tagline: ["Your SoundCloud,", "at home."],
    room: ["A dark room.", "One light — from the cover."],
    likes: ["Every like.", "Not the last twenty."],
    shuffle: "Shuffle all",
    count: "1,312 of 1,312",
    mix: ["A mix drawn", "from your diary."],
    mixSub: "What you finished, what you skipped — and why.",
    all: ["All of SoundCloud."],
    allSub: "Artists, stations, genres, your feed.",
    cuts: ["Equalizer", "Lyrics in time", "Offline", "Your own files", "Last.fm & Discord", "⌘K for everything", "Seven languages", "Light theme"],
    dance: ["The light dances", "to the music."],
    free: "Free · macOS · Windows · Linux",
    disc: "Unofficial client. Not affiliated with SoundCloud.",
  },
};

const URL_TEXT = "cloudify-player-v2.vercel.app";

// ---------- the light ----------

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as RGB;
const PALETTES: Record<string, [string, string, string]> = {
  brand: ["#f2876f", "#e85aa0", "#7d6cf2"],
  apricot: ["#ff7a59", "#e9479a", "#8a5cf6"],
  green: ["#4fd18b", "#c7e86a", "#3f8cf0"],
  cool: ["#3fc6e0", "#7d6cf2", "#e85aa0"],
  warm: ["#ffb347", "#ff6b6b", "#c86bfa"],
  dim: ["#3a3550", "#4a2f45", "#283a55"],
};
// Which palette leads at which frame; colours glide between keys.
const LIGHT_KEYS: [number, string][] = [
  [0, "dim"],
  [5 * 30, "brand"],
  [8 * 30, "apricot"],
  [16 * 30, "warm"],
  [28 * 30, "cool"],
  [34 * 30, "green"],
  [40 * 30, "apricot"],
  [48 * 30, "green"],
  [52 * 30, "brand"],
];

function lightAt(frame: number): RGB[] {
  let i = 0;
  while (i < LIGHT_KEYS.length - 1 && (LIGHT_KEYS[i + 1] as [number, string])[0] <= frame) i++;
  const [f0, p0] = LIGHT_KEYS[i] as [number, string];
  const next = LIGHT_KEYS[i + 1];
  const from = (PALETTES[p0] as string[]).map(hex);
  if (!next) return from;
  const to = (PALETTES[next[1]] as string[]).map(hex);
  const t = interpolate(frame, [f0, f0 + 45], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) });
  // Hold the old colours until the last 45 frames before the next key.
  const t2 = interpolate(frame, [next[0] - 45, next[0]], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) });
  void t;
  return from.map((c, k) => c.map((v, j) => Math.round(v + ((to[k] as RGB)[j] as number - v) * t2)) as RGB);
}

const kicks: number[] = (theme as { kicks?: number[] }).kicks ?? [];
function pulseAt(sec: number): number {
  // The latest kick at or before now; the light swells and settles.
  let lo = 0;
  let hi = kicks.length - 1;
  let last = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((kicks[mid] as number) <= sec) {
      last = kicks[mid] as number;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (last < 0) return 0;
  return Math.exp(-(sec - last) * 7);
}

const Light: React.FC<{ pulse: boolean; strength?: number }> = ({ pulse, strength = 1 }) => {
  const frame = useCurrentFrame();
  const [a, b, c] = lightAt(frame) as [RGB, RGB, RGB];
  const p = pulse ? pulseAt(frame / FPS) : 0;
  const grow = interpolate(frame, [0, 150], [0.15, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const t = frame / FPS;
  const blob = (col: RGB, x: number, y: number, w: number, h: number, ph: number): React.CSSProperties => ({
    position: "absolute",
    left: `${x + Math.sin(t * 0.35 + ph) * 6}%`,
    top: `${y + Math.cos(t * 0.3 + ph) * 5}%`,
    width: `${w * (1 + p * 0.12)}%`,
    height: `${h * (1 + p * 0.12)}%`,
    borderRadius: "50%",
    background: `rgb(${col.join(",")})`,
    transform: `translate(-50%, -50%) scale(${grow})`,
  });
  return (
    <AbsoluteFill style={{ filter: "blur(120px) saturate(1.25)", opacity: (0.55 + p * 0.25) * strength }}>
      <div style={blob(a, 30, 45, 55, 50, 0)} />
      <div style={blob(b, 55, 58, 50, 45, 2)} />
      <div style={blob(c, 78, 38, 45, 50, 4)} />
    </AbsoluteFill>
  );
};

// ---------- pieces ----------

const font = (size: number, weight = 800): React.CSSProperties => ({
  fontFamily: "Unbounded",
  fontWeight: weight,
  fontSize: size,
  letterSpacing: "-0.025em",
  lineHeight: 1.04,
  color: "#f4f2ef",
});

/** Lines that rise into place one after another. */
const Lines: React.FC<{ lines: string[]; size: number; delay?: number; style?: React.CSSProperties; out?: number }> = ({
  lines,
  size,
  delay = 0,
  style,
  out,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const leave = out ? interpolate(frame, [out, out + 12], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  return (
    <div style={{ ...style, opacity: leave }}>
      {lines.map((line, i) => {
        const s = spring({ frame: frame - delay - i * 7, fps, config: { damping: 200, mass: 0.6 } });
        return (
          <div key={line} style={{ overflow: "hidden", paddingBottom: size * 0.12 }}>
            <div style={{ ...font(size), transform: `translateY(${(1 - s) * 110}%)`, opacity: s }}>{line}</div>
          </div>
        );
      })}
    </div>
  );
};

/** A screenshot in the macOS window frame. */
const Win: React.FC<{ src: string; width: number; style?: React.CSSProperties }> = ({ src, width, style }) => {
  const k = width / 1440;
  const dot = (bg: string, i: number): React.CSSProperties => ({
    position: "absolute",
    left: (22 + i * 20) * k,
    top: 27 * k,
    width: 12 * k,
    height: 12 * k,
    borderRadius: "50%",
    background: bg,
  });
  return (
    <div
      style={{
        position: "absolute",
        width,
        borderRadius: 16 * k,
        overflow: "hidden",
        boxShadow: "0 0 0 1px rgba(255,255,255,.14), 0 50px 140px rgba(0,0,0,.75), 0 12px 40px rgba(0,0,0,.5)",
        background: "#0c0c0e",
        ...style,
      }}
    >
      <Img src={staticFile(src)} style={{ display: "block", width: "100%" }} />
      <div style={dot("#ff5f57", 0)} />
      <div style={dot("#febc2e", 1)} />
      <div style={dot("#28c840", 2)} />
    </div>
  );
};

const useEnter = (delay = 0, damping = 18) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, mass: 0.9 } });
};

const fadeOut = (frame: number, end: number, len = 10) =>
  interpolate(frame, [end - len, end], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

// ---------- scenes ----------

const Intro: React.FC<{ t: (typeof T)["ru"] }> = ({ t }) => {
  const frame = useCurrentFrame();
  const icon = useEnter(20, 14);
  const word = useEnter(38, 200);
  const up = interpolate(frame, [105, 135], [0, -150], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: fadeOut(frame, 240, 14) }}>
      <div style={{ transform: `translateY(${up}px)`, display: "flex", alignItems: "center", gap: 34 }}>
        <Img src={staticFile("icon.png")} style={{ width: 190, margin: -24, transform: `scale(${icon})`, opacity: icon }} />
        <div style={{ ...font(120, 700), opacity: word, transform: `translateX(${(1 - word) * -30}px)` }}>Cloudify</div>
      </div>
      <Lines lines={t.tagline} size={64} delay={125} style={{ position: "absolute", top: 560, textAlign: "center" }} />
    </AbsoluteFill>
  );
};

const Room: React.FC<{ t: (typeof T)["ru"]; lang: string }> = ({ t, lang }) => {
  const frame = useCurrentFrame();
  const rise = useEnter(0, 22);
  const tilt = interpolate(rise, [0, 1], [28, 0]);
  const drift = interpolate(frame, [0, 240], [1.0, 1.06]);
  return (
    <AbsoluteFill style={{ perspective: 2200, opacity: fadeOut(frame, 240, 12) }}>
      <Win
        src={`shots/${lang}-home.jpg`}
        width={1500}
        style={{
          left: 210,
          top: 150,
          transform: `translateY(${(1 - rise) * 700}px) rotateX(${tilt}deg) scale(${drift})`,
          transformOrigin: "50% 0%",
        }}
      />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,6,7,0) 55%, rgba(6,6,7,.92) 82%)" }} />
      <Lines lines={t.room} size={66} delay={40} style={{ position: "absolute", left: 120, bottom: 90 }} />
    </AbsoluteFill>
  );
};

// A seeded shuffle, so every render deals the same cards.
function deal(n: number, seed: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  let s = seed;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [order[i], order[j]] = [order[j] as number, order[i] as number];
  }
  return order;
}

const Library: React.FC<{ t: (typeof T)["ru"]; lang: string }> = ({ t, lang }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // 0–150: the library window; then the wall, shuffled on each bar from 180 (22 s).
  const win = useEnter(0, 22);
  const winOut = interpolate(frame, [140, 165], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const COLS = 7;
  const N = 21;
  const size = 210;
  const gap = 22;
  const gridW = COLS * size + (COLS - 1) * gap;
  const left0 = (1920 - gridW) / 2;
  const top0 = 330;
  const deals = [deal(N, 1).map((_, i) => i), deal(N, 7), deal(N, 13), deal(N, 29)];
  const step = Math.min(3, Math.max(0, Math.floor((frame - 180) / BAR) + 1));
  const since = frame - (180 + (step - 1) * BAR);
  const move = step === 0 ? 1 : spring({ frame: since, fps, config: { damping: 16, mass: 0.8 } });
  const wallIn = spring({ frame: frame - 150, fps, config: { damping: 200 } });
  const count = Math.round(interpolate(frame, [185, 300], [0, 1312], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }));
  const countText = t.count.replace(/1[ ,]312 /, `${count.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")} `);
  return (
    <AbsoluteFill style={{ opacity: fadeOut(frame, 360, 12) }}>
      <AbsoluteFill style={{ opacity: winOut, perspective: 2200 }}>
        <Win
          src={`shots/${lang}-library.jpg`}
          width={1300}
          style={{ left: 540, top: 140, transform: `translateX(${(1 - win) * 500}px) rotateY(${(1 - win) * -14}deg)` }}
        />
        <Lines lines={t.likes} size={60} delay={20} style={{ position: "absolute", left: 100, top: 420, width: 520 }} />
      </AbsoluteFill>
      {frame >= 145 && (
        <AbsoluteFill style={{ opacity: wallIn }}>
          {Array.from({ length: N }, (_, card) => {
            const from = (deals[Math.max(0, step - 1)] as number[]).indexOf(card);
            const to = (deals[step] as number[]).indexOf(card);
            const pos = (slot: number) => [left0 + (slot % COLS) * (size + gap), top0 + Math.floor(slot / COLS) * (size + gap)];
            const [x0, y0] = pos(from) as [number, number];
            const [x1, y1] = pos(to) as [number, number];
            const lift = Math.sin(Math.min(1, move) * Math.PI) * 30;
            const enter = spring({ frame: frame - 150 - card * 1.2, fps, config: { damping: 18 } });
            return (
              <Img
                key={card}
                src={staticFile(`covers/${lang}/c${card}.jpg`)}
                style={{
                  position: "absolute",
                  width: size,
                  height: size,
                  borderRadius: 14,
                  objectFit: "cover",
                  left: x0 + (x1 - x0) * move,
                  top: y0 + (y1 - y0) * move - lift,
                  transform: `scale(${0.6 + enter * 0.4})`,
                  opacity: enter,
                  boxShadow: "0 18px 50px rgba(0,0,0,.55)",
                }}
              />
            );
          })}
          <div style={{ position: "absolute", top: 130, width: "100%", display: "flex", justifyContent: "center", alignItems: "center", gap: 30 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, background: "#f4f2ef", color: "#0b0b0c", borderRadius: 99, padding: "22px 40px", fontFamily: "Manrope", fontWeight: 700, fontSize: 40, transform: `scale(${1 + pulseAt(frame / FPS + 22) * 0})` }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m18 14 4 4-4 4" /><path d="m18 2 4 4-4 4" /><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22" /><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2" /><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45" /></svg>
              {t.shuffle}
            </div>
            <div style={{ fontFamily: "Manrope", fontWeight: 700, fontSize: 40, color: "#c4bfb8", fontVariantNumeric: "tabular-nums", minWidth: 380 }}>{countText}</div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

const Mix: React.FC<{ t: (typeof T)["ru"]; lang: string }> = ({ t, lang }) => {
  const frame = useCurrentFrame();
  // 0–180 the diary; 180–360 an artist.
  const a = useEnter(0, 22);
  const b = useEnter(180, 22);
  const aOut = interpolate(frame, [168, 190], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sub: React.CSSProperties = { fontFamily: "Manrope", fontWeight: 600, fontSize: 34, color: "#c4bfb8", marginTop: 26 };
  const subIn = (d: number) => interpolate(frame, [d, d + 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: fadeOut(frame, 360, 12), perspective: 2200 }}>
      <AbsoluteFill style={{ opacity: aOut }}>
        <Win src={`shots/${lang}-diary.jpg`} width={1250} style={{ left: 80, top: 150, transform: `translateX(${(1 - a) * -500}px) rotateY(${(1 - a) * 14}deg) scale(${interpolate(frame, [0, 180], [1, 1.04])})` }} />
        <div style={{ position: "absolute", left: 1390, top: 380, width: 470 }}>
          <Lines lines={t.mix} size={54} delay={18} />
          <div style={{ ...sub, opacity: subIn(40) }}>{t.mixSub}</div>
        </div>
      </AbsoluteFill>
      {frame >= 175 && (
        <AbsoluteFill>
          <Win src={`shots/${lang}-artist.jpg`} width={1250} style={{ left: 590, top: 150, transform: `translateX(${(1 - b) * 500}px) rotateY(${(1 - b) * -14}deg) scale(${interpolate(frame, [180, 360], [1, 1.04])})` }} />
          <div style={{ position: "absolute", left: 100, top: 400, width: 470 }}>
            <Lines lines={t.all} size={54} delay={198} />
            <div style={{ ...sub, opacity: subIn(220) }}>{t.allSub}</div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// One feature per second: a close crop of the app and its name, on the beat.
const CUTS: { shot: string; x: number; y: number; zoom: number }[] = [
  { shot: "sound", x: 0.18, y: 0.72, zoom: 2.1 },
  { shot: "playing", x: 0.72, y: 0.45, zoom: 1.9 },
  { shot: "library", x: 0.62, y: 0.2, zoom: 2.3 },
  { shot: "home", x: 0.2, y: 0.78, zoom: 2.0 },
  { shot: "playing", x: 0.3, y: 0.45, zoom: 1.6 },
  { shot: "command", x: 0.6, y: 0.3, zoom: 1.9 },
  { shot: "home", x: 0.3, y: 0.25, zoom: 1.5 },
  { shot: "light", x: 0.4, y: 0.35, zoom: 1.6 },
];

const Cuts: React.FC<{ t: (typeof T)["ru"]; lang: string }> = ({ t, lang }) => {
  const frame = useCurrentFrame();
  const i = Math.min(CUTS.length - 1, Math.floor(frame / 30));
  const local = frame - i * 30;
  const cut = CUTS[i] as (typeof CUTS)[number];
  // «Seven languages» flips between the two screens.
  const shotLang = i === 6 && Math.floor(local / 8) % 2 === 1 ? (lang === "ru" ? "en" : "ru") : lang;
  const zoom = cut.zoom * interpolate(local, [0, 30], [1.06, 1]);
  const flash = interpolate(local, [0, 6], [0.5, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#060607" }}>
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <Img
          src={staticFile(`shots/${shotLang}-${cut.shot}.jpg`)}
          style={{
            position: "absolute",
            width: 1920,
            height: 1200,
            left: 0,
            top: -60,
            transform: `scale(${zoom})`,
            transformOrigin: `${cut.x * 100}% ${cut.y * 100}%`,
            filter: "brightness(.55) saturate(1.1)",
          }}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(6,6,7,.2), rgba(6,6,7,.85) 75%)" }} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ ...font(118), textAlign: "center", transform: `scale(${interpolate(local, [0, 8], [0.92, 1], { extrapolateRight: "clamp" })})`, textShadow: "0 10px 60px rgba(0,0,0,.6)" }}>{t.cuts[i]}</div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "#fff", opacity: flash * 0.25 }} />
    </AbsoluteFill>
  );
};

const Dance: React.FC<{ t: (typeof T)["ru"]; lang: string; pulse: boolean }> = ({ t, lang, pulse }) => {
  const frame = useCurrentFrame();
  const p = pulse ? pulseAt((frame + 48 * FPS) / FPS) : 0;
  const zoom = interpolate(frame, [0, 120], [1.12, 1.0], { easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill style={{ opacity: fadeOut(frame, 120, 10) }}>
      <Win src={`shots/${lang}-playing.jpg`} width={1640} style={{ left: 140, top: 60, transform: `scale(${zoom * (1 + p * 0.012)})` }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,6,7,0) 60%, rgba(6,6,7,.9) 88%)" }} />
      <Lines lines={t.dance} size={60} delay={10} style={{ position: "absolute", left: 120, bottom: 80 }} />
    </AbsoluteFill>
  );
};

const End: React.FC<{ t: (typeof T)["ru"] }> = ({ t }) => {
  const frame = useCurrentFrame();
  const icon = useEnter(4, 13);
  const word = useEnter(14, 200);
  const rest = (d: number) => interpolate(frame, [d, d + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const out = fadeOut(frame, 300, 30);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: out }}>
      <div style={{ display: "flex", alignItems: "center", gap: 34, marginTop: -120 }}>
        <Img src={staticFile("icon.png")} style={{ width: 200, margin: -26, transform: `scale(${icon})`, opacity: icon }} />
        <div style={{ ...font(124, 700), opacity: word }}>
          Cloudify <span style={{ color: "#c4bfb8", fontWeight: 500 }}>1.0</span>
        </div>
      </div>
      <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 40, color: "#c4bfb8", marginTop: 50, opacity: rest(30) }}>{t.free}</div>
      <div style={{ marginTop: 46, opacity: rest(46), background: "#f4f2ef", color: "#0b0b0c", borderRadius: 99, padding: "20px 44px", fontFamily: "Manrope", fontWeight: 800, fontSize: 40 }}>{URL_TEXT}</div>
      <div style={{ position: "absolute", bottom: 60, fontFamily: "Manrope", fontWeight: 600, fontSize: 24, color: "#8a857f", opacity: rest(60) }}>{t.disc}</div>
    </AbsoluteFill>
  );
};

const Fonts = () => (
  <style>{`
    @font-face { font-family: Unbounded; src: url(${staticFile("fonts/unbounded-latin-wght-normal.woff2")}); font-weight: 200 900; unicode-range: U+0000-00FF, U+2000-206F, U+2318; }
    @font-face { font-family: Unbounded; src: url(${staticFile("fonts/unbounded-cyrillic-wght-normal.woff2")}); font-weight: 200 900; unicode-range: U+0400-045F; }
    @font-face { font-family: Manrope; src: url(${staticFile("fonts/manrope-latin-wght-normal.woff2")}); font-weight: 200 800; unicode-range: U+0000-00FF, U+2000-206F, U+2318; }
    @font-face { font-family: Manrope; src: url(${staticFile("fonts/manrope-cyrillic-wght-normal.woff2")}); font-weight: 200 800; unicode-range: U+0400-045F; }
  `}</style>
);

export const Promo: React.FC<PromoProps> = ({ lang, music, pulse = true }) => {
  const t = T[lang];
  const frame = useCurrentFrame();
  const sec = (s: number) => s * FPS;
  // The light dims behind the busy feature cuts.
  const lightStrength = interpolate(frame, [sec(40) - 6, sec(40), sec(48), sec(48) + 6], [1, 0, 0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#060607", overflow: "hidden" }}>
      <Fonts />
      <Light pulse={pulse} strength={lightStrength} />
      <Sequence from={0} durationInFrames={sec(8)}><Intro t={t} /></Sequence>
      <Sequence from={sec(8)} durationInFrames={sec(8)}><Room t={t} lang={lang} /></Sequence>
      <Sequence from={sec(16)} durationInFrames={sec(12)}><Library t={t} lang={lang} /></Sequence>
      <Sequence from={sec(28)} durationInFrames={sec(12)}><Mix t={t} lang={lang} /></Sequence>
      <Sequence from={sec(40)} durationInFrames={sec(8)}><Cuts t={t} lang={lang} /></Sequence>
      <Sequence from={sec(48)} durationInFrames={sec(4)}><Dance t={t} lang={lang} pulse={pulse} /></Sequence>
      <Sequence from={sec(52)} durationInFrames={sec(10)}><End t={t} /></Sequence>
      {/* A soft grain, as on the app's own ground. */}
      <AbsoluteFill style={{ pointerEvents: "none", opacity: 0.05, backgroundImage: "radial-gradient(rgba(255,255,255,.6) 1px, transparent 1px)", backgroundSize: "3px 3px" }} />
      <Audio src={staticFile(music)} />
    </AbsoluteFill>
  );
};
