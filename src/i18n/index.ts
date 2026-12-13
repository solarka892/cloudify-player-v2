import { isMobileApp } from "@/api/app";
import { ai } from "@/i18n/ai";
import { artist } from "@/i18n/artist";
import { assistant } from "@/i18n/assistant";
import { words as be } from "@/i18n/be";
import { phone as bePhone } from "@/i18n/be/phone";
import { command } from "@/i18n/command";
import { common } from "@/i18n/common";
import { connect } from "@/i18n/connect";
import { words as de } from "@/i18n/de";
import { phone as dePhone } from "@/i18n/de/phone";
import { diary } from "@/i18n/diary";
import { downloads } from "@/i18n/downloads";
import { words as es } from "@/i18n/es";
import { phone as esPhone } from "@/i18n/es/phone";
import { words as fr } from "@/i18n/fr";
import { phone as frPhone } from "@/i18n/fr/phone";
import { fullscreen } from "@/i18n/fullscreen";
import { genres } from "@/i18n/genres";
import { home } from "@/i18n/home";
import { inbox } from "@/i18n/inbox";
import { type Lang, useLang } from "@/i18n/lang";
import { later } from "@/i18n/later";
import { library } from "@/i18n/library";
import { local } from "@/i18n/local";
import { lyrics } from "@/i18n/lyrics";
import { names } from "@/i18n/names";
import { localeOf } from "@/i18n/numbers";
import { type PhoneWords, phone } from "@/i18n/phone";
import { player } from "@/i18n/player";
import { playlists } from "@/i18n/playlists";
import { problems } from "@/i18n/problems";
import { search } from "@/i18n/search";
import { selection } from "@/i18n/selection";
import { session } from "@/i18n/session";
import { settings } from "@/i18n/settings";
import { shell } from "@/i18n/shell";
import { social } from "@/i18n/social";
import { sound } from "@/i18n/sound";
import { storage } from "@/i18n/storage";
import { sync } from "@/i18n/sync";
import { track } from "@/i18n/track";
import { ui } from "@/i18n/ui";
import { words as uk } from "@/i18n/uk";
import { phone as ukPhone } from "@/i18n/uk/phone";

// The interface's words. Each part of the app has its own area (one file
// here, every language side by side); `useT()` gives a component the words
// in the chosen language and draws it again when the language changes;
// `tr()` gives them to code outside components, as they are at that moment.
//
//   const t = useT();
//   <button aria-label={t.shell.keys}>…
//   tr().common.tracks(12) // «12 треков» / "12 tracks"

const AREAS = {
  common,
  shell,
  ui,
  problems,
  session,
  storage,
  sync,
  settings,
  social,
  player,
  sound,
  lyrics,
  fullscreen,
  downloads,
  library,
  later,
  local,
  playlists,
  names,
  selection,
  home,
  diary,
  inbox,
  track,
  artist,
  command,
  search,
  genres,
  ai,
  assistant,
  connect,
};

type Areas = typeof AREAS;
export type Words = { [K in keyof Areas]: Areas[K]["ru"] };

/** The languages that live in a folder of their own, each one `Words` whole. */
const FOLDERS: Record<Exclude<Lang, "ru" | "en">, Words> = { uk, be, de, es, fr };

/** Any part of `Words`, for the phone's words laid over them. */
type Over<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { [K in keyof T]?: Over<T[K]> }
    : T;

/** The phone's words in every language; each must fit the words it is laid over. */
const PHONE: Record<Lang, PhoneWords & Over<Words>> = {
  ru: phone.ru,
  en: phone.en,
  uk: ukPhone,
  be: bePhone,
  de: dePhone,
  es: esPhone,
  fr: frPhone,
};

/** `over`'s words in place of `base`'s, key by key. */
function lay<T>(base: T, over: unknown): T {
  if (typeof over !== "object" || over === null) return over as T;
  const out = { ...base } as Record<string, unknown>;
  for (const [key, value] of Object.entries(over)) out[key] = lay(out[key], value);
  return out as T;
}

const built = new Map<string, Words>();

/**
 * Every area's words in one language (built once per language). The phone
 * app says «this device» where a computer says «this computer» (`phone.ts`);
 * `onPhone` is for the tests.
 */
export function wordsIn(lang: Lang, onPhone = isMobileApp()): Words {
  const key = `${lang}${onPhone ? ":phone" : ""}`;
  let words = built.get(key);
  if (!words) {
    words =
      lang !== "ru" && lang !== "en"
        ? FOLDERS[lang]
        : (Object.fromEntries(
            Object.entries(AREAS).map(([name, area]) => [name, area[lang]]),
          ) as Words);
    if (onPhone) words = lay(words, PHONE[lang]);
    built.set(key, words);
  }
  return words;
}

/** The words in the chosen language; the component draws again when it changes. */
export function useT(): Words {
  return wordsIn(useLang((s) => s.lang));
}

/** The words in the chosen language, for code outside components. */
export function tr(): Words {
  return wordsIn(useLang.getState().lang);
}

/** The chosen language's locale, for `Intl` and `toLocale…`: `ru-RU` or `en-US`. */
export function locale(): string {
  return localeOf(useLang.getState().lang);
}
