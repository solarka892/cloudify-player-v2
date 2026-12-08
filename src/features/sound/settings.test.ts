import { afterEach, describe, expect, it } from "vitest";
import { PRESETS } from "@/features/sound/settings";
import { wordsIn } from "@/i18n";
import { useLang } from "@/i18n/lang";

afterEach(() => useLang.setState({ lang: "ru" }));

describe("the sound desk's words", () => {
  it("names a preset in the language chosen when it is read", () => {
    const bass = PRESETS.find((preset) => preset.id === "bass");
    expect(bass?.name).toBe("Больше баса");
    useLang.setState({ lang: "en" });
    expect(bass?.name).toBe("More bass");
  });

  it("writes levels and bands each language's way", () => {
    const ru = wordsIn("ru").sound;
    const en = wordsIn("en").sound;
    expect(ru.levelChanged(-2.46)).toBe("Этот трек громче обычного — тише на 2,5 дБ.");
    expect(en.levelChanged(-2.46)).toBe("This track is louder than usual: turned down by 2.5 dB.");
    expect(ru.balanceAt(-0.3)).toBe("Левее на 30 %");
    expect(en.balanceAt(-0.3)).toBe("30% to the left");
    expect(ru.bandName(1000)).toBe("1к Гц");
    expect(en.bandName(1000)).toBe("1 kHz");
    expect(ru.crossfadeHint(3)).toBe("Конец трека и начало следующего звучат вместе 3 секунды.");
    expect(en.crossfadeHint(1)).toBe(
      "The end of a track and the start of the next play together for 1 second.",
    );
  });
});
