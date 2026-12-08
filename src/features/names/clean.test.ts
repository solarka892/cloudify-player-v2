import { describe, expect, it } from "vitest";
import { cleanName, oneAlphabet, skeleton } from "@/features/names/clean";

describe("real names for re-uploads", () => {
  it("finds the artist before the dash and drops the advertising", () => {
    const known = new Map([[skeleton("Баста"), "Баста"]]);
    expect(cleanName("Bаста - Вязки (ПРЕМЬЕРА) [HQ]", "music lover 2019", known)).toEqual({
      title: "Вязки",
      artist: "Баста",
      changed: true,
    });
    expect(cleanName("Скриптонит — Положение (Official Audio)", "rap uploads")).toEqual({
      title: "Положение",
      artist: "Скриптонит",
      changed: true,
    });
  });

  it("keeps what belongs to the song: remixes, edits, slowed, featuring", () => {
    const remix = cleanName("pyrokinesis - Цветами радуги (slowed + reverb)", "slowed world");
    expect(remix.title).toBe("Цветами радуги (slowed + reverb)");
    expect(remix.artist).toBe("pyrokinesis");
    const edit = cleanName("Kromka (Kate NV Remix) [Free Download]", "Boulevard Depo");
    expect(edit.title).toBe("Kromka (Kate NV Remix)");
    expect(edit.artist).toBe("Boulevard Depo");
    expect(cleanName("Track (feat. Someone)", "Artist").title).toBe("Track (feat. Someone)");
  });

  it("leaves an artist's own upload as it is", () => {
    expect(cleanName("Apricots", "Bicep")).toEqual({
      title: "Apricots",
      artist: "Bicep",
      changed: false,
    });
    // A dash inside a name that does not name an artist stays.
    expect(cleanName("Song - Extended Mix", "DJ").title).toBe("Song - Extended Mix");
  });

  it("puts words back into one alphabet", () => {
    // B could be Б or В: alone, it becomes its twin В; the library's artists settle it (above).
    expect(oneAlphabet("Bаста")).toBe("Васта");
    expect(skeleton("Bаста")).toBe(skeleton("Баста"));
    expect(oneAlphabet("Пpемьера")).toBe("Премьера");
    expect(oneAlphabet("Rаdiohead")).toBe("Radiohead");
    // A stray letter with no twin: left alone rather than half-fixed.
    expect(oneAlphabet("iPhoneд")).toBe("iPhoneд");
    expect(oneAlphabet("Вязки")).toBe("Вязки");
  });

  it("drops years, producers and quality marks in brackets", () => {
    expect(cleanName("Мой трек [2019] (prod. by Someone) (320 kbps)", "x").title).toBe("Мой трек");
    expect(cleanName("Мой трек (Премьера трека, 2024)", "x").title).toBe(
      "Мой трек (Премьера трека, 2024)",
    );
    expect(cleanName("Мой трек (Премьера 2024)", "x").title).toBe("Мой трек");
  });
});
