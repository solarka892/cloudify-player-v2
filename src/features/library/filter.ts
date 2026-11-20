import { sound } from "@/features/command/match";

// The library's filter: type a few letters of a title or an artist and only
// what matches stays. Case, «ё», accents and punctuation never get in the way,
// and neither does the alphabet: `vyazki` finds «Вязки» and «пирокинезис»
// finds «pyrokinesis», by how the words sound. It reads only what is on this
// computer, so it works without a network.

/**
 * Text as the filter compares it: lower case, accents and «ё»/«й» marks
 * dropped (query and titles alike, so both sides agree), anything that is not
 * a letter or a digit read as a space.
 */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** The query's words; an empty list keeps everything. */
export function queryWords(query: string): string[] {
  const folded = fold(query);
  return folded ? folded.split(" ") : [];
}

/** Every word must appear somewhere in the folded text, in any order. */
export function matches(folded: string, words: readonly string[]): boolean {
  return words.every((word) => folded.includes(word));
}

/** The folded text's words as they sound, so either alphabet finds them. */
export function sounds(folded: string): string {
  return folded
    .split(" ")
    .map((word) => sound(word))
    .join(" ");
}

/** Every word appears as written, or as it sounds in the other alphabet. */
export function matchesSound(
  folded: string,
  sounded: string,
  words: readonly string[],
  soundWords: readonly string[],
): boolean {
  return words.every(
    (word, i) =>
      folded.includes(word) || (word.length >= 3 && sounded.includes(soundWords[i] ?? word)),
  );
}

/**
 * Keeps the items whose text matches every word of the query. `text` is
 * folded once per item and list, not once per keystroke.
 */
export function makeFilter<T>(items: readonly T[], text: (item: T) => string) {
  const folded = items.map((item) => fold(text(item)));
  let sounded: string[] | null = null;
  return (query: string): T[] => {
    const words = queryWords(query);
    if (words.length === 0) return [...items];
    // Sounds are worked out once, the first time a filter needs them.
    sounded ??= folded.map(sounds);
    const soundWords = words.map((word) => sound(word));
    return items.filter((_, i) =>
      matchesSound(folded[i] ?? "", sounded?.[i] ?? "", words, soundWords),
    );
  };
}
