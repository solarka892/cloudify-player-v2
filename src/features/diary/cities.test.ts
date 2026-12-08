import { afterEach, describe, expect, it } from "vitest";
import {
  CITIES,
  citiesMatching,
  cityName,
  keepCity,
  keptCityName,
  zoneCityName,
} from "@/features/diary/cities";
import { useLang } from "@/i18n/lang";

afterEach(() => useLang.setState({ lang: "ru" }));

const names = (query: string) => citiesMatching(query).map((city) => city.name.en);

describe("the cities to choose from", () => {
  it("finds a city by its name in either language, and by other spellings", () => {
    expect(names("моск")).toEqual(["Moscow"]);
    expect(names("MOSC")).toEqual(["Moscow"]);
    expect(names("кишинев")).toEqual(["Chisinau"]);
    expect(names("kiev")).toEqual(["Kyiv"]);
    expect(names("st. petersburg")).toEqual(["Saint Petersburg"]);
    expect(citiesMatching("  ")).toBe(CITIES);
  });

  it("is shown in the chosen language", () => {
    const [moscow] = citiesMatching("Moscow");
    if (!moscow) throw new Error("no Moscow");
    expect(cityName(moscow)).toBe("Москва");
    expect(zoneCityName("Europe/Kiev")).toBe("Киев");
    useLang.setState({ lang: "en" });
    expect(cityName(moscow)).toBe("Moscow");
    expect(zoneCityName("W-SU")).toBe("Moscow");
    expect(zoneCityName("America/Sao_Paulo")).toBe("Sao Paulo");
  });

  it("knows a kept city again by the name it was kept with, in any language", () => {
    const [kazan] = citiesMatching("Казань");
    if (!kazan) throw new Error("no Kazan");
    const kept = keepCity(kazan);
    expect(kept.name).toBe("Казань");
    useLang.setState({ lang: "en" });
    expect(keptCityName(kept)).toBe("Kazan");
    expect(keptCityName({ name: "Atlantis", lat: 0, lon: 0 })).toBe("Atlantis");
  });
});
