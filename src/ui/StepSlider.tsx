import { type KeyboardEvent, useRef } from "react";

/** A horizontal slider of whole steps, in the balance slider's material. */
export function StepSlider({
  name,
  value,
  min,
  max,
  step = 1,
  text,
  left,
  right,
  onChange,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  text: string;
  left: string;
  right: string;
  onChange: (value: number) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const snap = (raw: number) => Math.round(raw / step) * step;
  const valueAt = (x: number) => {
    const box = rail.current?.getBoundingClientRect();
    if (!box || box.width === 0) return value;
    return snap(min + ((x - box.left) / box.width) * (max - min));
  };
  const set = (next: number) => {
    const clamped = Math.max(min, Math.min(max, Math.round(next * 1000) / 1000));
    if (clamped !== value) onChange(clamped);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const by: Record<string, number> = {
      ArrowRight: step,
      ArrowUp: step,
      ArrowLeft: -step,
      ArrowDown: -step,
      PageUp: step * 3,
      PageDown: -step * 3,
    };
    if (event.key === "Home") set(min);
    else if (event.key === "End") set(max);
    else if (event.key in by) set(value + (by[event.key] ?? 0));
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const share = (value - min) / (max - min);
  const centred = min < 0 && max > 0;
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
      <span className="font-bold text-[13px] text-fg-muted">{left}</span>
      <div
        role="slider"
        tabIndex={0}
        aria-label={name}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={text}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          set(valueAt(event.clientX));
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) set(valueAt(event.clientX));
        }}
        onKeyDown={onKeyDown}
        onDoubleClick={() => centred && set(0)}
        className="group relative h-10 cursor-pointer touch-none rounded-full outline-offset-2"
      >
        <div
          ref={rail}
          className="absolute inset-x-3 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-tint/[0.16]"
        >
          <span
            className="absolute inset-y-0 rounded-full bg-gradient-to-r from-glow-1 to-glow-2"
            style={
              centred
                ? {
                    left: `${Math.min(share, 0.5) * 100}%`,
                    width: `${Math.abs(share - 0.5) * 100}%`,
                  }
                : { left: 0, width: `${share * 100}%` }
            }
          />
          {centred && (
            <span className="absolute top-1/2 left-1/2 h-3 w-px -translate-y-1/2 bg-tint/40" />
          )}
          <span
            className="absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-pill shadow-[0_4px_14px_-4px_var(--color-shadow)] transition-transform duration-150 group-active:scale-110"
            style={{ left: `${share * 100}%` }}
          />
        </div>
      </div>
      <span className="font-bold text-[13px] text-fg-muted">{right}</span>
    </div>
  );
}
