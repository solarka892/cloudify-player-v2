import { aiWords, PLAYING, type WordsIntent } from "@/api/ai";
import { aiReady, ensureAi } from "@/features/ai/store";
import type { Activity } from "@/features/selection/context";
import { NOVELTY_STEPS } from "@/features/selection/engine";
import type { Words } from "@/i18n";

// «Подборка по словам»: «что-то грустное под дождь» becomes the selection's
// own controls — the two mood sliders, what you are doing, the familiar ↔
// new balance — and the selection's ordinary code picks the tracks. Simple
// words are read by the rules below, with no model and no network; a model,
// when one is set up and allowed, reads anything else. A model's answer that
// does not fit is dropped and the rules' reading stands.

/** Word beginnings and what they move. Matched at the start of a word, so «снова» is not «новое». */
const STEMS: readonly {
  stems: readonly string[];
  hard?: number;
  dark?: number;
  newness?: number;
}[] = [
  {
    stems: [
      "спокой",
      "тих",
      "расслаб",
      "чил",
      "мягк",
      "нежн",
      "уют",
      "медлен",
      "лоуфай",
      "calm",
      "quiet",
      "relax",
      "chill",
      "soft",
      "slow",
      "cozy",
      "lofi",
      "lo-fi",
      "mellow",
    ],
    hard: -0.6,
  },
  {
    stems: [
      "жестк",
      "бодр",
      "энерг",
      "громк",
      "качал",
      "драйв",
      "агрессив",
      "тяжел",
      "быстр",
      "танц",
      "вечерин",
      "туса",
      "hard",
      "energ",
      "upbeat",
      "pump",
      "aggress",
      "heavy",
      "fast",
      "danc",
      "party",
      "loud",
      "hype",
    ],
    hard: 0.6,
  },
  {
    stems: [
      "грус",
      "печал",
      "тоск",
      "мрач",
      "темн",
      "дожд",
      "осен",
      "меланхол",
      "одинок",
      "депрес",
      "плак",
      "sad",
      "dark",
      "gloom",
      "rain",
      "autumn",
      "melanchol",
      "lonely",
      "depress",
      "cry",
    ],
    dark: 0.6,
  },
  {
    stems: [
      "весел",
      "радост",
      "светл",
      "солн",
      "позитив",
      "лето",
      "летн",
      "счаст",
      "happy",
      "bright",
      "sunny",
      "sun",
      "cheer",
      "joy",
      "summer",
      "positive",
    ],
    dark: -0.6,
  },
  // «Вруби что-нибудь»: no mood, but plainly music — the selection plays as it is.
  { stems: ["вруб", "включ", "постав", "сыграй", "музык", "play", "music"] },
  // Situations, not moods: what a friend would hear in them.
  {
    // A breakup: sad and quiet.
    stems: [
      "расста",
      "разош",
      "бросил",
      "бросила",
      "разбит",
      "разлук",
      "бывш",
      "скучаю",
      "тошно",
      "плохо",
      "breakup",
      "broke",
      "heartbr",
      "dumped",
      "miss",
    ],
    dark: 0.8,
    hard: -0.3,
  },
  {
    // Angry: loud and dark.
    stems: ["зл", "бесит", "бешен", "ярост", "angry", "mad", "rage", "furious"],
    hard: 0.7,
    dark: 0.4,
  },
  {
    // Tired, late at night: calm.
    stems: ["устал", "ночь", "ночн", "засып", "tired", "night", "late"],
    hard: -0.5,
    dark: 0.2,
  },
  {
    // In love: warm and light.
    stems: ["влюб", "свидан", "романт", "love", "date", "romant", "crush"],
    hard: -0.2,
    dark: -0.4,
  },
  {
    // A workout: hard.
    stems: ["трениров", "спортзал", "зал", "качат", "workout", "gym", "train"],
    hard: 0.8,
  },
  {
    stems: ["нов", "незнаком", "свеж", "открыт", "new", "discover", "fresh", "unfamiliar"],
    newness: 0.7,
  },
  {
    stems: [
      "любим",
      "знаком",
      "привыч",
      "старое",
      "старые",
      "favo",
      "familiar",
      "classic",
      "known",
    ],
    newness: -0.7,
  },
];

const ACTIVITY_STEMS: readonly { activity: Activity; stems: readonly string[] }[] = [
  {
    activity: "sleep",
    stems: ["сон", "спат", "засып", "усну", "засну", "sleep", "asleep", "bedtime", "nap"],
  },
  { activity: "running", stems: ["бег", "пробеж", "run", "jog"] },
  {
    activity: "reading",
    stems: ["чтен", "чита", "книг", "read", "book"],
  },
  {
    activity: "road",
    stems: [
      "дорог",
      "машин",
      "поезд",
      "путешеств",
      "поездк",
      "drive",
      "driving",
      "road",
      "trip",
      "travel",
    ],
  },
  {
    activity: "work",
    stems: [
      "работ",
      "учеб",
      "уроки",
      "домашк",
      "код",
      "программ",
      "концентр",
      "фокус",
      "work",
      "study",
      "studying",
      "coding",
      "code",
      "focus",
      "homework",
    ],
  },
];

