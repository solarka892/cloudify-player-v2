import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { useT } from "@/i18n";
import { formatSeconds } from "@/ui/format";

interface WaveformSeekProps {
  /** 0…1 loudness across the track; `null` draws a quiet even line. */
  loudness: readonly number[] | null;
  position: number;
  duration: number;
  onSeek: (seconds: number) => void;
  disabled?: boolean;
  /**
   * A few words pinned over one moment of the track («Продолжил с 3:41»), with
   * a thread down to it; it fades in, and fades out once it is `null` again.
   */
  mark?: { at: number; text: string } | null;
}

const BAR = 4;
const GAP = 2;

/** The real waveform of the playing track, which is also where you seek. */
export function WaveformSeek({
  loudness,
  position,
  duration,
  onSeek,
  disabled = false,
  mark = null,
}: WaveformSeekProps) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(90);
  const [dragging, setDragging] = useState<number | null>(null);
  // The last mark stays drawn while it fades out.
  const [shownMark, setShownMark] = useState(mark);
  useEffect(() => {
    if (mark) setShownMark(mark);
  }, [mark]);

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? 0;
      setCount(Math.max(16, Math.floor((width + GAP) / (BAR + GAP))));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const played = dragging ?? (duration > 0 ? position / duration : 0);
  const bars = Array.from({ length: count }, (_, id) => {
    let level = 0.3;
    if (loudness && loudness.length > 0) {
      const from = Math.floor((id / count) * loudness.length);
      const to = Math.max(from + 1, Math.floor(((id + 1) / count) * loudness.length));
      level = 0;
      for (let j = from; j < to; j++) level = Math.max(level, loudness[j] ?? 0);
    }
    return { id, height: 8 + Math.max(0.12, level) * 26, done: id / count < played };
  });

  const fractionAt = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || duration <= 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(fractionAt(event));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging !== null) setDragging(fractionAt(event));
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging === null) return;
    onSeek(fractionAt(event) * duration);
    setDragging(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || duration <= 0) return;
    const steps: Record<string, number> = {
      ArrowLeft: position - 5,
      ArrowRight: position + 5,
      PageDown: position - 30,
      PageUp: position + 30,
      Home: 0,
      End: duration - 1,
    };
    const target = steps[event.key];
    if (target === undefined) return;
    event.preventDefault();
    onSeek(Math.max(0, Math.min(duration, target)));
  };

  return (
    <div className="relative min-w-0">
      <div
        ref={box}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={t.player.bar.seek}
        aria-disabled={disabled}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(played * duration)}
        aria-valuetext={t.player.bar.seekAt(
          formatSeconds(played * duration),
          formatSeconds(duration),
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDragging(null)}
        onKeyDown={onKeyDown}
        className="flex h-[34px] touch-none items-center gap-0.5 rounded-sm aria-disabled:cursor-default"
      >
        {bars.map((bar) => (
          <i
            key={bar.id}
            className={`flex-1 rounded-[2px] ${bar.done ? "bg-linear-to-b from-glow-1 to-glow-2" : "bg-tint/[0.18]"}`}
            style={{ height: `${Math.round(bar.height)}px` }}
          />
        ))}
      </div>
      {shownMark && duration > 0 && (
        <span
          role="status"
          data-on={mark ? "" : undefined}
          style={{ left: `${Math.min(1, shownMark.at / duration) * 100}%` }}
          className="pointer-events-none absolute bottom-[calc(100%+30px)] -translate-x-1/2 whitespace-nowrap rounded-xl bg-panel-hover px-3 py-1.5 font-extrabold text-[12.5px] text-fg leading-tight opacity-0 shadow-[inset_0_0_0_1px_var(--color-line)] transition-[opacity,translate] duration-300 ease-out after:absolute after:top-full after:left-1/2 after:-ml-px after:h-8 after:w-0.5 after:rounded-[1px] after:bg-linear-to-b after:from-tint/35 after:to-glow-1 data-on:-translate-y-0.5 data-on:opacity-100 motion-reduce:transition-none"
        >
          {shownMark.text}
        </span>
      )}
    </div>
  );
}
