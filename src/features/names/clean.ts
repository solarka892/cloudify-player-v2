// Real names for re-uploads: «Bаста - Вязки (ПРЕМЬЕРА) [HQ]» uploaded by
// «music lover 2019» is «Вязки» by «Баста». Only what is in the title is
// used: the artist written before a dash, brackets that only advertise the
// upload, and letters from the wrong alphabet hiding inside a word. Remixes,
// edits, «slowed» and covers are the song's own and stay in its name.

/** A name as shown, and whether it differs from how it was uploaded. */
export interface CleanName {
  title: string;
  /** The artist the title names, else the uploader. */
  artist: string;
  /** Anything was changed. */
  changed: boolean;
}

/** Latin letters that look like Cyrillic ones, and back. */
const LATIN_TO_CYRILLIC: Readonly<Record<string, string>> = {
  A: "А",
  B: "В",
  C: "С",
  E: "Е",
  H: "Н",
  K: "К",
  M: "М",
  O: "О",
  P: "Р",
  T: "Т",
  X: "Х",
  Y: "У",
  a: "а",
  c: "с",
  e: "е",
  o: "о",
  p: "р",
  x: "х",
  y: "у",
};
const CYRILLIC_TO_LATIN: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(LATIN_TO_CYRILLIC).map(([latin, cyrillic]) => [cyrillic, latin]),
);

const CYRILLIC = /\p{Script=Cyrillic}/u;
const LATIN = /\p{Script=Latin}/u;

/**
 * A word written in two alphabets at once («Bаста», «Пpемьера») is put back
 * into the one most of it is in, where the stray letters have a twin there.
 */
export function oneAlphabet(text: string): string {
  return text.replace(/[\p{L}]+/gu, (word) => {
    const letters = [...word];
    const cyrillic = letters.filter((c) => CYRILLIC.test(c)).length;
    const latin = letters.filter((c) => LATIN.test(c)).length;
    if (cyrillic === 0 || latin === 0) return word;
    const toCyrillic = cyrillic >= latin;
    const swap = toCyrillic ? LATIN_TO_CYRILLIC : CYRILLIC_TO_LATIN;
    const fixed = letters.map((c) => swap[c] ?? c);
    // Only when every stray letter had a twin: «iPhoneа» is left as it is.
    const stray = toCyrillic ? LATIN : CYRILLIC;
    return fixed.some((c) => stray.test(c)) ? word : fixed.join("");
  });
}

/** What brackets say when they only advertise the upload, not the song. */
const NOISE = [
  /^(official|оф(ициальн\w*)?)?\s*(music\s*)?(audio|video|клип|видео|аудио|visualizer|lyric(s)?( video)?)$/iu,
  /^(премьера|premiere|exclusive|эксклюзив|new|новинка|new song|новая песня)(\s+(трека|песни|клипа|\d{4}))?!?$/iu,
  /^(премьера|premiere)\s*\d{4}$/iu,
  /^(hq|hd|4k|1080p|720p|high quality|full|full version|полная версия|320\s*kbps|mp3)$/iu,
  /^(free download|free dl|download|скачать)$/iu,
  /^(текст|lyrics|слова|караоке|subtitles|sub)$/iu,
  /^\d{4}$/u,
  /^(prod\.?|produced by|by)\s.+$/iu,
];

const isNoise = (inside: string) => {
  const text = inside.trim().replace(/\s+/g, " ");
  return text === "" || NOISE.some((pattern) => pattern.test(text));
};

/** Brackets of any kind whose content is only advertising go; the rest stay. */
function withoutNoise(title: string): string {
  return title
    .replace(/[([{【「]([^()[\]{}【】「」]*)[)\]}】」]/gu, (whole, inside: string) =>
      isNoise(inside) ? " " : whole,
    )
    .replace(/\s+[|•]\s+(official|премьера|premiere|hq|hd).*$/iu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** «Artist - Title», «Artist — Title», «Artist – Title»: the artist before the first spaced dash. */
const DASH = /\s+[-–—]\s+/u;

/** What after a dash names a version of the title before it, not the title of an artist before it. */
const VERSION_AFTER =
  /^([\p{L}\p{N}.' ]+\s)?(remix|mix|edit|version|rework|bootleg|vip|slowed|sped up|reverb|nightcore|live|acoustic|instrumental|cover|remaster(ed)?|ремикс|кавер|версия)\b[\p{L}\p{N} +&.()]*$/iu;

/** Letters that pass for one another across the two alphabets, folded together to compare names. */
const FOLD: Readonly<Record<string, string>> = {
  b: "в",
  б: "в",
  a: "а",
  c: "с",
  e: "е",
  ё: "е",
  h: "н",
  k: "к",
  m: "м",
  o: "о",
  p: "р",
  t: "т",
  x: "х",
  y: "у",
};

/** A name folded so that «Bаста», «Васта» and «Баста» read the same. */
export function skeleton(name: string): string {
  return [...name.toLowerCase().normalize("NFC")]
    .filter((c) => /[\p{L}\p{N}]/u.test(c))
    .map((c) => FOLD[c] ?? c)
    .join("");
}

const tidy = (text: string) =>
  text
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s\-–—~|:]+|[\s\-–—~|:]+$/gu, "")
    .trim();

/**
 * The name a track should be shown by. `uploader` is who uploaded it; a
 * title that names its artist before a dash is a re-upload's, and that
 * artist is shown instead.
 */
export function cleanName(
  title: string,
  uploader: string,
  /** Artists the library knows, by {@link skeleton}: a name found there keeps that spelling. */
  known?: ReadonlyMap<string, string>,
): CleanName {
  let shown = oneAlphabet(withoutNoise(title.normalize("NFC")));
  let artist = uploader;
  const dash = shown.match(DASH);
  if (dash?.index !== undefined && dash.index > 0) {
    const before = tidy(shown.slice(0, dash.index));
    const after = tidy(shown.slice(dash.index + dash[0].length));
    // «Title - Extended Mix» names a version, not an artist; and an artist's name is short.
    if (before && after && before.length <= 60 && !VERSION_AFTER.test(after)) {
      artist = before;
      shown = after;
    }
  }
  shown = tidy(shown) || title.trim();
  artist = tidy(oneAlphabet(artist)) || uploader;
  // «Bаста» with a Latin B could be «Васта» or «Баста»: the library knows which artist it is.
  artist = known?.get(skeleton(artist)) ?? artist;
  return {
    title: shown,
    artist,
    changed: shown !== title.trim() || artist !== uploader,
  };
}
