import { fold } from "@/features/library/filter";

// The command line's matching. On top of the library filter's folding (case,
// «ё», accents, punctuation) it forgives typos, a word typed in the other
// keyboard layout (`ghbdtn` → «привет») and Russian spelled in Latin letters
// (`magazin` → «Магазин»). Everything here runs on this computer, over lists
// the app already holds, so it needs no network.

// --- the same key in the two layouts ---------------------------------------------------------

const EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const RU = "ёйцукенгшщзхъфывапролджэячсмитьбю";
const TO_RU = new Map<string, string>();
const TO_EN = new Map<string, string>();
for (let i = 0; i < EN.length; i++) {
  const en = EN.charAt(i);
  const ru = RU.charAt(i);
  TO_RU.set(en, ru);
  // Only letters have a capital of their own; a shifted «;» is «:», handled below.
  if (/[a-z]/.test(en)) {
    TO_RU.set(en.toUpperCase(), ru.toUpperCase());
    TO_EN.set(ru, en);
    TO_EN.set(ru.toUpperCase(), en.toUpperCase());
  }
}
// Shifted punctuation types letters in the Russian layout too; a Mac keeps «ё» where \ is.
for (const [en, ru] of [
  ["{", "Х"],
  ["}", "Ъ"],
  [":", "Ж"],
  ['"', "Э"],
  ["<", "Б"],
  [">", "Ю"],
  ["~", "Ё"],
  ["\\", "ё"],
  ["|", "Ё"],
] as const) {
  TO_RU.set(en, ru);
}

/** What was typed, as if the other layout had been on: each word, whichever way it leans. */
export function swapLayout(text: string): string {
  return text
    .split(/(\s+)/)
    .map((part) => {
      const latin = part.match(/[a-z]/gi)?.length ?? 0;
      const cyrillic = part.match(/[Ѐ-ӿ]/g)?.length ?? 0;
      const map = latin > cyrillic ? TO_RU : cyrillic > 0 ? TO_EN : null;
      return map ? [...part].map((ch) => map.get(ch) ?? ch).join("") : part;
    })
    .join("");
}

// --- a rough sound key, so Russian and its Latin spellings meet ---------------------------------

const CYRILLIC: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "i",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  і: "i",
  ї: "i",
  є: "e",
  ґ: "g",
  ў: "u",
};

/** Spellings that sound alike end up alike; capitals stand for one sound written several ways. */
const SOUNDS: readonly (readonly [RegExp, string])[] = [
  [/shch|sch|sh/g, "W"],
  [/tch|ch/g, "Q"],
  [/zh|j/g, "J"],
  [/kh|h/g, "H"],
  [/ts|tz/g, "C"],
  [/ph/g, "f"],
  [/ck|c|q/g, "k"],
  [/x/g, "ks"],
  [/w/g, "v"],
  [/y/g, "i"],
  [/ee/g, "i"],
  [/oo|ou/g, "u"],
  [/z/g, "s"],
  [/(.)\1+/g, "$1"],
];

/** A folded word's sound key: «пирокинезис» and «pyrokinesis» both give `pirokinesis`. */
export function sound(word: string): string {
  let key = "";
  for (const ch of word) key += CYRILLIC[ch] ?? ch;
  for (const [from, to] of SOUNDS) key = key.replace(from, to);
  return key;
}

// --- how far apart two words are -----------------------------------------------------------------

const rows = [new Int32Array(66), new Int32Array(66), new Int32Array(66)] as const;

/**
 * Edits from `a` to `b` (a swap of two neighbours counts as one), or `max + 1`
 * as soon as it is clear there are more than `max`.
 */
