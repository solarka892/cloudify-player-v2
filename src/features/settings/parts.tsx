import { Info } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useT } from "@/i18n";
import { usePhone } from "@/ui/phone";

// The settings page's pieces: a group is a flat panel with its title, a
// setting is one row in it — its name, one plain line of what it does, and
// its control at the right. Every section is built from these, so a section
// added later (the AI's) looks like the rest without knowing how.

/** A group of settings: a `panel` card with its title in Unbounded. */
export function SettingsGroup({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 rounded-[22px] bg-panel px-5 pt-4 pb-2 phone:px-4 ${className}`}>
      {title && (
        <h2 className="mb-1 font-bold font-display text-[15px] leading-tight tracking-[-0.02em]">
          {title}
        </h2>
      )}
      <div className="divide-y divide-tint/[0.06]">{children}</div>
    </section>
  );
}

/**
 * One setting: the name in 14.5px 800, what it does in a faint line under
 * it, and the control at the right (under the words on a phone, or when
 * `below` asks for the room — a slider, a long row of choices).
 */
export function SettingRow({
  name,
  hint,
  children,
  below = false,
}: {
  name: string;
  hint?: ReactNode;
  children?: ReactNode;
  below?: boolean;
}) {
  const t = useT();
  // A phone keeps the page quiet: the line of what it does waits behind a small «i».
  const phone = usePhone();
  const [told, setTold] = useState(false);
  const hintId = useId();
  const showHint = hint && (!phone || told);
  return (
    <div
      className={`flex gap-x-6 gap-y-3 py-3.5 ${below ? "flex-col" : "items-center phone:flex-col phone:items-stretch phone:gap-y-2.5"}`}
    >
      <div className="min-w-0 flex-1">
        <b className="flex items-center gap-1.5 font-extrabold text-[14.5px] leading-snug">
          {name}
          {hint && phone && (
            <button
              type="button"
              onClick={() => setTold((now) => !now)}
              aria-expanded={told}
              aria-controls={hintId}
              aria-label={t.settings.whatIs(name)}
              className={`-my-2 grid size-8 place-content-center rounded-full transition-colors ${told ? "text-fg" : "text-fg-faint"}`}
            >
              <Info className="size-[15px]" aria-hidden="true" />
            </button>
          )}
        </b>
        {showHint && (
          <span
            id={hintId}
            className="mt-1 block max-w-[62ch] text-pretty font-bold text-[13px] text-fg-faint leading-snug"
          >
            {hint}
          </span>
        )}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/**
 * A few choices in one well, the chosen one a white pill — the page's form of
 * the account menu's choice rows. Arrow keys move between them, as in any
 * group of radio buttons.
 */
export function Choice<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: T | null;
  options: readonly { id: T; name: ReactNode; title?: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const move = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();
    // The window's own arrows (seek, volume) stay out of it.
    event.stopPropagation();
    const at = options.findIndex((one) => one.id === value);
    const next = options[(at + step + options.length) % options.length];
    if (!next) return;
    onChange(next.id);
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button");
    buttons[options.indexOf(next)]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      onKeyDown={move}
      className="flex max-w-full flex-wrap gap-1 rounded-[20px] bg-tint/[0.06] p-1 aria-disabled:opacity-50"
    >
      {options.map((one) => {
        const on = one.id === value;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a pill that is pressed, not a form's radio input
          <button
            key={String(one.id)}
            type="button"
            role="radio"
            aria-checked={on}
            title={one.title}
            disabled={disabled}
            // One stop in the tab order: the chosen choice (the first while none is).
            tabIndex={on || (value === null && one === options[0]) ? 0 : -1}
            onClick={() => onChange(one.id)}
            className="flex h-8 items-center gap-1.5 rounded-full px-3.5 font-bold text-[13.5px] text-fg-muted tabular-nums transition-colors hover:text-fg aria-checked:bg-pill aria-checked:text-ink"
          >
            {one.name}
          </button>
        );
      })}
    </div>
  );
}

/** A quiet 34 px pill for an action inside a setting («Показать», «Стереть»). */
export const actionPill =
  "inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full bg-tint/[0.08] px-3.5 font-extrabold text-[13.5px] text-fg transition-colors hover:bg-tint/[0.14] disabled:opacity-40 disabled:hover:bg-tint/[0.08] [&_svg]:size-4";

/** The white pill that says yes to a question asked in place. */
export const yesPill =
  "inline-flex h-[34px] shrink-0 items-center rounded-full bg-pill px-3.5 font-extrabold text-[13.5px] text-ink transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97]";
