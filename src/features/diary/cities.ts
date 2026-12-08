import type { DiaryCity } from "@/api/types";
import { useLang } from "@/i18n/lang";

// Cities to name for the light and the dark: big cities of Russia and its
// neighbours, and a few far ones, each by its name in every language of the
// interface. Coordinates to a hundredth of a degree, kept in the app so
// choosing one needs no network. Not here? The nearest big city is close
// enough for the sun.
//
// A chosen city is kept by the diary with its name as it was shown then, so a
// kept city is known again by its name in any language (the diary rounds the
// coordinates, so they cannot tell it).

/** A city in the list: its name in every language, and where it is. */
export interface City {
  /** Russian and English; every other language shows the English one. */
  name: Record<"ru" | "en", string>;
  /** Other ways people write it, for finding it only: «St. Petersburg». */
  also: readonly string[];
  lat: number;
  lon: number;
}

const city = (ru: string, en: string, lat: number, lon: number, also: string[] = []): City => ({
  name: { ru, en },
  also,
  lat,
  lon,
});

export const CITIES: readonly City[] = [
  city("Москва", "Moscow", 55.76, 37.62),
  city("Санкт-Петербург", "Saint Petersburg", 59.94, 30.31, ["St. Petersburg", "St Petersburg"]),
  city("Новосибирск", "Novosibirsk", 55.03, 82.92),
  city("Екатеринбург", "Yekaterinburg", 56.84, 60.61),
  city("Казань", "Kazan", 55.79, 49.12),
  city("Красноярск", "Krasnoyarsk", 56.01, 92.85),
  city("Нижний Новгород", "Nizhny Novgorod", 56.33, 44.0),
  city("Челябинск", "Chelyabinsk", 55.16, 61.4),
  city("Уфа", "Ufa", 54.74, 55.97),
  city("Самара", "Samara", 53.2, 50.15),
  city("Ростов-на-Дону", "Rostov-on-Don", 47.24, 39.71),
  city("Краснодар", "Krasnodar", 45.04, 38.98),
  city("Омск", "Omsk", 54.99, 73.37),
  city("Воронеж", "Voronezh", 51.66, 39.2),
  city("Пермь", "Perm", 58.01, 56.25),
  city("Волгоград", "Volgograd", 48.71, 44.51),
  city("Саратов", "Saratov", 51.53, 46.03),
  city("Тюмень", "Tyumen", 57.15, 65.53),
  city("Тольятти", "Tolyatti", 53.51, 49.42, ["Togliatti"]),
  city("Махачкала", "Makhachkala", 42.98, 47.5),
  city("Барнаул", "Barnaul", 53.35, 83.78),
  city("Ижевск", "Izhevsk", 56.85, 53.2),
  city("Хабаровск", "Khabarovsk", 48.48, 135.08),
  city("Ульяновск", "Ulyanovsk", 54.32, 48.4),
  city("Иркутск", "Irkutsk", 52.29, 104.28),
  city("Владивосток", "Vladivostok", 43.12, 131.89),
  city("Ярославль", "Yaroslavl", 57.63, 39.87),
  city("Томск", "Tomsk", 56.48, 84.95),
  city("Оренбург", "Orenburg", 51.77, 55.1),
  city("Кемерово", "Kemerovo", 55.35, 86.09),
  city("Новокузнецк", "Novokuznetsk", 53.76, 87.12),
  city("Рязань", "Ryazan", 54.63, 39.74),
  city("Набережные Челны", "Naberezhnye Chelny", 55.74, 52.4),
  city("Астрахань", "Astrakhan", 46.35, 48.04),
  city("Пенза", "Penza", 53.2, 45.0),
  city("Киров", "Kirov", 58.6, 49.66),
  city("Липецк", "Lipetsk", 52.61, 39.59),
  city("Чебоксары", "Cheboksary", 56.13, 47.25),
  city("Калининград", "Kaliningrad", 54.71, 20.51),
  city("Тула", "Tula", 54.19, 37.62),
  city("Курск", "Kursk", 51.73, 36.19),
  city("Ставрополь", "Stavropol", 45.04, 41.97),
  city("Сочи", "Sochi", 43.6, 39.73),
  city("Улан-Удэ", "Ulan-Ude", 51.83, 107.58),
  city("Тверь", "Tver", 56.86, 35.9),
  city("Магнитогорск", "Magnitogorsk", 53.41, 58.98),
  city("Иваново", "Ivanovo", 57.0, 40.97),
  city("Брянск", "Bryansk", 53.24, 34.36),
  city("Белгород", "Belgorod", 50.6, 36.59),
  city("Сургут", "Surgut", 61.25, 73.4),
  city("Владимир", "Vladimir", 56.13, 40.41),
  city("Архангельск", "Arkhangelsk", 64.54, 40.54),
  city("Чита", "Chita", 52.03, 113.5),
  city("Смоленск", "Smolensk", 54.78, 32.05),
  city("Калуга", "Kaluga", 54.51, 36.26),
  city("Вологда", "Vologda", 59.22, 39.89),
  city("Мурманск", "Murmansk", 68.97, 33.08),
  city("Петрозаводск", "Petrozavodsk", 61.79, 34.39),
  city("Якутск", "Yakutsk", 62.03, 129.73),
  city("Норильск", "Norilsk", 69.35, 88.2),
  city("Магадан", "Magadan", 59.56, 150.8),
  city("Южно-Сахалинск", "Yuzhno-Sakhalinsk", 46.96, 142.73),
  city("Петропавловск-Камчатский", "Petropavlovsk-Kamchatsky", 53.04, 158.65),
  city("Минск", "Minsk", 53.9, 27.56),
  city("Киев", "Kyiv", 50.45, 30.52, ["Kiev"]),
  city("Алматы", "Almaty", 43.24, 76.89),
  city("Астана", "Astana", 51.17, 71.45),
  city("Ташкент", "Tashkent", 41.3, 69.24),
  city("Бишкек", "Bishkek", 42.87, 74.59),
  city("Душанбе", "Dushanbe", 38.56, 68.78),
  city("Ереван", "Yerevan", 40.18, 44.51),
  city("Тбилиси", "Tbilisi", 41.72, 44.79),
  city("Баку", "Baku", 40.41, 49.87),
  city("Кишинёв", "Chisinau", 47.01, 28.86),
  city("Рига", "Riga", 56.95, 24.11),
  city("Вильнюс", "Vilnius", 54.69, 25.28),
  city("Таллин", "Tallinn", 59.44, 24.75),
  city("Берлин", "Berlin", 52.52, 13.4),
  city("Лондон", "London", 51.51, -0.13),
  city("Париж", "Paris", 48.86, 2.35),
  city("Прага", "Prague", 50.08, 14.44),
  city("Варшава", "Warsaw", 52.23, 21.01),
  city("Стамбул", "Istanbul", 41.01, 28.98),
  city("Дубай", "Dubai", 25.2, 55.27),
  city("Тель-Авив", "Tel Aviv", 32.09, 34.78),
  city("Нью-Йорк", "New York", 40.71, -74.01),
  city("Лос-Анджелес", "Los Angeles", 34.05, -118.24),
  city("Токио", "Tokyo", 35.68, 139.69),
  city("Сеул", "Seoul", 37.57, 126.98),
  city("Пекин", "Beijing", 39.9, 116.41),
  city("Бангкок", "Bangkok", 13.76, 100.5),
  city("Сидней", "Sydney", -33.87, 151.21),
];

