import type { DiaryStats, PartOfDay } from "@/api/types";

// What «Статистика» says about the numbers Rust counted: how this period
// compares with the one before, when the most was heard, and shares that add
// up to 100. Nothing here makes a number up; it only reads them.

/** Less than this apart reads as «столько же». */
const SAME_MS = 60_000;

export type Comparison =
  | { kind: "more" | "less"; diffMs: number }
  | { kind: "same" | "none-before" | "no-compare" | "all" };

/** How the period's heard time stands against the period before, up to the same moment. */
export function compare(stats: Pick<DiaryStats, "period" | "heardMs" | "previous">): Comparison {
  if (stats.period === "all") return { kind: "all" };
  const before = stats.previous;
  if (!before) return { kind: "no-compare" };
  if (before.plays === 0 || before.heardMs === 0) {
    return stats.heardMs === 0 ? { kind: "same" } : { kind: "none-before" };
  }
  const diffMs = stats.heardMs - before.heardMs;
  if (Math.abs(diffMs) < SAME_MS) return { kind: "same" };
  return { kind: diffMs > 0 ? "more" : "less", diffMs: Math.abs(diffMs) };
}

const PARTS: readonly PartOfDay[] = ["night", "morning", "day", "evening"];

/** The part of the day whose hours (0–6, 6–12, 12–18, 18–24) heard the most; `null` for none. */
export function mostPart(hours: readonly number[]): PartOfDay | null {
  let best: PartOfDay | null = null;
  let most = 0;
  PARTS.forEach((part, i) => {
    const heard = hours.slice(i * 6, i * 6 + 6).reduce((sum, ms) => sum + ms, 0);
    if (heard > most) {
      most = heard;
      best = part;
    }
  });
  return best;
}

/** The part of the day an hour belongs to. */
export const partOfHour = (hour: number): PartOfDay => PARTS[Math.floor(hour / 6)] ?? "evening";

/** The index of the largest value (the first of equals); `null` when all are 0. */
export function mostAt(values: readonly number[]): number | null {
  let at: number | null = null;
  values.forEach((value, i) => {
    if (value > 0 && (at === null || value > (values[at] ?? 0))) at = i;
  });
  return at;
}

/**
 * Whole percents that add up to exactly 100 (largest remainders get the
 * rounding), so «62 % + 30 % + 8 %» never reads as 99 or 101. All zeros stay zeros.
 */
export function percents(values: readonly number[]): number[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return values.map(() => 0);
  const exact = values.map((value) => (value / total) * 100);
  const whole = exact.map(Math.floor);
  let left = 100 - whole.reduce((sum, value) => sum + value, 0);
  const order = exact
    .map((value, i) => ({ i, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest);
  for (const { i } of order) {
    if (left <= 0) break;
    whole[i] = (whole[i] ?? 0) + 1;
    left -= 1;
  }
  return whole;
}
