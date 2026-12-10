import type { Words } from "@/i18n";

/** Browsers by their own names: never translated. */
const BROWSERS = {
  firefox: "Firefox",
  librewolf: "LibreWolf",
  waterfox: "Waterfox",
  zen: "Zen",
  floorp: "Floorp",
  safari: "Safari",
  chrome: "Google Chrome",
  edge: "Microsoft Edge",
  brave: "Brave",
  arc: "Arc",
  opera: "Opera",
  vivaldi: "Vivaldi",
  chromium: "Chromium",
};

export const session: Words["session"] = {
  disclaimer: "Неофіційний клієнт. Не пов'язаний із SoundCloud. Користуйся на свій страх і ризик.",
  pitch:
    "Твої лайки, плейлисти та добірка з того, що ти слухаєш, — в окремому вікні, без вкладок і реклами.",
  expired: "Вхід застарів: SoundCloud більше не приймає старий ключ. Увійди знову.",
  signIn: "Увійти через SoundCloud",
  viaBrowser: "Через браузер",
  viaToken: "Вставити ключ вручну",
  guest: {
    go: "Увійти без акаунта",
    hint: "Свої файли й завантажене, без SoundCloud. Увійти можна потім, у меню аватара.",
    name: "Гість",
    signIn: "Увійти в SoundCloud",
  },
  privacy:
    "Пароль вводиться на сайті SoundCloud — застосунок його не бачить. Cloudify зберігає лише ключ входу, в в'язці ключів системи, і надсилає його тільки до SoundCloud.",
  window: {
    title: "Вхід у SoundCloud",
    waiting: "Чекаю на вхід у вікні SoundCloud…",
    opening:
      "Відкриється сторінка входу SoundCloud. Увійди там як зазвичай — вікно закриється саме.",
    closed: "Вікно закрилося до входу. Можна спробувати ще раз.",
    closedCaptcha: "Вікно закрилося до входу. Якщо заважала капча — увійди через браузер.",
    linuxCaptcha:
      "На Linux вікно SoundCloud часто зустрічає капчу, яку не пройти. Тоді увійди через браузер або встав ключ.",
  },
  token: {
    label: "Ключ входу",
    cookie: "(cookie oauth_token)",
    checking: "Перевіряю…",
    submit: "Увійти",
    hint: "На soundcloud.com, де ти вже увійшов: інструменти розробника → Application (Сховище) → Cookies → soundcloud.com → значення oauth_token.",
    refused: "SoundCloud не прийняв цей ключ — найімовірніше, він застарів. Скопіюй свіжий.",
  },
  browser: {
    intro:
      "Cloudify відкриє soundcloud.com у браузері. Увійди там як зазвичай — вхід забереться сам. Якщо ти там уже ввійшов, усе станеться одразу.",
    looking: "Дивлюся, які браузери є…",
    none: "Браузера, з якого можна ввійти, тут немає. Підійде Firefox — або увійди через вікно SoundCloud.",
    names: { ...BROWSERS, yandex: "Яндекс Браузер" },
    states: {
      ready: "Можна ввійти",
      "needs-access": "macOS ховає його файли — потрібен повний доступ до диска",
      "never-opened": "Жодного разу не відкривався — відкрий його хоча б раз",
      encrypted: "Не вийде: він шифрує вхід, його не прочитати",
    },
    waiting: (browser: string) => `Чекаю на вхід у ${browser}…`,
    signInWith: (browser: string) => `Увійти через ${browser}`,
    signIn: "Увійти",
    openSettings: "Відкрити налаштування",
    diskAccess:
      "«Повний доступ до диска» — у Системних налаштуваннях, у розділі «Конфіденційність і безпека». Увімкни там Cloudify і повернись сюди; якщо не допомогло, перезапусти його.",
    diskAccessDev: "Поки Cloudify запущено з термінала, доступ потрібен самому терміналу.",
    noDiskAccess:
      "macOS не пустив Cloudify до файлів браузера. Дай йому повний доступ до диска — кнопка вище.",
    notOpened: "Браузер не відкрився. Спробуй ще раз або увійди іншим способом.",
    timedOut: "За десять хвилин вхід так і не з'явився. Можна спробувати ще раз.",
  },
  unreachable: {
    offline: "Немає зв'язку",
    busy: "Хвилинку",
    kept: (why: string) =>
      `${why} Вхід збережено — щойно SoundCloud відповість, усе буде на місці.`,
    retry: "Спробувати знову",
  },
};
