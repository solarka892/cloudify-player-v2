import { describe, expect, it } from "vitest";
import { distance, entry, marks, search, sound, swapLayout } from "@/features/command/match";

describe("swapLayout", () => {
  it("reads a word typed in the other layout", () => {
    expect(swapLayout("ghbdtn")).toBe("привет");
    expect(swapLayout("руддщ")).toBe("hello");
    expect(swapLayout("Gfepf")).toBe("Пауза");
  });

  it("counts the punctuation keys that type Russian letters", () => {
    expect(swapLayout("ve;br")).toBe("мужик");
    expect(swapLayout("[jhjij")).toBe("хорошо");
    expect(swapLayout("`krf")).toBe("ёлка");
  });

  it("turns each word its own way", () => {
    expect(swapLayout("ghbdtn руддщ")).toBe("привет hello");
    expect(swapLayout("1:30")).toBe("1:30");
  });
});

describe("sound", () => {
  it("lets Russian and its Latin spellings meet", () => {
    expect(sound("пирокинезис")).toBe(sound("pyrokinesis"));
    expect(sound("вязки")).toBe(sound("vyazki"));
    expect(sound("гражданская")).toBe(sound("grajdanskaya"));
    expect(sound("гражданская")).toBe(sound("grazhdanskaya"));
    expect(sound("щенки")).toBe(sound("shenki"));
    expect(sound("молчат")).toBe(sound("molchat"));
  });

  it("keeps different words apart", () => {
    expect(sound("дома")).not.toBe(sound("магазин"));
  });
});

describe("distance", () => {
  it("counts a swap of neighbours as one typo", () => {
    expect(distance("пуаза", "пауза", 2)).toBe(1);
    expect(distance("molcaht", "molchat", 2)).toBe(1);
  });

  it("gives up past the limit", () => {
    expect(distance("kitten", "sitting", 2)).toBe(3);
    expect(distance("a", "abcdef", 2)).toBe(3);
  });
});

type Item = { id: string };
const cmd = (id: string, title: string, aliases: string[] = [], weight = 1) =>
  entry<Item>({ id }, { title, aliases, weight });
const track = (id: string, title: string, artist: string) => entry<Item>({ id }, { title, artist });

const ENTRIES = [
  cmd("pause", "Пауза", ["pause", "стоп"]),
  cmd("shuffle-likes", "Перемешать лайки", ["shuffle likes", "шафл"]),
  cmd("repeat-one", "Повтор: один трек", ["repeat one", "по кругу"]),
  cmd("repeat-all", "Повтор: вся очередь", ["repeat all"]),
  cmd("diary", "Дневник", ["diary"]),
  cmd("radio", "Радио по треку «Три дня дождя & pyrokinesis — Магазин»", ["радио"], 0.85),
  track("magazin", "Три дня дождя & pyrokinesis — Магазин", "pyrokinesis"),
  track("sudno", "Молчат Дома - Судно", "Molchat Doma"),
  track("lyudi", "люди надоели", "Molchat Doma"),
  track("peremotka", "Перемотка — Здравствуй", "Перемотка"),
];
const ids = (text: string) => search(ENTRIES, text).results.map((r) => r.item.id);

describe("search", () => {
  it("finds a command by the start of its name", () => {
    expect(ids("перемеш")[0]).toBe("shuffle-likes");
    expect(ids("пауз")[0]).toBe("pause");
  });

  it("forgives typos", () => {
    expect(ids("пофтор").slice(0, 2).sort()).toEqual(["repeat-all", "repeat-one"]);
    expect(ids("molcaht")).toContain("sudno");
    expect(ids("пуаза")[0]).toBe("pause");
  });

  it("reads the other layout when it reads better, and says so", () => {
    const answer = search(ENTRIES, "gfepf");
    expect(answer.results[0]?.item.id).toBe("pause");
    expect(answer.layout).toBe("пауза");
    expect(search(ENTRIES, "lytdybr").results[0]?.item.id).toBe("diary");
    expect(search(ENTRIES, "gthtvtifnm kfqrb").results[0]?.item.id).toBe("shuffle-likes");
  });

  it("never mixes the two readings", () => {
    // «дневн» in the other layout is `lytdy`, which sounds a little like «люди».
    expect(ids("дневн")).toEqual(["diary"]);
    expect(search(ENTRIES, "дневн").layout).toBeNull();
  });

  it("finds Russian titles spelled in Latin letters", () => {
    expect(ids("magazin")[0]).toBe("magazin");
    expect(ids("sudno")[0]).toBe("sudno");
  });

  it("matches every word, in any order, across the title and the artist", () => {
    expect(ids("pyrokinesis магазин")[0]).toBe("magazin");
    expect(ids("молчат судно")[0]).toBe("sudno");
    expect(ids("магазин пауза")).toEqual([]);
  });

  it("answers to a command's other words", () => {
    expect(ids("shuffle")[0]).toBe("shuffle-likes");
    expect(ids("по кругу")[0]).toBe("repeat-one");
  });

  it("puts a track above a command that only borrows its name", () => {
    expect(ids("магазин").slice(0, 2)).toEqual(["magazin", "radio"]);
  });

  it("drops weak guesses next to a strong answer", () => {
    // «пере» starts «Перемешать» and «Перемотка» alike; «перемеш» is only one of them.
    expect(ids("перемеш")).toEqual(["shuffle-likes"]);
  });

  it("adds what the caller knows about an item", () => {
    const boosted = search(ENTRIES, "повтор", {
      boost: (item) => (item.id === "repeat-all" ? 10 : 0),
    });
    expect(boosted.results[0]?.item.id).toBe("repeat-all");
  });

  it("finds nothing for nothing", () => {
    expect(search(ENTRIES, "   ").results).toEqual([]);
  });
});

describe("marks", () => {
  it("marks what matched in the shown text", () => {
    const [found] = search(ENTRIES, "магаз").results;
    expect(found?.item.id).toBe("magazin");
    const parts = marks("Три дня дождя & pyrokinesis — Магазин", found?.hits ?? [], "title");
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(["Магаз"]);
    expect(parts.map((p) => p.text).join("")).toBe("Три дня дождя & pyrokinesis — Магазин");
  });

  it("marks the whole word a typo found", () => {
    const [found] = search(ENTRIES, "пуаза").results;
    expect(marks("Пауза", found?.hits ?? [], "title")).toEqual([{ text: "Пауза", hit: true }]);
  });
});
