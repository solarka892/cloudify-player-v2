import { area } from "@/i18n/area";
import { countIn } from "@/i18n/numbers";
import { enPlural, ruPlural } from "@/i18n/plural";

// Words many parts of the interface share: when, how long, how big, how many.

const ru = (n: number) => countIn("ru", n);
const en = (n: number) => countIn("en", n);

export const common = area({
  ru: {
    today: "сегодня",
    yesterday: "вчера",
    daysAgo: (n: number) => `${n} ${ruPlural(n, ["день", "дня", "дней"])} назад`,
    justNow: "только что",
    minutesAgo: (n: number) => `${n} мин назад`,
    hoursAgo: (n: number) => `${n} ч назад`,
    /** How long a whole list plays: «87 ч 12 мин», «2 ч», «45 мин». */
    length: (hours: number, minutes: number) =>
      hours === 0 ? `${minutes} мин` : minutes === 0 ? `${hours} ч` : `${hours} ч ${minutes} мин`,
    /** A list's date column: «12 окт», with the year once it is not this one. */
    shortDate: (day: number, month: number, year: number | null) =>
      `${day} ${
        ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"][month]
      }${year === null ? "" : ` ${year}`}`,
    bytes: ["Б", "КБ", "МБ", "ГБ", "ТБ"],
    tracks: (n: number) => `${ru(n)} ${ruPlural(n, ["трек", "трека", "треков"])}`,
    plays: (n: number) =>
      `${ru(n)} ${ruPlural(n, ["прослушивание", "прослушивания", "прослушиваний"])}`,
    followers: (n: number) => `${ru(n)} ${ruPlural(n, ["подписчик", "подписчика", "подписчиков"])}`,
    times: (n: number) => `${ru(n)} ${ruPlural(n, ["раз", "раза", "раз"])}`,
    all: "Все",
    close: "Закрыть",
    cancel: "Отмена",
    retry: "Повторить",
  },
  en: {
    today: "today",
    yesterday: "yesterday",
    daysAgo: (n: number) => `${n} ${enPlural(n, ["day", "days"])} ago`,
    justNow: "just now",
    minutesAgo: (n: number) => `${n} min ago`,
    hoursAgo: (n: number) => `${n} h ago`,
    length: (hours: number, minutes: number) =>
      hours === 0 ? `${minutes} min` : minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`,
    shortDate: (day: number, month: number, year: number | null) =>
      `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month]} ${day}${
        year === null ? "" : `, ${year}`
      }`,
    bytes: ["B", "KB", "MB", "GB", "TB"],
    tracks: (n: number) => `${en(n)} ${enPlural(n, ["track", "tracks"])}`,
    plays: (n: number) => `${en(n)} ${enPlural(n, ["play", "plays"])}`,
    followers: (n: number) => `${en(n)} ${enPlural(n, ["follower", "followers"])}`,
    times: (n: number) => `${en(n)} ${enPlural(n, ["time", "times"])}`,
    all: "All",
    close: "Close",
    cancel: "Cancel",
    retry: "Try again",
  },
});
