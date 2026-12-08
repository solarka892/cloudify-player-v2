import { create } from "zustand";
import { crossFade } from "@/ui/transition";

// The interface's language. Chosen in «Настройки» → «Внешний вид» → «Язык»;
// until then the system's first language when the app speaks it, else Russian
// whenever the system lists Russian among its languages (the app was written
// in it, and many keep their computer in English while reading Russian
// first), else English. Switching takes effect at once: every part that shows
// words reads them through `useT()` and draws again.

export type Lang = "ru" | "en" | "uk" | "be" | "de" | "es" | "fr";

/** Each language by its own name: these are never translated. */
export const LANGS: readonly { id: Lang; name: string; short: string }[] = [
  { id: "ru", name: "Русский", short: "RU" },
  { id: "en", name: "English", short: "EN" },
  { id: "uk", name: "Українська", short: "UK" },
  { id: "be", name: "Беларуская", short: "BE" },
  { id: "de", name: "Deutsch", short: "DE" },
  { id: "es", name: "Español", short: "ES" },
  { id: "fr", name: "Français", short: "FR" },
];

const KEY = "cloudify.lang";

const base = (tag: string) => tag.toLowerCase().split("-")[0];
const isLang = (id: string | null | undefined): id is Lang => LANGS.some((one) => one.id === id);

/**
 * The system's first language when the app speaks it; otherwise Russian when
 * the system lists it at all (many keep their computer in English while
 * reading Russian first); otherwise English.
 */
export function pickLang(wanted: readonly string[]): Lang {
  const first = wanted[0] ? base(wanted[0]) : null;
  if (first !== "en" && isLang(first)) return first;
  return wanted.some((tag) => base(tag) === "ru") ? "ru" : "en";
}

function read(): Lang {
  try {
    const kept = localStorage.getItem(KEY);
    if (isLang(kept)) return kept;
  } catch {
    // No storage: ask the system.
  }
  if (typeof navigator === "undefined") return "en";
  return pickLang(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

export const useLang = create<{ lang: Lang; setLang: (lang: Lang) => void }>()((set) => ({
  lang: read(),
  setLang: (lang) => {
    // The words change under a cross-fade where the window can do one.
    if (typeof document !== "undefined" && "startViewTransition" in document) {
      crossFade(() => set({ lang }));
    } else {
      set({ lang });
    }
    if (typeof document !== "undefined") document.documentElement.lang = lang;
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      // Storage unavailable: it holds for this run.
    }
  },
}));

/** Called once before the first render. */
export function startLang() {
  document.documentElement.lang = useLang.getState().lang;
}
