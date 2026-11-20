import { afterEach, describe, expect, it } from "vitest";
import { tr, wordsIn } from "@/i18n";
import { pickLang, useLang } from "@/i18n/lang";
import { enPlural, ruPlural } from "@/i18n/plural";
import { formatBytes, formatCount, formatLength, relativeDay, shortDate } from "@/ui/format";

afterEach(() => useLang.setState({ lang: "ru" }));

describe("languages", () => {
  it("speaks Russian whenever the system lists it, else English", () => {
    expect(pickLang(["ru-RU", "en-US"])).toBe("ru");
    expect(pickLang(["en-GB", "en-BY", "ru-BY"])).toBe("ru");
    expect(pickLang(["de-DE", "en-GB"])).toBe("en");
    expect(pickLang(["fr-FR"])).toBe("en");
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
    expect(shape(wordsIn("en"))).toEqual(shape(wordsIn("ru")));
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