export function distance(a: string, b: string, max: number): number {
  const n = Math.min(a.length, 64);
  const m = Math.min(b.length, 64);
  if (Math.abs(n - m) > max) return max + 1;
  let [row, prev, prev2] = rows;
  for (let j = 0; j <= m; j++) prev[j] = j;
  for (let i = 1; i <= n; i++) {
    row[0] = i;
    let best = i;
    const ai = a.charCodeAt(i - 1);
    for (let j = 1; j <= m; j++) {
      const bj = b.charCodeAt(j - 1);
      let v = (prev[j - 1] ?? 0) + (ai === bj ? 0 : 1);
      v = Math.min(v, (prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1);
      if (i > 1 && j > 1 && ai === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === bj) {
        v = Math.min(v, (prev2[j - 2] ?? 0) + 1);
      }
      row[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    [row, prev, prev2] = [prev2, row, prev];
  }
  return prev[m] ?? max + 1;
}

/** How many typos a word of this length may carry. */
const allowance = (length: number) => (length <= 2 ? 0 : length <= 6 ? 1 : 2);

/** Which letters a word holds, as bits: a word lacking more of the query's letters than typos allow can't match. */
function lettersOf(word: string): number {
  let bits = 0;
  for (let i = 0; i < word.length; i++) bits |= 1 << (word.charCodeAt(i) % 31);
  return bits;
}

function count(bits: number): number {
  let n = 0;
  for (let rest = bits; rest; rest &= rest - 1) n++;
  return n;
}

// --- entries -------------------------------------------------------------------------------------

export type Field = "title" | "artist";

interface Word {
  folded: string;
  sound: string;
  letters: number;
  soundLetters: number;
  field: Field | "alias";
  weight: number;
  /** Where it sits in the shown text; aliases are not shown. */
  start: number;
  end: number;
}

/** Something the line can find, folded once rather than on every key press. */
export interface Entry<T> {
  item: T;
  words: readonly Word[];
  titleWords: number;
  weight: number;
}

export interface EntryText {
  title: string;
  /** The second line: a track's artist. */
  artist?: string;
  /** Other words it answers to: «шафл», «shuffle», «вперемешку». */
  aliases?: readonly string[];
  /**
   * Below 1 for an entry that borrows another's name — a command about the
   * playing track — so it never outranks that track itself.
   */
  weight?: number;
}

const FIELD_WEIGHT = { title: 1, artist: 0.92, alias: 0.9 } as const;

function wordsOf(text: string, field: Word["field"], out: Word[]) {
  for (const m of text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)) {
    const folded = fold(m[0]);
    if (!folded) continue;
    const key = sound(folded);
    const shown = field !== "alias";
    out.push({
      folded,
      sound: key,
      letters: lettersOf(folded),
      soundLetters: lettersOf(key),
      field,
      weight: FIELD_WEIGHT[field],
      start: shown ? m.index : -1,
      end: shown ? m.index + m[0].length : -1,
    });
  }
}

/**
 * The words of a title and an artist, folded once for the whole run: the line
 * opens again and again over the same thousands of likes. Words are never
 * changed once made, so entries share them.
 */
const known = new Map<string, { words: readonly Word[]; titleWords: number }>();
const KNOWN_MAX = 20_000;

function wordsOfText(title: string, artist: string) {
  const key = `${title}\u0001${artist}`;
  const hit = known.get(key);
  if (hit) return hit;
  const words: Word[] = [];
  wordsOf(title, "title", words);
  const titleWords = words.length;
  wordsOf(artist, "artist", words);
  if (known.size >= KNOWN_MAX) known.clear();
  const made = { words, titleWords };
  known.set(key, made);
  return made;
}

export function entry<T>(
  item: T,
  { title, artist = "", aliases = [], weight = 1 }: EntryText,
): Entry<T> {
  const base = wordsOfText(title, artist);
  const titleWords = base.titleWords;
  let words = base.words;
  if (aliases.length > 0) {
    const own = [...base.words];
    for (const alias of aliases) wordsOf(alias, "alias", own);
    words = own;
  }
  return { item, words, titleWords, weight };
}

// --- scoring -------------------------------------------------------------------------------------

interface QueryWord {
  folded: string;
  sound: string;
  letters: number;
  soundLetters: number;
  typos: number;
  soundTypos: number;
}

function queryOf(text: string): QueryWord[] {
  return fold(text)
    .split(" ")
    .filter(Boolean)
    .map((folded) => {
      const key = sound(folded);
      return {
        folded,
        sound: key,
        letters: lettersOf(folded),
        soundLetters: lettersOf(key),
        typos: allowance(folded.length),
        soundTypos: allowance(key.length),
      };
    });
}

/** How a query word met a word: as the whole word, as its start, or inside it. */
const WHOLE = 0;
const PREFIX = 1;
const INSIDE = 2;
type Kind = typeof WHOLE | typeof PREFIX | typeof INSIDE;

/** How one query word met one word of an entry. */
interface Met {
  value: number;
  kind: Kind;
  at: number;
  length: number;
}

const met: Met = { value: 0, kind: WHOLE, at: 0, length: 0 };
const say = (kind: Kind, value: number, at = 0, length = 0) => {
  met.kind = kind;
  met.value = value;
  met.at = at;
  met.length = length;
  return value;
};

/** 1 for the very word, less the further it had to stretch, 0 for no match. */
function meet(q: QueryWord, w: Word, last: boolean): number {
  const qf = q.folded;
  const wf = w.folded;
  if (wf === qf) return say(WHOLE, 1);
  if (wf.startsWith(qf)) return say(PREFIX, 0.9 + 0.08 * (qf.length / wf.length), 0, qf.length);
  if (qf.length >= 3) {
    const at = wf.indexOf(qf);
    if (at > 0) return say(INSIDE, 0.7, at, qf.length);
  }
  if (q.sound.length >= 2 && w.sound === q.sound) return say(WHOLE, 0.86);
  if (q.sound.length >= 3 && w.sound.startsWith(q.sound)) {
    return say(PREFIX, 0.8, 0, qf.length);
  }
  if (q.typos > 0 && count(q.letters & ~w.letters) <= q.typos) {
    const d = distance(qf, wf, q.typos);
    if (d <= q.typos) return say(WHOLE, 0.78 - 0.1 * d);
    if (last || wf.length > qf.length) {
      let best = q.typos + 1;
      for (let cut = qf.length - 1; cut <= qf.length + 1; cut++) {
        if (cut >= 2 && cut <= wf.length)
          best = Math.min(best, distance(qf, wf.slice(0, cut), q.typos));
      }
      if (best <= q.typos) return say(PREFIX, 0.7 - 0.1 * best, 0, qf.length);
    }
  }
  if (
    q.soundTypos > 0 &&
    q.sound.length >= 3 &&
    count(q.soundLetters & ~w.soundLetters) <= q.soundTypos
  ) {
    const d = distance(q.sound, w.sound, q.soundTypos);
    if (d <= q.soundTypos) return say(WHOLE, 0.66 - 0.1 * d);
    if (w.sound.length > q.sound.length) {
      const dp = distance(q.sound, w.sound.slice(0, q.sound.length), q.soundTypos);
      if (dp <= q.soundTypos) return say(PREFIX, 0.6 - 0.1 * dp, 0, qf.length);
    }
  }
  return 0;
}

/** Where a query word was found in what is shown: a title's or an artist's characters. */
export interface Hit {
  field: Field;
  start: number;
  end: number;
}

/**
 * How well an entry answers every word of the query (each word must find its
 * own word somewhere), or -1 when one finds nothing. With `hits`, also where.
 */
function score<T>(e: Entry<T>, query: readonly QueryWord[], hits: Hit[] | null): number {
  const words = e.words;
  let total = 0;
  let used = 0;
  let firstAtStart = false;
  let inOrder = true;
  let lastAt = -1;
  let titled = 0;
  for (let qi = 0; qi < query.length; qi++) {
    const q = query[qi];
    if (!q) continue;
    let best = 0;
    let bestAt = -1;
    let kind = WHOLE;
    let at = 0;
    let length = 0;
    for (let wi = 0; wi < words.length; wi++) {
      if (wi < 31 && used & (1 << wi)) continue;
      const w = words[wi];
      if (!w) continue;
      const v = meet(q, w, qi === query.length - 1) * w.weight;
      if (v > best) {
        best = v;
        bestAt = wi;
        kind = met.kind;
        at = met.at;
        length = met.length;
      }
    }
    const w = words[bestAt];
    if (!w) return -1;
    if (bestAt < 31) used |= 1 << bestAt;
    total += best;
    if (qi === 0 && bestAt === 0) firstAtStart = true;
    if (bestAt < lastAt) inOrder = false;
    lastAt = bestAt;
    if (w.field === "title") titled++;
    if (hits && w.field !== "alias") {
      const start = w.start + (kind === INSIDE ? at : 0);
      hits.push({
        field: w.field,
        start,
        end: kind === WHOLE ? w.end : Math.min(w.end, start + length),
      });
    }
  }
  let s = (total / query.length) * 100;
  if (firstAtStart) s += 6;
  if (inOrder && query.length > 1) s += 3;
  // A short name said in full beats a long one that only starts the same way.
  if (e.titleWords > 0) s += 4 * Math.min(1, titled / e.titleWords);
  return s * e.weight;
}

export interface Found<T> {
  item: T;
  score: number;
  hits: Hit[];
}

export interface Answer<T> {
  /** Best first. */
  results: Found<T>[];
  /** What the query was read as when the other keyboard layout read better, else `null`. */
  layout: string | null;
}

/** Below this share of a strong best answer, a match is noise next to it. */
const NOISE = 0.6;
/** How much better the other layout's reading must be to win. */
const LAYOUT_MARGIN = 8;

export interface SearchOptions<T> {
  /** At most this many answers in all. */
  limit?: number;
  /** What the line knows about an item: how often it is played, how lately it was run. */
  boost?: (item: T) => number;
  /**
   * At most `size(group)` answers of each group, so a hundred versions of one
   * song never push a command out of the list.
   */
  groups?: { of: (item: T) => string; size: (group: string) => number };
}

/**
 * Every entry that answers `text`, best first. The text is read as typed and
 * as if typed in the other layout, and the reading with the better best
 * answer wins whole: the two are never mixed. `boost` adds what the line knows
 * about an item (how often it is played, how lately it was run).
 */
export function search<T>(
  entries: readonly Entry<T>[],
  text: string,
  { limit = 200, boost, groups }: SearchOptions<T> = {},
): Answer<T> {
  const typed = queryOf(text);
  if (typed.length === 0) return { results: [], layout: null };
  const otherText = swapLayout(text);
  const other = fold(otherText) !== fold(text) ? queryOf(otherText) : null;

  const read = (query: readonly QueryWord[]) => {
    const out: { e: Entry<T>; s: number }[] = [];
    let top = 0;
    for (const e of entries) {
      const s = score(e, query, null);
      if (s < 0) continue;
      out.push({ e, s: s + (boost?.(e.item) ?? 0) });
      if (s > top) top = s;
    }
    return { out, top };
  };
  const asTyped = read(typed);
  const asOther = other ? read(other) : null;
  const swapped = asOther !== null && asOther.top > asTyped.top + LAYOUT_MARGIN;
  const chosen = swapped ? asOther : asTyped;
  const query = swapped && other ? other : typed;
  const floor = chosen.top >= 85 ? chosen.top * NOISE : 0;
  const ranked = chosen.out.filter((r) => r.s >= floor).sort((a, b) => b.s - a.s);
  const results: Found<T>[] = [];
  const taken = new Map<string, number>();
  for (const r of ranked) {
    if (results.length >= limit) break;
    if (groups) {
      const group = groups.of(r.e.item);
      const count = taken.get(group) ?? 0;
      if (count >= groups.size(group)) continue;
      taken.set(group, count + 1);
    }
    // Where it matched is worked out only for what is shown.
    const hits: Hit[] = [];
    score(r.e, query, hits);
    results.push({ item: r.e.item, score: r.s, hits });
  }
  return { results, layout: swapped ? fold(otherText) : null };
}

/** `text` cut into the parts that matched and the parts that did not, for one field. */
export function marks(
  text: string,
  hits: readonly Hit[],
  field: Field,
): { text: string; hit: boolean }[] {
  const spans = hits.filter((h) => h.field === field).sort((a, b) => a.start - b.start);
  const out: { text: string; hit: boolean }[] = [];
  let at = 0;
  for (const h of spans) {
    if (h.start < at) continue;
    if (h.start > at) out.push({ text: text.slice(at, h.start), hit: false });
    out.push({ text: text.slice(h.start, h.end), hit: true });
    at = h.end;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false });
  return out;
}
