import { describe, expect, it } from "vitest";
import { placeKey } from "@/app/history";
import { DEFAULT_PREFS, sanePrefs } from "@/features/settings/prefs";
import { SETTINGS_SECTIONS, sectionById } from "@/features/settings/sections";
import { wordsIn } from "@/i18n";

describe("settings", () => {
  it("reads back only what makes sense, and the rest as at the first start", () => {
    expect(sanePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(sanePrefs({ motion: "fast", pageLight: 3, globalKeys: "no" })).toEqual(DEFAULT_PREFS);
    expect(
      sanePrefs({ motion: "reduce", pageLight: "soft", intoSelection: false, globalKeys: false }),
    ).toEqual({
      ...DEFAULT_PREFS,
      motion: "reduce",
      pageLight: "soft",
      intoSelection: false,
      globalKeys: false,
    });
  });

  it("gives every section a name in every language and its own id", () => {
    const ids = SETTINGS_SECTIONS.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const section of SETTINGS_SECTIONS) {
      expect(section.title(wordsIn("ru"))).not.toBe("");
      expect(section.title(wordsIn("en"))).not.toBe("");
    }
    // A section that is gone (an old step back) opens the first one.
    expect(sectionById("nowhere").id).toBe(SETTINGS_SECTIONS[0]?.id);
  });

  it("is one step of the history per section", () => {
    const place = (settings: string, tab: "settings" | "home" = "settings") => ({
      tab,
      library: { kind: "section" as const, section: "all" as const },
      settings,
      search: { query: null, category: "all" as const, filters: {}, opened: null },
    });
    expect(placeKey(place("look"))).not.toBe(placeKey(place("sound")));
    // Elsewhere the section kept for the settings is not a step of its own.
    expect(placeKey(place("look", "home"))).toBe(placeKey(place("sound", "home")));
  });
});