const lang = () => useLang.getState().lang;
const fold = (text: string) => text.trim().toLowerCase().replaceAll("ё", "е");

/** The city's name in the chosen language. */
export function cityName(place: City): string {
  return place.name[lang() === "ru" ? "ru" : "en"];
}

/** The cities whose name in any language holds `query`, in any case; all of them for an empty one. */
export function citiesMatching(query: string): readonly City[] {
  const words = fold(query);
  if (!words) return CITIES;
  return CITIES.filter((place) =>
    [...Object.values(place.name), ...place.also].some((name) => fold(name).includes(words)),
  );
}

/** The list's city a kept one is, by its name in any language; `null` for one the list does not know. */
export function cityOf(kept: DiaryCity): City | null {
  return CITIES.find((place) => Object.values(place.name).includes(kept.name)) ?? null;
}

/** A kept city's name in the chosen language; as it was kept when the list does not know it. */
export function keptCityName(kept: DiaryCity): string {
  const place = cityOf(kept);
  return place ? cityName(place) : kept.name;
}

/** What the diary keeps for a city chosen now: its name as it is shown, and where it is. */
export function keepCity(place: City): DiaryCity {
  return { name: cityName(place), lat: place.lat, lon: place.lon };
}

/** Time zones named after a city, by that city's names. */
const ZONES: Record<string, Record<"ru" | "en", string>> = {
  "Europe/Moscow": { ru: "Москва", en: "Moscow" },
  "W-SU": { ru: "Москва", en: "Moscow" },
  "Europe/Kaliningrad": { ru: "Калининград", en: "Kaliningrad" },
  "Europe/Samara": { ru: "Самара", en: "Samara" },
  "Europe/Volgograd": { ru: "Волгоград", en: "Volgograd" },
  "Europe/Saratov": { ru: "Саратов", en: "Saratov" },
  "Europe/Ulyanovsk": { ru: "Ульяновск", en: "Ulyanovsk" },
  "Europe/Astrakhan": { ru: "Астрахань", en: "Astrakhan" },
  "Europe/Kirov": { ru: "Киров", en: "Kirov" },
  "Asia/Yekaterinburg": { ru: "Екатеринбург", en: "Yekaterinburg" },
  "Asia/Omsk": { ru: "Омск", en: "Omsk" },
  "Asia/Novosibirsk": { ru: "Новосибирск", en: "Novosibirsk" },
  "Asia/Barnaul": { ru: "Барнаул", en: "Barnaul" },
  "Asia/Tomsk": { ru: "Томск", en: "Tomsk" },
  "Asia/Novokuznetsk": { ru: "Новокузнецк", en: "Novokuznetsk" },
  "Asia/Krasnoyarsk": { ru: "Красноярск", en: "Krasnoyarsk" },
  "Asia/Irkutsk": { ru: "Иркутск", en: "Irkutsk" },
  "Asia/Chita": { ru: "Чита", en: "Chita" },
  "Asia/Yakutsk": { ru: "Якутск", en: "Yakutsk" },
  "Asia/Vladivostok": { ru: "Владивосток", en: "Vladivostok" },
  "Asia/Magadan": { ru: "Магадан", en: "Magadan" },
  "Asia/Sakhalin": { ru: "Южно-Сахалинск", en: "Yuzhno-Sakhalinsk" },
  "Asia/Kamchatka": { ru: "Петропавловск-Камчатский", en: "Petropavlovsk-Kamchatsky" },
  "Europe/Minsk": { ru: "Минск", en: "Minsk" },
  "Europe/Kyiv": { ru: "Киев", en: "Kyiv" },
  "Europe/Kiev": { ru: "Киев", en: "Kyiv" },
  "Asia/Almaty": { ru: "Алматы", en: "Almaty" },
  "Asia/Tashkent": { ru: "Ташкент", en: "Tashkent" },
  "Asia/Bishkek": { ru: "Бишкек", en: "Bishkek" },
  "Asia/Dushanbe": { ru: "Душанбе", en: "Dushanbe" },
  "Asia/Yerevan": { ru: "Ереван", en: "Yerevan" },
  "Asia/Tbilisi": { ru: "Тбилиси", en: "Tbilisi" },
  "Asia/Baku": { ru: "Баку", en: "Baku" },
  "Europe/Chisinau": { ru: "Кишинёв", en: "Chisinau" },
  "Europe/Riga": { ru: "Рига", en: "Riga" },
  "Europe/Vilnius": { ru: "Вильнюс", en: "Vilnius" },
  "Europe/Tallinn": { ru: "Таллин", en: "Tallinn" },
  "Europe/Berlin": { ru: "Берлин", en: "Berlin" },
  "Europe/London": { ru: "Лондон", en: "London" },
  "Europe/Paris": { ru: "Париж", en: "Paris" },
  "Europe/Prague": { ru: "Прага", en: "Prague" },
  "Europe/Warsaw": { ru: "Варшава", en: "Warsaw" },
  "Europe/Istanbul": { ru: "Стамбул", en: "Istanbul" },
  "Asia/Dubai": { ru: "Дубай", en: "Dubai" },
  "America/New_York": { ru: "Нью-Йорк", en: "New York" },
  "America/Los_Angeles": { ru: "Лос-Анджелес", en: "Los Angeles" },
  "Asia/Tokyo": { ru: "Токио", en: "Tokyo" },
  "Asia/Seoul": { ru: "Сеул", en: "Seoul" },
  "Asia/Shanghai": { ru: "Шанхай", en: "Shanghai" },
  "Asia/Bangkok": { ru: "Бангкок", en: "Bangkok" },
  "Australia/Sydney": { ru: "Сидней", en: "Sydney" },
};

/**
 * The city a time zone is named after, in the chosen language: «Москва» /
 * "Moscow" for `Europe/Moscow`; else the zone's own word.
 */
export function zoneCityName(zone: string): string {
  return (
    ZONES[zone]?.[lang() === "ru" ? "ru" : "en"] ??
    zone.split("/").at(-1)?.replaceAll("_", " ") ??
    zone
  );
}
