import { GENRES, genreAliases } from "@/features/genres/catalog";

// «Гранжа побольше», «только фонк», «без техно»: genres the rules can read
// without a model. Each genre is known by the beginnings of its names in any
// of the app's languages (so «гранжа», «фонка» and «рэпчик» count), and named
// back as SoundCloud writes it, in lowercase English.

/** Genres outside the home's catalog, by the beginnings of their names. */
const MORE: readonly { tag: string; stems: readonly string[] }[] = [
  { tag: "grunge", stems: ["гранж", "grunge"] },
  { tag: "punk", stems: ["панк", "punk"] },
  { tag: "post-punk", stems: ["постпанк", "пост-панк", "post-punk", "postpunk"] },
  { tag: "emo", stems: ["эмо", "emo"] },
  { tag: "shoegaze", stems: ["шугейз", "shoegaze"] },
  { tag: "rap", stems: ["рэп", "реп", "rap"] },
  { tag: "cloud rap", stems: ["клауд", "cloud rap", "cloudrap"] },
  { tag: "breakcore", stems: ["брейккор", "breakcore"] },
  { tag: "synthwave", stems: ["синтвейв", "synthwave"] },
  { tag: "funk", stems: ["фанк", "funk"] },
  { tag: "soul", stems: ["соул", "soul"] },
  { tag: "jersey club", stems: ["джерси", "jersey"] },
  { tag: "witch house", stems: ["витч", "witch house"] },
  { tag: "midwest emo", stems: ["мидвест", "midwest"] },
  { tag: "math rock", stems: ["мат-рок", "мат рок", "math rock"] },
  { tag: "pop punk", stems: ["поп-панк", "поп панк", "pop punk", "pop-punk"] },
  { tag: "hard rock", stems: ["хард-рок", "хард рок", "hard rock"] },
  { tag: "russian rock", stems: ["русский рок", "русрок"] },
];

/** Words too short or too common to stand for a genre on their own. */
const SHORT = 3;

const clean = (text: string) => text.toLowerCase().replaceAll("ё", "е");

interface Known {
  tag: string;
  stems: string[];
}

let known: Known[] | null = null;

function all(): Known[] {
  known ??= [
    ...GENRES.map((genre) => ({
      tag: genre.tag,
      // «Фонк» → «фонк»; «R&B и соул» keeps its first word as the stem.
      stems: genreAliases(genre)
        .map(clean)
        .map((name) => (name.length > 14 ? (name.split(/[\s&]+/)[0] ?? name) : name))
        .filter((name) => name.length >= SHORT),
    })),
    ...MORE.map((one) => ({ tag: one.tag, stems: [...one.stems] })),
  ];
  return known;
}

export interface GenreReading {
  /** Genres to lean towards. */
  genres: string[];
  /** Genres to leave out today. */
  avoid: string[];
  /** «Только …»: nothing but the genres asked for. */
  only: boolean;
}

/** What a short name may end with and still be that genre: «рэпа», «попсу», «рокчик». */
const ENDINGS =
  /^(?:|а|у|ом|е|ы|ов|ами|ик|ика|ику|чик|чика|чику|ок|ка|ку|са|су|сы|овый|овая|овое|овую|овых|s)$/u;
/** Up to this long, a name must be the whole word, or it with a case ending. */
const STRICT = 4;

/** Finds a name at the start of a word; returns where, or −1. */
function at(text: string, stem: string): number {
  let from = 0;
  for (;;) {
    const i = text.indexOf(stem, from);
    if (i < 0) return -1;
    from = i + 1;
    const before = i === 0 ? " " : (text[i - 1] ?? " ");
    if (/[\p{L}\p{N}]/u.test(before)) continue;
    if (stem.length > STRICT) return i;
    // «поп» is not «попробуй», «эмо» is not «эмоции», «реп» is not «репост».
    const rest = /^[\p{L}]*/u.exec(text.slice(i + stem.length))?.[0] ?? "";
    if (ENDINGS.test(rest)) return i;
  }
}

/** The genres a request names, and whether it wants them, only them, or none of them. */
export function genresIn(raw: string): GenreReading {
  const text = clean(raw);
  const genres: string[] = [];
  const avoid: string[] = [];
  for (const genre of all()) {
    let place = -1;
    for (const stem of genre.stems) {
      place = at(text, stem);
      if (place >= 0) break;
    }
    if (place < 0) continue;
    // «без техно», «no techno», «не надо техно»: left out, not wanted.
    const before = text.slice(Math.max(0, place - 12), place);
    const list = /(?:^|\s)(?:без|кроме|no|without|not|не надо|не)\s+$/u.test(before)
      ? avoid
      : genres;
    if (!list.includes(genre.tag)) list.push(genre.tag);
  }
  const only = genres.length > 0 && /(?:^|\s)(?:только|only|just)(?:\s|$)/u.test(text);
  return { genres, avoid, only };
}
