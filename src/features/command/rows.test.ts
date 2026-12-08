import { afterEach, describe, expect, it } from "vitest";
import { numbered } from "@/features/command/find";
import { numberRow, searchRows } from "@/features/command/rows";
import { tr } from "@/i18n";
import { useLang } from "@/i18n/lang";

afterEach(() => useLang.setState({ lang: "ru" }));

describe("numberRow", () => {
  it("sets the volume in the chosen language's words", () => {
    expect(numberRow(numbered("громкость 30"), 0, 0.5, tr())[0]).toMatchObject({
      title: "Громкость 30 %",
      state: "сейчас 50 %",
    });
    useLang.setState({ lang: "en" });
    expect(numberRow(numbered("volume 30"), 0, 0.5, tr())[0]).toMatchObject({
      title: "Volume 30%",
      state: "now 50%",
    });
  });

  it("says when the track is too short to go there", () => {
    useLang.setState({ lang: "en" });
    expect(numberRow(numbered("jump to 4:30"), 200, 0.5, tr())[0]).toMatchObject({
      title: "Jump to 4:30",
      state: "track lasts 3:20",
      blocked: "The track is shorter: it lasts 3:20",
    });
  });
});

describe("searchRows", () => {
  it("offers to forget the recent searches, in the chosen language", () => {
    expect(searchRows([], tr())).toEqual([]);
    expect(searchRows(["pyrokinesis"], tr()).at(-1)?.title).toBe("Забыть недавние поиски");
    useLang.setState({ lang: "en" });
    const rows = searchRows(["pyrokinesis", "molchat doma"], tr());
    expect(rows.map((row) => row.title)).toEqual([
      "pyrokinesis",
      "molchat doma",
      "Forget recent searches",
    ]);
  });
});
