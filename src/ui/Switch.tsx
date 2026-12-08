/** An on/off switch: a 38 × 22 px track that fills with `glow-1`, its white knob sliding over. */
export function Switch({
  on,
  label,
  onChange,
  disabled = false,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="relative h-[22px] w-[38px] shrink-0 rounded-full bg-tint/[0.16] transition-colors after:absolute after:top-[3px] after:left-[3px] after:size-4 after:rounded-full after:bg-pill after:transition-transform after:duration-200 disabled:opacity-40 aria-checked:bg-glow-1 aria-checked:after:translate-x-4 motion-reduce:after:transition-none"
    />
  );
}
