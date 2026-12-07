/**
 * One part of the interface's words in the two languages the app was written
 * in, side by side. Russian sets the shape and English must say all of it (a
 * missing or extra word is a type error). Every other language lives in its
 * own folder (`src/i18n/<lang>/<area>.ts`), typed by `Words`, so it must say
 * all of it too — nothing is ever half-translated.
 */
export function area<T>(words: { ru: T; en: NoInfer<T> }): { ru: T; en: T } {
  return words;
}
