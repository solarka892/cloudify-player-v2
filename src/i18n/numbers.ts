import type { Lang } from "@/i18n/lang";

// Numbers the way each language writes them: «1 312» and «1,2» in Russian,
// "1,312" and "1.2" in English.

const LOCALES: Record<Lang, string> = {
  ru: "ru-RU",
  en: "en-US",
  uk: "uk-UA",
  be: "be-BY",
  de: "de-DE",
  es: "es-ES",
  fr: "fr-FR",
};

export function localeOf(lang: Lang): string {
  return LOCALES[lang];
}

const counts = new Map<Lang, Intl.NumberFormat>();

/** `1312` → `1 312` (ru) or `1,312` (en). */
export function countIn(lang: Lang, value: number): string {
  let format = counts.get(lang);
  if (!format) {
    format = new Intl.NumberFormat(LOCALES[lang]);
    counts.set(lang, format);
  }
  return format.format(value);
}

/** A number with at most `digits` after the point: `1,2` (ru) or `1.2` (en). */
export function decimalIn(lang: Lang, value: number, digits: number): string {
  return new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: digits }).format(value);
}
