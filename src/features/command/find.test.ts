import { describe, expect, it } from "vitest";
import {
  emptyLines,
  lines,
  numbered,
  type Row,
  recency,
  toEntry,
  withOnline,
} from "@/features/command/find";
import { remembered } from "@/features/command/store";

const row = (id: string, kind: Row["kind"], title: string, extra: Partial<Row> = {}): Row => ({
  id,
  kind,
  title,
  run: () => {},
  ...extra,
});

const ids = (found: ReturnType<typeof lines>) =>
  found.groups.map((g) => [g.id, g.rows.map((r) => r.row.id)]);

describe("numbered", () => {
  it("reads a volume", () => {
    expect(numbered("громкость 30")).toEqual({ kind: "volume", percent: 30 });
    expect(numbered("Звук 5")).toEqual({ kind: "volume", percent: 5 });
    expect(numbered("30 %")).toEqual({ kind: "volume", percent: 30 });
    expect(numbered("громкость 300")).toEqual({ kind: "volume", percent: 100 });
  });

  it("reads a place in the track", () => {
    expect(numbered("1:30")).toEqual({ kind: "seek", seconds: 90, clock: "1:30" });
    expect(numbered("на 0:05")).toEqual({ kind: "seek", seconds: 5, clock: "0:05" });
  });

  it("leaves other numbers alone", () => {
    expect(numbered("30")).toBeNull();
    expect(numbered("1:75")).toBeNull();
    expect(numbered("громкость")).toBeNull();
  });
});

describe("lines", () => {
  const commands = [
    row("shuffle-likes", "command", "Перемешать лайки"),
    row("radio", "command", "Радио по треку «Клубника»", { weight: 0.85 }),
    row("tab:diary", "place", "Дневник"),
  ];
  const tracks = Array.from({ length: 30 }, (_, i) =>
    row(`track:${i}`, "track", `Клубника (version ${i})`, { artist: "pyrokinesis" }),
  );
  const entries = [...commands, ...tracks].map(toEntry);
  const find = (text: string, first: Row[] = []) => lines({ text, entries, first, boost: () => 0 });

  it("puts the likeliest meaning first", () => {
    expect(find("перемеш").groups[0]?.id).toBe("command");
    expect(find("клубника").groups[0]?.id).toBe("track");
    expect(find("дневн").groups[0]?.id).toBe("place");
  });

  it("never lets many versions of one song push a command out", () => {
    const found = find("клубника");
    expect(found.groups.find((g) => g.id === "track")?.rows).toHaveLength(6);
    expect(found.groups.find((g) => g.id === "command")?.rows.map((r) => r.row.id)).toEqual([
      "radio",
    ]);
  });

  it("leads with a number's own command", () => {
    const volume = row("number:volume", "command", "Громкость 30 %");
    const found = find("громкость 30", [volume]);
    expect(found.rows[0]?.row.id).toBe("number:volume");
  });

  it("walks the rows in the order shown", () => {
    const found = find("клубника");
    expect(found.rows.map((r) => r.row.id)).toEqual(
      found.groups.flatMap((g) => g.rows.map((r) => r.row.id)),
    );
  });

  it("says which layout it read", () => {
    expect(find("lytdybr").layout).toBe("дневник");
    expect(ids(find("lytdybr"))).toEqual([["place", ["tab:diary"]]]);
  });
});

describe("withOnline", () => {
  it("puts SoundCloud's answers last, under what is yours", () => {
    const entries = [row("shuffle-likes", "command", "Перемешать лайки")].map(toEntry);
    const found = withOnline(lines({ text: "перемеш", entries, boost: () => 0 }), [
      row("search", "online", "Искать «перемеш» на SoundCloud"),
    ]);
    expect(found.groups.map((g) => g.id)).toEqual(["command", "online"]);
    expect(found.rows.at(-1)?.row.id).toBe("search");
  });
});

describe("emptyLines", () => {
  it("offers what was run lately, then what fits now, each once", () => {
    const pause = row("toggle", "command", "Пауза");
    const next = row("next", "command", "Следующий трек");
    const found = emptyLines({ recent: [pause], now: [pause, next], searches: [] });
    expect(found.empty).toBe(true);
    expect(found.groups.map((g) => [g.id, g.rows.map((r) => r.row.id)])).toEqual([
      ["recent", ["toggle"]],
      ["now", ["next"]],
    ]);
  });
});

describe("recency", () => {
  const now = Date.UTC(2026, 10, 5);
  it("weighs a run by how lately it was", () => {
    const ran = [
      { id: "toggle", at: now },
      { id: "next", at: now - 3 * 86_400_000 },
    ];
    expect(recency(ran, "toggle", now)).toBe(12);
    expect(recency(ran, "next", now)).toBeCloseTo(6);
    expect(recency(ran, "shuffle", now)).toBe(0);
  });
});

describe("remembered", () => {
  it("keeps a run once, newest first, at most twelve", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, at: i }));
    const after = remembered(many, "r5", 100);
    expect(after[0]).toEqual({ id: "r5", at: 100 });
    expect(after).toHaveLength(12);
    expect(after.filter((r) => r.id === "r5")).toHaveLength(1);
    expect(remembered(many, "new", 100)).toHaveLength(12);
  });
});
