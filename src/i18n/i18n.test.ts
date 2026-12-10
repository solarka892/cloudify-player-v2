import { afterEach, describe, expect, it } from "vitest";
import { tr, wordsIn } from "@/i18n";
import { LANGS, pickLang, useLang } from "@/i18n/lang";
import { enPlural, frPlural, ruPlural } from "@/i18n/plural";
import { formatBytes, formatCount, formatLength, relativeDay, shortDate } from "@/ui/format";

afterEach(() => useLang.setState({ lang: "ru" }));

describe("languages", () => {
  it("speaks the system's first language when it can, else Russian when listed, else English", () => {
    expect(pickLang(["ru-RU", "en-US"])).toBe("ru");
    expect(pickLang(["en-GB", "en-BY", "ru-BY"])).toBe("ru");
    expect(pickLang(["de-DE", "en-GB"])).toBe("de");
    expect(pickLang(["uk-UA", "ru-RU"])).toBe("uk");
    expect(pickLang(["be-BY", "ru-RU"])).toBe("be");
    expect(pickLang(["es-MX"])).toBe("es");
    expect(pickLang(["fr-CA"])).toBe("fr");
    expect(pickLang(["en-US", "de-DE"])).toBe("en");
    expect(pickLang(["ja-JP"])).toBe("en");
    expect(pickLang([])).toBe("en");
  });

  it("has every word in every language", () => {
    const shape = (value: unknown): unknown =>
      typeof value === "object" && value !== null && !Array.isArray(value)
        ? Object.fromEntries(
            Object.entries(value)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, inner]) => [key, shape(inner)]),
          )
        : typeof value;
    for (const { id } of LANGS) expect(shape(wordsIn(id))).toEqual(shape(wordsIn("ru")));
  });

  it("on a phone, changes only words, and says «device» where the phone's words do", () => {
    const shape = (value: unknown): unknown =>
      typeof value === "object" && value !== null
        ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]))
        : typeof value;
    for (const { id } of LANGS) expect(shape(wordsIn(id, true))).toEqual(shape(wordsIn(id, false)));
    expect(wordsIn("ru", true).local.empty).not.toMatch(/компьютер|перетащи/);
    expect(wordsIn("ru", false).local.empty).toMatch(/компьютер/);
    expect(wordsIn("en", true).sync.thisDevice).toBe("This device");
    expect(wordsIn("en", true).downloads.view.savedCount(2, "5 MB")).toBe(
      "2 tracks · 5 MB · only on this device",
    );
  });

  it("has no Russian left in the other languages' words", () => {
    const strings = (value: unknown): string[] =>
      typeof value === "string"
        ? [value]
        : typeof value === "object" && value !== null
          ? Object.values(value).flatMap(strings)
          : [];
    for (const id of ["en", "de", "es", "fr"] as const) {
      expect(strings(wordsIn(id)).filter((text) => /[А-Яа-яЁё]/.test(text))).toEqual([]);
    }
    // Belarusian writes no и, щ or ъ: one of them is a Russian word nobody translated.
    expect(strings(wordsIn("be")).filter((text) => /[ИЩЪищъ]/.test(text))).toEqual([]);
  });

  it("writes Belarusian numbers and plurals", () => {
    useLang.setState({ lang: "be" });
    expect(tr().common.tracks(1)).toBe("1 трэк");
    expect(tr().common.tracks(3)).toBe("3 трэкі");
    expect(tr().common.tracks(12)).toBe("12 трэкаў");
    expect(tr().common.tracks(21)).toBe("21 трэк");
  });

  it("switches what tr() says", () => {
    expect(tr().common.tracks(5)).toBe("5 треков");
    useLang.setState({ lang: "en" });
    expect(tr().common.tracks(1)).toBe("1 track");
    expect(tr().common.tracks(1312)).toBe("1,312 tracks");
  });

  it("writes plurals each language's way", () => {
    expect(ruPlural(21, ["трек", "трека", "треков"])).toBe("трек");
    expect(ruPlural(12, ["трек", "трека", "треков"])).toBe("треков");
    expect(enPlural(0, ["track", "tracks"])).toBe("tracks");
    expect(frPlural(0, ["piste", "pistes"])).toBe("piste");
    expect(frPlural(2, ["piste", "pistes"])).toBe("pistes");
  });

  it("formats numbers, sizes and dates in English", () => {
    useLang.setState({ lang: "en" });
    const now = new Date(2026, 10, 3, 18, 0);
    expect(formatCount(1312)).toBe("1,312");
    expect(formatBytes(1.24 * 1024 ** 3)).toBe("1.2 GB");
    expect(formatLength(87 * 3_600_000 + 12 * 60_000)).toBe("87 h 12 min");
    expect(relativeDay(new Date(2026, 10, 2, 23, 0).toISOString(), now)).toBe("yesterday");
    expect(relativeDay(new Date(2026, 9, 31, 12, 0).toISOString(), now)).toBe("3 days ago");
    expect(relativeDay(new Date(2026, 9, 12, 12, 0).toISOString(), now)).toBe("October 12");
    expect(shortDate(new Date(2025, 9, 12, 12, 0).toISOString(), now)).toBe("Oct 12, 2025");
  });
});
