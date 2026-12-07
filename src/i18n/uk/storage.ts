import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { common } from "@/i18n/uk/common";

export const storage: Words["storage"] = {
  local: (total: string | null) =>
    `Усе це лежить на цьому комп'ютері й нікуди не надсилається, крім папки хмари, якщо ввімкнено синхронізацію${total ? ` · усього ${total}` : ""}.`,
  unreadable: "Сховище не відкрилося — застосунок не зміг прочитати свою папку.",
  erase: "Стерти",
  eraseFailed: "Не вдалося стерти: папка застосунку не відкрилася",
  downloads: {
    name: "Завантажені треки",
    some: (count: number, size: string) => `${common.tracks(count)} · ${size}`,
    none: "Поки нічого не завантажено",
    deleteAll: "Видалити всі",
  },
  files: {
    name: "Мої файли",
    some: (count: number, copies: number, size: string) =>
      copies > 0
        ? `${common.tracks(count)} · у ${countIn("uk", copies)} є копія в Cloudify — ${size}`
        : `${common.tracks(count)} · самі файли лежать там, де лежали`,
    none: "Власних файлів поки немає",
  },
  mirror: {
    name: "Бібліотека без мережі",
    some: (size: string) => `Лайки, плейлисти та підписки — ${size}; з мережею оновлюються самі`,
    none: "Збережеться, щойно бібліотека завантажиться повністю",
    erased: "Збережену бібліотеку стерто — з мережею вона завантажиться заново",
  },
  sounds: {
    name: "Як звучать треки",
    some: (count: number) => `Виміряно ${common.tracks(count)}: гучність, темп, енергія`,
    none: "Поки нічого не виміряно",
    erased: "Виміри стерто — треки виміряються заново, коли заграють",
  },
  lyrics: {
    name: "Тексти пісень",
    some: (found: number, asked: number) =>
      `Знайшлося ${countIn("uk", found)} із ${countIn("uk", asked)} запитаних`,
    none: "Поки жодного не запитано",
    erased: "Тексти стерто — знайдуться знову, коли відкриєш їх",
  },
  diary: {
    name: "Щоденник",
    some: (plays: number) => `${common.plays(plays)} · скільки зберігати і як стерти — трохи нижче`,
    unreadable: "Щоденник не читається",
  },
  folder: {
    name: "Папка застосунку",
    show: "Показати",
  },
};
