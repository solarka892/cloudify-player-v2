import { afterEach, describe, expect, it } from "vitest";
import { agoWords, byDay, clock, dayTitle, groupTitle } from "@/features/inbox/days";
import { useLang } from "@/i18n/lang";

afterEach(() => useLang.setState({ lang: "ru" }));

/** An ISO time at a moment on this computer's clock (November is month 10). */
const at = (day: number, hour: number, minute = 0, month = 10, year = 2026) =>
  new Date(year, month, day, hour, minute).toISOString();
const NOW = new Date(2026, 10, 12, 15, 0);

describe("days of the inbox", () => {
  it("are named today, yesterday, then by date", () => {
    expect(dayTitle("2026-11-12", NOW)).toBe("Сегодня");
    expect(dayTitle("2026-11-11", NOW)).toBe("Вчера");
    expect(dayTitle("2026-11-04", NOW)).toBe("4 ноября");
    expect(dayTitle("2025-12-31", NOW)).toBe("31 декабря 2025");
    // Yesterday across a month's edge.
    expect(dayTitle("2026-10-31", new Date(2026, 10, 1, 9))).toBe("Вчера");
  });

  it("are named in English too", () => {
    useLang.setState({ lang: "en" });
    expect(dayTitle("2026-11-12", NOW)).toBe("Today");
    expect(dayTitle("2026-11-04", NOW)).toBe("November 4");
    expect(groupTitle("", NOW)).toBe("No date");
    expect(agoWords(at(12, 14, 55), NOW)).toBe("5 min ago");
  });

  it("group newest first, with what has no date last", () => {
    const items = [
      { id: "old", at: at(4, 12) },
      { id: "undated", at: null },
      { id: "now", at: at(12, 14, 58) },
      { id: "night", at: at(11, 23, 50) },
      { id: "morning", at: at(12, 8) },
      { id: "garbled", at: "not a time" },
    ];
    const groups = byDay(items, (item) => item.at);
    expect(groups.map((g) => [groupTitle(g.key, NOW), g.items.map((i) => i.id)])).toEqual([
      ["Сегодня", ["now", "morning"]],
      ["Вчера", ["night"]],
      ["4 ноября", ["old"]],
      ["Без даты", ["undated", "garbled"]],
    ]);
  });

  it("say how long ago, then the clock under a day's title", () => {
    expect(agoWords(at(12, 14, 59, 10), new Date(2026, 10, 12, 14, 59, 30))).toBe("только что");
    expect(agoWords(at(12, 14, 55), NOW)).toBe("5 мин назад");
    expect(agoWords(at(12, 11, 40), NOW)).toBe("3 ч назад");
    expect(agoWords(at(11, 21, 40), NOW)).toBe("17 ч назад");
    expect(agoWords(at(10, 21, 40), NOW)).toBe("21:40");
    expect(agoWords(null, NOW)).toBe("");
    expect(clock(at(4, 9, 5))).toBe("09:05");
  });
});
