import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

const uk = (n: number) => countIn("uk", n);

export const common: Words["common"] = {
  today: "сьогодні",
  yesterday: "учора",
  daysAgo: (n: number) => `${n} ${ruPlural(n, ["день", "дні", "днів"])} тому`,
  justNow: "щойно",
  minutesAgo: (n: number) => `${n} хв тому`,
  hoursAgo: (n: number) => `${n} год тому`,
  length: (hours: number, minutes: number) =>
    hours === 0 ? `${minutes} хв` : minutes === 0 ? `${hours} год` : `${hours} год ${minutes} хв`,
  shortDate: (day: number, month: number, year: number | null) =>
    `${day} ${
      ["січ", "лют", "бер", "кві", "тра", "чер", "лип", "сер", "вер", "жов", "лис", "гру"][month]
    }${year === null ? "" : ` ${year}`}`,
  bytes: ["Б", "КБ", "МБ", "ГБ", "ТБ"],
  tracks: (n: number) => `${uk(n)} ${ruPlural(n, ["трек", "треки", "треків"])}`,
  plays: (n: number) =>
    `${uk(n)} ${ruPlural(n, ["прослуховування", "прослуховування", "прослуховувань"])}`,
  followers: (n: number) => `${uk(n)} ${ruPlural(n, ["підписник", "підписники", "підписників"])}`,
  times: (n: number) => `${uk(n)} ${ruPlural(n, ["раз", "рази", "разів"])}`,
  all: "Усі",
  close: "Закрити",
  cancel: "Скасувати",
  retry: "Спробувати знову",
};
