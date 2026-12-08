import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

const be = (n: number) => countIn("be", n);

export const common: Words["common"] = {
  today: "сёння",
  yesterday: "учора",
  daysAgo: (n: number) => `${n} ${ruPlural(n, ["дзень", "дні", "дзён"])} таму`,
  justNow: "толькі што",
  minutesAgo: (n: number) => `${n} хв таму`,
  hoursAgo: (n: number) => `${n} гадз таму`,
  length: (hours: number, minutes: number) =>
    hours === 0 ? `${minutes} хв` : minutes === 0 ? `${hours} гадз` : `${hours} гадз ${minutes} хв`,
  shortDate: (day: number, month: number, year: number | null) =>
    `${day} ${
      ["сту", "лют", "сак", "кра", "мая", "чэр", "ліп", "жні", "вер", "кас", "ліс", "сне"][month]
    }${year === null ? "" : ` ${year}`}`,
  bytes: ["Б", "КБ", "МБ", "ГБ", "ТБ"],
  tracks: (n: number) => `${be(n)} ${ruPlural(n, ["трэк", "трэкі", "трэкаў"])}`,
  plays: (n: number) =>
    `${be(n)} ${ruPlural(n, ["праслухоўванне", "праслухоўванні", "праслухоўванняў"])}`,
  followers: (n: number) => `${be(n)} ${ruPlural(n, ["падпісчык", "падпісчыкі", "падпісчыкаў"])}`,
  times: (n: number) => `${be(n)} ${ruPlural(n, ["раз", "разы", "разоў"])}`,
  all: "Усе",
  close: "Закрыць",
  cancel: "Адмена",
  retry: "Паўтарыць",
};
