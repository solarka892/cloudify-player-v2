import { area } from "@/i18n/area";
import { common } from "@/i18n/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

// The words of src/features/storage: everything Cloudify keeps on this
// computer and how much room each part takes (in «Настройки» → «Хранилище и
// приватность»).

export const storage = area({
  ru: {
    /** `total`: how much it all takes, once known. */
    local: (total: string | null) =>
      `Всё это лежит на этом компьютере и никуда не отправляется, кроме папки облака, если включена синхронизация${total ? ` · всего ${total}` : ""}.`,
    unreadable: "Хранилище не открылось — приложение не смогло прочитать свою папку.",
    erase: "Стереть",
    eraseFailed: "Не получилось стереть: папка приложения не открылась",
    downloads: {
      name: "Скачанные треки",
      some: (count: number, size: string) => `${common.ru.tracks(count)} · ${size}`,
      none: "Пока ничего не скачано",
      deleteAll: "Удалить все",
    },
    files: {
      name: "Мои файлы",
      some: (count: number, copies: number, size: string) =>
        copies > 0
          ? `${common.ru.tracks(count)} · у ${countIn("ru", copies)} есть копия в Cloudify — ${size}`
          : `${common.ru.tracks(count)} · сами файлы лежат там, где лежали`,
      none: "Своих файлов пока нет",
    },
    mirror: {
      name: "Библиотека без сети",
      some: (size: string) => `Лайки, плейлисты и подписки — ${size}; с сетью обновляются сами`,
      none: "Сохранится, как только библиотека загрузится целиком",
      erased: "Сохранённая библиотека стёрта — с сетью она загрузится заново",
    },
    sounds: {
      name: "Как звучат треки",
      some: (count: number) => `Измерено ${common.ru.tracks(count)}: громкость, темп, энергия`,
      none: "Пока ничего не измерено",
      erased: "Измерения стёрты — треки измерятся заново, когда заиграют",
    },
    lyrics: {
      name: "Тексты песен",
      some: (found: number, asked: number) =>
        `Нашлось ${countIn("ru", found)} из ${countIn("ru", asked)} спрошенных`,
      none: "Пока ни одного не спрошено",
      erased: "Тексты стёрты — найдутся снова, когда откроешь их",
    },
    diary: {
      name: "Дневник",
      some: (plays: number) =>
        `${common.ru.plays(plays)} · сколько хранить и как стереть — чуть ниже`,
      unreadable: "Дневник не читается",
    },
    folder: {
      name: "Папка приложения",
      show: "Показать",
    },
  },
  en: {
    local: (total: string | null) =>
      `All of this stays on this computer and goes nowhere but your cloud folder, if Sync is on${total ? ` · ${total} in all` : ""}.`,
    unreadable: "Storage didn't open — the app couldn't read its folder.",
    erase: "Erase",
    eraseFailed: "Couldn't erase: the app's folder didn't open",
    downloads: {
      name: "Downloaded tracks",
      some: (count: number, size: string) => `${common.en.tracks(count)} · ${size}`,
      none: "Nothing downloaded yet",
      deleteAll: "Delete all",
    },
    files: {
      name: "My files",
      some: (count: number, copies: number, size: string) =>
        copies > 0
          ? `${common.en.tracks(count)} · ${countIn("en", copies)} ${enPlural(copies, ["has", "have"])} a copy in Cloudify — ${size}`
          : `${common.en.tracks(count)} · the files themselves stay where they were`,
      none: "No files of your own yet",
    },
    mirror: {
      name: "Offline library",
      some: (size: string) =>
        `Likes, playlists and following — ${size}; kept up to date when online`,
      none: "Saved once the library has fully loaded",
      erased: "Saved library erased — it'll load again when you're online",
    },
    sounds: {
      name: "How tracks sound",
      some: (count: number) => `Measured ${common.en.tracks(count)}: loudness, tempo, energy`,
      none: "Nothing measured yet",
      erased: "Measurements erased — tracks will be measured again as they play",
    },
    lyrics: {
      name: "Lyrics",
      some: (found: number, asked: number) =>
        `Found ${countIn("en", found)} of ${countIn("en", asked)} looked up`,
      none: "None looked up yet",
      erased: "Lyrics erased — they'll be found again when you open them",
    },
    diary: {
      name: "Diary",
      some: (plays: number) =>
        `${common.en.plays(plays)} · how long to keep it and erasing it — just below`,
      unreadable: "The diary can't be read",
    },
    folder: {
      name: "App folder",
      show: "Show",
    },
  },
});
