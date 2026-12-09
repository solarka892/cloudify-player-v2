import type { Words } from "@/i18n";

export const shell: Words["shell"] = {
  tabs: {
    home: "Галоўная",
    library: "Бібліятэка",
    files: "Мае файлы",
    diary: "Дзённік",
    settings: "Налады",
  },
  sections: "Раздзелы",
  back: "Назад",
  forward: "Наперад",
  backKeys: "Alt + ←",
  forwardKeys: "Alt + →",
  openOnSoundCloud: "Адкрыць на SoundCloud",
  share: "Падзяліцца",
  openFailed: "Браўзер не адкрыўся",
  account: (name: string) => `Акаўнт ${name}`,
  freePlan: "Бясплатны акаўнт",
  profile: "Мой профіль",
  linkTrap: {
    label: "Лавіць спасылкі",
    hint: "Скапіяваў спасылку SoundCloud і вярнуўся ў акно — Cloudify прапануе яе адкрыць. Буфер чытаецца толькі ў гэты момант, спасылкі не захоўваюцца.",
    found: "Скапіявана спасылка SoundCloud",
    open: "Адкрыць",
  },
  realNames: "Сапраўдныя імёны",
  realNamesHint:
    "Перазалівы паказваюцца з сапраўдным артыстам і назвай, без «ПРЭМ'ЕРА» і «[HQ]»; на SoundCloud нічога не мяняецца",
  theme: "Тэма",
  themes: { dark: "Цёмная", light: "Светлая", system: "Як у сістэме" },
  language: "Мова",
  icon: "Іконка",
  icons: { night: "Ноч", day: "Дзень" },
  iconHint: "Карцінка ў Доку; Finder і Launchpad паказваюць асноўную",
  signOut: "Выйсці з акаўнта",
  parts: {
    page: "Старонка",
    player: "Плэер",
    queue: "Чарга",
    lyrics: "Тэкст песні",
    keys: "Даведка па клавішах",
    desk: "«Наладзіць падборку»",
    sound: "«Гук»",
    // Feminine, because the window fixes this part's gender from the Russian «Командная строка»;
    // «камандны радок» is masculine and would break «…зламалася».
    command: "Камандная панэль",
    full: "«Зараз грае»",
    editor: "«Змяніць трэк»",
  },
};
