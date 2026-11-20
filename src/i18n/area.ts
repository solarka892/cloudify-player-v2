import type { Lang } from "@/i18n/lang";

/**
 * One part of the interface's words, in every language side by side. The
 * Russian sets the shape; every other language must say all of it (a missing
 * or extra word is a type error), so nothing is ever half-translated.
 */
export function area<T>(
  words: { ru: T } & { [L in Exclude<Lang, "ru">]: NoInfer<T> },
): Record<Lang, T> {
  return words;
}
