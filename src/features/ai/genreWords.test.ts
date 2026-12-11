import { describe, expect, it } from "vitest";
import { genresIn } from "@/features/ai/genreWords";

describe("genres in words", () => {
  it("reads a genre in any case ending", () => {
    expect(genresIn("давай гранжа побольше").genres).toEqual(["grunge"]);
    expect(genresIn("вруби фонка").genres).toEqual(["phonk"]);
    expect(genresIn("more phonk please").genres).toEqual(["phonk"]);
  });

  it("knows only and without", () => {
    expect(genresIn("только техно").only).toBe(true);
    const reading = genresIn("рок, но без техно");
    expect(reading.genres).toEqual(["rock"]);
    expect(reading.avoid).toEqual(["techno"]);
  });

  it("does not hear a genre in ordinary words", () => {
    expect(genresIn("попробуй что-нибудь, эмоции, сделай репост, popular rocket").genres).toEqual(
      [],
    );
  });
});
