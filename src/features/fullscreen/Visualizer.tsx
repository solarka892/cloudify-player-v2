import { useEffect, useRef } from "react";
import { existingGraph, useRouting } from "@/features/sound/graph";
import { useT } from "@/i18n";
import { stillMotion } from "@/ui/motion";

// The big visualizer: the sound as it plays, in bars from the bass on the
// left to the highs on the right, filled with the cover's colours. Drawn at
// about thirty frames a second while it plays, never while hidden or under
// reduced motion.

const BARS = 56;
const LOW = 35;
const HIGH = 16_000;

export function Visualizer({ playing }: { playing: boolean }) {
  const t = useT();
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(playing);
  live.current = playing;
  const direct = useRouting((s) => s.mode === "direct");
  const canRetry = useRouting((s) => s.reason === "silence");

  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    const still = stillMotion();
    const heights = new Float32Array(BARS);
    let bins: Uint8Array<ArrayBuffer> | null = null;
    let frame = 0;
    let last = 0;

    const draw = () => {
      const graph = existingGraph();
      const width = node.clientWidth;
      const height = node.clientHeight;
      const ratio = window.devicePixelRatio || 1;
      if (node.width !== Math.round(width * ratio) || node.height !== Math.round(height * ratio)) {
        node.width = Math.round(width * ratio);
        node.height = Math.round(height * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (graph && live.current) {
        const { analyser, context } = graph;
        if (!bins || bins.length !== analyser.frequencyBinCount) {
          bins = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(bins);
        const hz = context.sampleRate / analyser.fftSize;
        for (let bar = 0; bar < BARS; bar++) {
          const from = LOW * (HIGH / LOW) ** (bar / BARS);
          const to = LOW * (HIGH / LOW) ** ((bar + 1) / BARS);
          const first = Math.max(1, Math.floor(from / hz));
          const lastBin = Math.max(first, Math.min(bins.length - 1, Math.ceil(to / hz)));
          let peak = 0;
          for (let i = first; i <= lastBin; i++) peak = Math.max(peak, bins[i] ?? 0);
          const target = (peak / 255) ** 1.4;
          const ease = target > (heights[bar] ?? 0) ? 0.55 : 0.12;
          heights[bar] = (heights[bar] ?? 0) + (target - (heights[bar] ?? 0)) * ease;
        }
      } else {
        for (let bar = 0; bar < BARS; bar++) heights[bar] = (heights[bar] ?? 0) * 0.85;
      }
      const style = getComputedStyle(node);
      const gradient = ctx.createLinearGradient(0, height, 0, 0);
      gradient.addColorStop(0, style.getPropertyValue("--glow-2").trim() || "#ff4fa3");
      gradient.addColorStop(1, style.getPropertyValue("--glow-1").trim() || "#ff9d6b");
      ctx.fillStyle = gradient;
      const gap = 6;
      const barWidth = Math.max(2, (width - gap * (BARS - 1)) / BARS);
      for (let bar = 0; bar < BARS; bar++) {
        const barHeight = Math.max(4, (heights[bar] ?? 0) * height * 0.92);
        const x = bar * (barWidth + gap);
        ctx.beginPath();
        ctx.roundRect(x, height - barHeight, barWidth, barHeight, Math.min(barWidth / 2, 6));
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 33) return;
      last = now;
      draw();
    };
    const run = () => {
      if (!still && !frame && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const halt = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    draw();
    run();
    const onVisibility = () => (document.hidden ? halt() : run());
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      halt();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <div className="flex h-full flex-col justify-end">
      <div aria-hidden="true">
        <canvas ref={canvas} className="block h-[min(46vh,420px)] w-full" />
      </div>
      {direct && (
        <p className="mt-3 font-bold text-[13px] text-tint/60">
          {t.fullscreen.directNote}
          {canRetry && (
            <button
              type="button"
              onClick={() => useRouting.getState().retry()}
              className="ml-2 text-fg underline underline-offset-4 hover:text-glow-1"
            >
              {t.sound.retry}
            </button>
          )}
        </p>
      )}
    </div>
  );
}
