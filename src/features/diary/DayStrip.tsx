import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { DaySummary } from "@/api/types";
import { dayDate, dayNumber, daysUpTo, dayWord, isMonday, isWeekend } from "@/features/diary/days";
import { useT } from "@/i18n";
import { formatLength } from "@/ui/format";
import { isPhone } from "@/ui/phone";

/** A day's column with the gap after it, at its widest and its narrowest. */
const COLUMN = 30;
const NARROW_COLUMN = 20;
const GAP = 4;
const MOST_DAYS = 31;
/** Three weeks: the strip narrows its columns before it shows fewer days. */
const WEEKS_DAYS = 21;
/** The tallest bar. */
const BAR = 30;

/**
 * The last weeks as a strip, one bar per day by how much was heard, as many
 * days as fit. The day on screen is lit; pressing a day goes to it. A phone
 * has no room for three weeks: there the strip holds every day at full width
 * and scrolls sideways, opening on the newest.
 */
export function DayStrip({
  days,
  today,
  current,
  onPick,
}: {
  days: readonly DaySummary[];
  today: string;
  /** The day at the top of the screen. */
  current: string | null;
  onPick: (day: string) => void;
}) {
  const t = useT();
  const box = useRef<HTMLElement>(null);
  const [fit, setFit] = useState({ count: 22, column: COLUMN });

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const measure = () => {
      // The weeks' dividers take a little room too.
      const room = node.clientWidth - 12;
      const next = isPhone()
        ? { count: MOST_DAYS, column: COLUMN }
        : room >= WEEKS_DAYS * COLUMN
          ? { count: Math.min(MOST_DAYS, Math.floor(room / COLUMN)), column: COLUMN }
          : room >= WEEKS_DAYS * NARROW_COLUMN
            ? { count: WEEKS_DAYS, column: Math.floor(room / WEEKS_DAYS) }
            : { count: Math.max(1, Math.floor(room / NARROW_COLUMN)), column: NARROW_COLUMN };
      setFit((old) => (old.count === next.count && old.column === next.column ? old : next));
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    return () => resize.disconnect();
  }, []);

  // A strip that scrolls opens on today, at its right end.
  useLayoutEffect(() => {
    const node = box.current;
    if (node && fit.count > 0 && node.scrollWidth > node.clientWidth) {
      node.scrollLeft = node.scrollWidth;
    }
  }, [fit.count]);

  // …and keeps the day on screen in sight as the page goes by.
  useEffect(() => {
    const node = box.current;
    const lit = current ? node?.querySelector<HTMLElement>('[aria-current="date"]') : null;
    if (!node || !lit || node.scrollWidth <= node.clientWidth) return;
    const edges = node.getBoundingClientRect();
    const day = lit.getBoundingClientRect();
    if (day.left < edges.left) node.scrollLeft -= edges.left - day.left + 8;
    else if (day.right > edges.right) node.scrollLeft += day.right - edges.right + 8;
  }, [current]);

  const heard = useMemo(() => new Map(days.map((day) => [day.day, day])), [days]);
  const keys = daysUpTo(today, fit.count);
  const most = Math.max(1, ...keys.map((key) => heard.get(key)?.heardMs ?? 0));

  return (
    <nav
      ref={box}
      aria-label={t.diary.days}
      className="flex h-[52px] min-w-0 flex-1 items-end justify-end gap-1 phone:w-full phone:flex-none phone:justify-start phone:overflow-x-auto phone:scrollbar-none"
    >
      {keys.map((key, i) => {
        const day = heard.get(key);
        const ms = day?.heardMs ?? 0;
        const lit = key === current;
        const said = t.diary.stripDay(
          dayWord(key, today),
          dayDate(key, today),
          day ? formatLength(ms) : null,
        );
        return (
          <Fragment key={key}>
            {i > 0 && isMonday(key) && (
              <span
                aria-hidden="true"
                className="mx-1 mb-4 h-[30px] w-px shrink-0 bg-tint/[0.12]"
              />
            )}
            <button
              type="button"
              disabled={!day}
              onClick={() => onPick(key)}
              aria-label={said}
              aria-current={lit ? "date" : undefined}
              title={said}
              style={{ width: fit.column - GAP }}
              className={`group/day grid h-[52px] shrink-0 grid-rows-[1fr_auto] justify-items-center gap-1 rounded-lg pt-0.5 pb-1 font-bold text-[10.5px] tabular-nums leading-none transition-colors disabled:cursor-default ${lit ? "bg-[var(--color-smoke)] text-fg shadow-[inset_0_0_0_1px_var(--color-rim)]" : isWeekend(key) ? "text-fg-muted" : "text-fg-faint"} enabled:hover:text-fg`}
            >
              <i
                aria-hidden="true"
                style={{ height: `${Math.max(3, Math.round((ms / most) * BAR))}px` }}
                className={`w-2.5 self-end rounded-t-[3px] rounded-b-[1px] transition-colors ${
                  lit
                    ? "bg-linear-to-b from-glow-1 to-glow-2"
                    : day
                      ? "bg-tint/[0.26] group-hover/day:bg-tint/50"
                      : "bg-tint/[0.08]"
                }`}
              />
              <span>{dayNumber(key)}</span>
            </button>
          </Fragment>
        );
      })}
    </nav>
  );
}
