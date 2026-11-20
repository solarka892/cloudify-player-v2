// How numbers, lengths and dates read in the interface (Russian for now; this
// moves into the i18n dictionary when it exists).

const counts = new Intl.NumberFormat("ru-RU");

/** `1312` → `1 312`. */
export function formatCount(value: number): string {
  return counts.format(value);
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

/** Russian plural: `plural(3, ["трек", "трека", "треков"])` → `трека`. */
export function plural(value: number, [one, few, many]: readonly [string, string, string]): string {
  const n = Math.abs(value) % 100;
  const last = n % 10;
  if (n > 10 && n < 20) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

const dayAndMonth = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });

/** «сегодня», «вчера», «3 дня назад», then a date: «12 октября». */
export function relativeDay(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "";
  const startOf = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(then)) / 86_400_000);
  if (days <= 0) return "сегодня";
  if (days === 1) return "вчера";
  if (days < 7) return `${days} ${plural(days, ["день", "дня", "дней"])} назад`;
  return dayAndMonth.format(then);
}

/** How long a whole list plays: «87 ч 12 мин», «2 ч», «45 мин». */
export function formatLength(ms: number): string {
  const minutes = Math.round(Math.max(0, ms) / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} мин`;
  return rest === 0 ? `${hours} ч` : `${hours} ч ${rest} мин`;
}

const MONTHS = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

/** A list's date column: the last week in words, then «12 окт», with the year once it is not this one. */
export function shortDate(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "";
  const startOf = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  if ((startOf(now) - startOf(then)) / 86_400_000 < 7) return relativeDay(iso, now);
  const date = `${then.getDate()} ${MONTHS[then.getMonth()]}`;
  return then.getFullYear() === now.getFullYear() ? date : `${date} ${then.getFullYear()}`;
}

/**
 * When something came into a feed: «только что», «12 мин назад», «3 ч назад»
 * within a day, then as a list's date column: «вчера», «3 дня назад», «12 окт».
 */
export function formatAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "";
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return "только что";
  if (minutes < 60) return `${minutes} мин назад`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} ч назад`;
  return shortDate(iso, now);
}

/** A size on disk the Russian way: «340 МБ», «1,2 ГБ». */
export function formatBytes(bytes: number): string {
  const units = ["Б", "КБ", "МБ", "ГБ", "ТБ"] as const;
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value >= 10 || unit === 0 ? 0 : 1;
  const shown = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits }).format(value);
  return `${shown} ${units[unit]}`;
}
