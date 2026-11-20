import { area } from "@/i18n/area";

// The window's frame: the top bar, its tabs, the account menu, and the parts
// of the window that may break on their own.

export const shell = area({
  ru: {
    tabs: { home: "Главная", library: "Библиотека", diary: "Дневник" },
    sections: "Разделы",
    account: (name: string) => `Аккаунт ${name}`,
    freePlan: "Бесплатный аккаунт",
    keys: "Горячие клавиши",
    storage: "Хранилище",
    realNames: "Настоящие имена",
    realNamesHint:
      "Перезаливы показываются с настоящим артистом и названием, без «ПРЕМЬЕРА» и «[HQ]»; на SoundCloud ничего не меняется",
    theme: "Тема",
    themes: { dark: "Тёмная", light: "Светлая", system: "Как в системе" },
    language: "Язык",
    icon: "Иконка",
    icons: { night: "Ночь", day: "День" },
    iconHint: "Картинка в Доке; Finder и Launchpad показывают основную",
    signOut: "Выйти из аккаунта",
    /** The window's parts, as «Что не так» names one that broke («Очередь сломалась»). */
    parts: {
      page: "Страница",
      player: "Плеер",
      queue: "Очередь",
      lyrics: "Текст песни",
      keys: "Справка по клавишам",
      desk: "«Настроить подборку»",
      sound: "«Звук»",
      command: "Командная строка",
      full: "«Сейчас играет»",
      storage: "«Хранилище»",
    },
  },
  en: {
    tabs: { home: "Home", library: "Library", diary: "Diary" },
    sections: "Sections",
    account: (name: string) => `Account ${name}`,
    freePlan: "Free account",
    keys: "Keyboard shortcuts",
    storage: "Storage",
    realNames: "Real names",
    realNamesHint:
      "Re-uploads show the real artist and title, without “PREMIERE” and “[HQ]”; nothing changes on SoundCloud",
    theme: "Theme",
    themes: { dark: "Dark", light: "Light", system: "System" },
    language: "Language",
    icon: "Icon",
    icons: { night: "Night", day: "Day" },
    iconHint: "The picture in the Dock; the Finder and Launchpad show the main one",
    signOut: "Sign out",
    parts: {
      page: "Page",
      player: "Player",
      queue: "Queue",
      lyrics: "Lyrics",
      keys: "Keyboard shortcuts",
      desk: "“Tune the mix”",
      sound: "“Sound”",
      command: "Command line",
      full: "“Now playing”",
      storage: "“Storage”",
    },
  },
});
