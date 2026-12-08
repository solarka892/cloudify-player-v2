import { afterEach, describe, expect, it } from "vitest";
import type { Track } from "@/api/types";
import { wayOf } from "@/features/library/Stage";
import { type Month, monthAt, monthLabel, monthsOf, stepTo } from "@/features/library/TimeHandle";
import { keyOf, onEdges } from "@/features/player/hotkeys";
import { useLang } from "@/i18n/lang";

const tracks = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }) as Track);

// Likes newest first: two in November 2026, one in October, none dated, then
// two in January 2025 and one in December 2024.
const dates: Record<number, string | null> = {
  1: "2026-11-04T10:00:00",
  2: "2026-11-01T10:00:00",
  3: "2026-10-12T10:00:00",
  4: null,
  5: "2025-01-20T10:00:00",
  6: "2025-01-02T10:00:00",
  7: "2024-12-31T10:00:00",
};
const list = tracks(7);
const months = monthsOf(list, (track) => dates[track.id] ?? null);
const label = (month: Month | null) => (month ? monthLabel(month) : null);

afterEach(() => useLang.setState({ lang: "ru" }));

describe("the months of a list", () => {
  it("name a month the way the handle shows it, in the chosen language", () => {
    expect(monthLabel({ year: 2024, month: 2 })).toBe("Март 2024");
    expect(monthLabel({ year: 2026, month: 10 })).toBe("Ноябрь 2026");
    useLang.setState({ lang: "en" });
    expect(monthLabel({ year: 2024, month: 2 })).toBe("March 2024");
  });

  it("begin where the list first reaches them", () => {
    expect(months).toEqual([
      { index: 0, year: 2026, month: 10 },
      { index: 2, year: 2026, month: 9 },
      { index: 4, year: 2025, month: 0 },
      { index: 6, year: 2024, month: 11 },
    ]);
  });

  it("say which month a track is in; an undated one keeps the month before it", () => {
    expect(label(monthAt(months, 0))).toBe("Ноябрь 2026");
    expect(label(monthAt(months, 1))).toBe("Ноябрь 2026");
    expect(label(monthAt(months, 3))).toBe("Октябрь 2026");
    expect(label(monthAt(months, 6))).toBe("Декабрь 2024");
    expect(monthAt([], 3)).toBeNull();
  });
});

describe("the handle's keys", () => {
  it("go a month at a time, up first to where this month begins", () => {
    expect(stepTo(months, 0, "ArrowDown")).toBe(2);
    expect(stepTo(months, 6, "ArrowDown")).toBe("end");
    expect(stepTo(months, 5, "ArrowUp")).toBe(4);
    expect(stepTo(months, 4, "ArrowUp")).toBe(2);
    expect(stepTo(months, 1, "ArrowUp")).toBe(0);
    expect(stepTo(months, 0, "ArrowUp")).toBe("top");
  });

  it("go a year at a time with Page Up and Page Down", () => {
    expect(stepTo(months, 1, "PageDown")).toBe(4);
    expect(stepTo(months, 4, "PageDown")).toBe(6);
    expect(stepTo(months, 6, "PageDown")).toBe("end");
    expect(stepTo(months, 6, "PageUp")).toBe(4);
    expect(stepTo(months, 4, "PageUp")).toBe("top");
  });

  it("go to the ends with Home and End, and leave every other key alone", () => {
    expect(stepTo(months, 3, "Home")).toBe("top");
    expect(stepTo(months, 3, "End")).toBe("end");
    expect(stepTo(months, 3, "KeyA")).toBeNull();
  });
});

describe("the way to the far end", () => {
  it("is there only on a page four screens long, toward the further end", () => {
    expect(wayOf(0, 3000, 800)).toBeNull();
    expect(wayOf(0, 3200, 800)).toBe("down");
    expect(wayOf(1300, 3200, 800)).toBe("up");
  });

  it("is Home and End on the keyboard (fn + ← / → on a Mac), only where the round is", () => {
    const press = (code: string, extra: Partial<KeyboardEvent> = {}) =>
      ({
        code,
        key: code,
        shiftKey: false,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        ...extra,
      }) as KeyboardEvent;
    expect(keyOf(press("Home"))).toBe("edges");
    expect(keyOf(press("End"))).toBe("edges");
    expect(keyOf(press("Home", { shiftKey: true }))).toBeNull();
    expect(keyOf(press("End", { metaKey: true }))).toBeNull();

    const went: string[] = [];
    const off = onEdges((to) => {
      went.push(to);
      return true;
    });
    off();
    expect(went).toEqual([]);
  });
});
