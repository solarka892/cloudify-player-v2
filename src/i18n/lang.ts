import { create } from "zustand";
import { crossFade } from "@/ui/transition";

// The interface's language. Chosen in the account menu («Язык»); until then
// Russian whenever the system lists Russian among its languages (the app was
// written in it, and many keep their computer in English while reading
// Russian first), else English. Switching takes effect at once: every part
// that shows words reads them through `useT()` and draws again.

export type Lang = "ru" | "en";

/** Each language by its own name: these are never translated. */
export const LANGS: readonly { id: Lang; name: string; short: string }[] = [
  { id: "ru", name: "Русский", short: "RU" },
  { id: "en", name: "English", short: "EN" },
];

const KEY = "cloudify.lang";

/** Russian when the system lists it at all; English otherwise. */
export function pickLang(wanted: readonly string[]): Lang {
  return wanted.some((tag) => tag.toLowerCase().split("-")[0] === "ru") ? "ru" : "en";
}

function read(): Lang {
  try {
    const kept = localStorage.getItem(KEY);
    if (kept === "ru" || kept === "en") return kept;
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
