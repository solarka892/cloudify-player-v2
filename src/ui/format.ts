import { locale, tr } from "@/i18n";
import { useLang } from "@/i18n/lang";
import { countIn, decimalIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

// How numbers, lengths and dates read in the interface, in the chosen
// language. The words themselves live in `src/i18n/common.ts`.

/** `1312` → `1 312` (ru) or `1,312` (en). */
export function formatCount(value: number): string {
  return countIn(useLang.getState().lang, value);
}

/** `246` → `4:06`; an hour or more → `1:02:33`. */
export function formatSeconds(totalSeconds: number): string {
  const whole = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = String(whole % 60).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}

export function formatDuration(ms: number): string {
  return formatSeconds(ms / 1000);
}

/**
 * Russian plural: `plural(3, ["трек", "трека", "треков"])` → `трека`. Only
 * for Russian words inside `src/i18n` (English has its own `enPlural`).
 */
export const plural = ruPlural;

const startOf = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** «сегодня», «вчера», «3 дня назад», then a date: «12 октября» / "October 12". */
export function relativeDay(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "";
  const words = tr().common;
  const days = Math.round((startOf(now) - startOf(then)) / 86_400_000);
  if (days <= 0) return words.today;
  if (days === 1) return words.yesterday;
  if (days < 7) return words.daysAgo(days);
  return new Intl.DateTimeFormat(locale(), { day: "numeric", month: "long" }).format(then);
}

/** How long a whole list plays: «87 ч 12 мин», «2 ч», «45 мин». */
export function formatLength(ms: number): string {
  const minutes = Math.round(Math.max(0, ms) / 60_000);
  return tr().common.length(Math.floor(minutes / 60), minutes % 60);
}

/** A list's date column: the last week in words, then «12 окт», with the year once it is not this one. */
export function shortDate(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "";
  if ((startOf(now) - startOf(then)) / 86_400_000 < 7) return relativeDay(iso, now);
  const year = then.getFullYear() === now.getFullYear() ? null : then.getFullYear();
  return tr().common.shortDate(then.getDate(), then.getMonth(), year);
}

/**
 * When something came into a feed: «только что», «12 мин назад», «3 ч назад»
 * within a day, then as a list's date column: «вчера», «3 дня назад», «12 окт».
 */
export function formatAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "";
  const words = tr().common;
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return words.justNow;
  if (minutes < 60) return words.minutesAgo(minutes);
  if (minutes < 24 * 60) return words.hoursAgo(Math.floor(minutes / 60));
  return shortDate(iso, now);
}

/** A size on disk: «340 МБ», «1,2 ГБ» / "340 MB", "1.2 GB". */
export function formatBytes(bytes: number): string {
  const units = tr().common.bytes;
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value >= 10 || unit === 0 ? 0 : 1;
  return `${decimalIn(useLang.getState().lang, value, digits)} ${units[unit]}`;
}