const STRONGER = [
  "очень",
  "совсем",
  "сильно",
  "максимально",
  "very",
  "really",
  "super",
  "extremely",
];

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll("ё", "е")
    .split(/[^\p{L}\p{N}-]+/u)
    .filter(Boolean);
}

const clamp = (value: number) => Math.max(-1, Math.min(1, Math.round(value * 10) / 10));

/** «Похожее на X», «в духе X», «like X»: the name after it, as written. */
const LIKE = /(?:похож\p{L}*\s+на|в духе|similar to|like)\s+(.+)$/iu;
/** «Похожее на это» is the playing track. */
const THIS = /^(?:это\p{L}*|this(?: one| track| song)?|что играет|what'?s playing)$/iu;
/** Plain presses, said in a few words. */
const PRESSES: readonly { re: RegExp; set: Partial<WordsIntent> }[] = [
  { re: /больше такого|ещё такого|еще такого|more like this|more of this/iu, set: { more: true } },
  {
    re: /(?:^|[\s,.!])(?:не то|не моё|не мое|not this|not my thing)(?:$|[\s,.!])/iu,
    set: { less: true },
  },
  {
    re: /без этого (?:артиста|исполнителя)|(?:without|no more of|not) this artist/iu,
    set: { hideArtist: PLAYING },
  },
  { re: /без этого жанра|(?:without|no more of|not) this genre/iu, set: { hideGenre: PLAYING } },
  { re: /сбрось|сбросить|начн\p{L}* заново|reset|start over/iu, set: { reset: true } },
];

/** What the rules read in the words: the same shape a model answers with. */
export function ruleIntent(text: string): WordsIntent {
  const steer: Partial<WordsIntent> = {};
  let rest = text;
  const like = text.match(LIKE);
  if (like?.[1]) {
    const name = like[1].trim().replace(/[.!?]+$/u, "");
    steer.like = THIS.test(name) ? PLAYING : name;
    // The name is not a mood: «похожее на Sunny» is not a sunny request.
    rest = text.slice(0, like.index);
  }
  for (const press of PRESSES) if (press.re.test(text)) Object.assign(steer, press.set);
  const said = words(rest);
  const has = (stems: readonly string[]) =>
    said.some((word) => stems.some((stem) => word.startsWith(stem.trim())));
  const boost = said.some((word) => STRONGER.includes(word)) ? 1.5 : 1;
  let hard = 0;
  let dark = 0;
  let newness: number | null = null;
  let understood = Object.keys(steer).length > 0;
  for (const rule of STEMS) {
    if (!has(rule.stems)) continue;
    understood = true;
    hard += (rule.hard ?? 0) * boost;
    dark += (rule.dark ?? 0) * boost;
    if (rule.newness !== undefined) newness = (newness ?? 0) + rule.newness;
  }
  const activity = ACTIVITY_STEMS.find((rule) => has(rule.stems))?.activity ?? null;
  if (activity) understood = true;
  return {
    hard: clamp(hard),
    dark: clamp(dark),
    activity,
    newness: newness === null ? null : clamp(newness),
    ...steer,
    understood,
  };
}

/** A model's answer the app can use: understood, in range. */
export function usable(intent: WordsIntent): boolean {
  const unit = (n: number) => Number.isFinite(n) && n >= -1 && n <= 1;
  return (
    intent.understood &&
    unit(intent.hard) &&
    unit(intent.dark) &&
    (intent.newness === null || unit(intent.newness))
  );
}

export interface Reading {
  intent: WordsIntent;
  /** Who read it: the model, or the rules (no model, not allowed, or a bad answer). */
  by: "model" | "rules";
}

/** The words read by the model when it may, else by the rules. */
export async function interpret(text: string): Promise<Reading> {
  const rules = ruleIntent(text);
  const view = await ensureAi();
  if (aiReady(view, "words")) {
    try {
      const answer = await aiWords(text);
      if (answer.status === "ok" && usable(answer.value)) {
        return {
          intent: {
            ...answer.value,
            hard: clamp(answer.value.hard),
            dark: clamp(answer.value.dark),
          },
          by: "model",
        };
      }
    } catch {
      // The rules' reading stands.
    }
  }
  return { intent: rules, by: "rules" };
}

/** The balance stop for a newness of −1 … +1. */
export function balanceFor(newness: number): number {
  return Math.round(((newness + 1) / 2) * NOVELTY_STEPS);
}

/** How a reading is said: «темнее · спокойнее · чтение · больше нового». */
export function intentParts(intent: WordsIntent, t: Words): string[] {
  const moment = t.selection.moment;
  const degree = (value: number) =>
    Math.abs(value) < 0.35 ? "slight" : Math.abs(value) > 0.75 ? "much" : "plain";
  const parts: string[] = [];
  if (intent.dark !== 0)
    parts.push(
      moment.degree(moment.shifts[intent.dark > 0 ? "darker" : "lighter"], degree(intent.dark)),
    );
  if (intent.hard !== 0)
    parts.push(
      moment.degree(moment.shifts[intent.hard > 0 ? "harder" : "calmer"], degree(intent.hard)),
    );
  if (intent.activity) parts.push(moment.activities[intent.activity].toLowerCase());
  if (intent.newness !== null && intent.newness !== 0)
    parts.push(intent.newness > 0 ? t.ai.words.newer : t.ai.words.familiar);
  return parts;
}
