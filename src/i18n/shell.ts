import { area } from "@/i18n/area";

// The window's frame: the top bar, its tabs, the account menu.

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
    signOut: "Выйти из аккаунта",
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
    signOut: "Sign out",
  },
});
