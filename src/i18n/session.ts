import { area } from "@/i18n/area";

// The words of src/features/session: the ways in, and the screen that waits
// for SoundCloud.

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

export const session = area({
  ru: {
    disclaimer: "Неофициальный клиент. Не связан с SoundCloud. Используй на свой страх и риск.",
    pitch:
      "Твои лайки, плейлисты и подборка из того, что ты слушаешь, — в отдельном окне, без вкладок и рекламы.",
    expired: "Вход устарел: SoundCloud больше не принимает старый ключ. Войди заново.",
    signIn: "Войти через SoundCloud",
    viaBrowser: "Через браузер",
    viaToken: "Вставить ключ вручную",
    guest: {
      go: "Войти без аккаунта",
      hint: "Свои файлы и скачанное, без SoundCloud. Войти можно потом, в меню аватара.",
      name: "Гость",
      signIn: "Войти в SoundCloud",
    },
    privacy:
      "Пароль вводится на сайте SoundCloud — приложение его не видит. Cloudify хранит только ключ входа, в связке ключей системы, и отправляет его только в SoundCloud.",
    /** SoundCloud's own sign-in page, in a window of its own. */
    window: {
      /** The window's title, which Rust puts on it. */
      title: "Вход в SoundCloud",
      waiting: "Жду вход в окне SoundCloud…",
      opening: "Откроется страница входа SoundCloud. Войди там как обычно — окно закроется само.",
      closed: "Окно закрылось до входа. Можно попробовать ещё раз.",
      closedCaptcha: "Окно закрылось до входа. Если мешала капча — войди через браузер.",
      linuxCaptcha:
        "На Linux окно SoundCloud часто встречает капчу, которую не пройти. Тогда войди через браузер или вставь ключ.",
    },
    /** A key copied from soundcloud.com by hand. */
    token: {
      label: "Ключ входа",
      cookie: "(cookie oauth_token)",
      checking: "Проверяю…",
      submit: "Войти",
      hint: "На soundcloud.com, где ты уже вошёл: инструменты разработчика → Application (Хранилище) → Cookies → soundcloud.com → значение oauth_token.",
      refused: "SoundCloud не принял этот ключ — скорее всего, он устарел. Скопируй свежий.",
    },
    /** Sign-in through the person's own browser. */
    browser: {
      intro:
        "Cloudify откроет soundcloud.com в браузере. Войди там как обычно — вход заберётся сам. Если ты там уже вошёл, всё случится сразу.",
      looking: "Смотрю, какие браузеры есть…",
      none: "Браузера, из которого можно войти, тут нет. Подойдёт Firefox — или войди через окно SoundCloud.",
      names: { ...BROWSERS, yandex: "Яндекс Браузер" },
      /** What each browser can do, said before anything is tried. */
      states: {
        ready: "Можно войти",
        "needs-access": "macOS прячет его файлы — нужен полный доступ к диску",
        "never-opened": "Ни разу не открывался — открой его хотя бы раз",
        encrypted: "Не выйдет: он шифрует вход, его не прочитать",
      },
      waiting: (browser: string) => `Жду вход в ${browser}…`,
      signInWith: (browser: string) => `Войти через ${browser}`,
      signIn: "Войти",
      openSettings: "Открыть настройки",
      diskAccess:
        "«Полный доступ к диску» — в Системных настройках, в разделе «Конфиденциальность и безопасность». Включи там Cloudify и вернись сюда; если не помогло, перезапусти его.",
      /** Added in development only. */
      diskAccessDev: "Пока Cloudify запущен из терминала, доступ нужен самому терминалу.",
      noDiskAccess:
        "macOS не пустил Cloudify к файлам браузера. Дай ему полный доступ к диску — кнопка выше.",
      notOpened: "Браузер не открылся. Попробуй ещё раз или войди другим способом.",
      timedOut: "За десять минут вход так и не появился. Можно попробовать ещё раз.",
    },
    /** Signed in, but SoundCloud cannot be asked right now. */
    unreachable: {
      offline: "Нет связи",
      busy: "Минутку",
      /** `why`: what went wrong, as a sentence. */
      kept: (why: string) =>
        `${why} Вход сохранён — как только SoundCloud ответит, всё будет на месте.`,
      retry: "Попробовать снова",
    },
  },
  en: {
    disclaimer: "Unofficial client. Not affiliated with SoundCloud. Use at your own risk.",
    pitch:
      "Your likes, your playlists and a mix of what you listen to — in a window of its own, with no tabs and no ads.",
    expired: "Sign-in expired: SoundCloud no longer accepts the old key. Sign in again.",
    signIn: "Sign in with SoundCloud",
    viaBrowser: "With a browser",
    viaToken: "Paste a key manually",
    guest: {
      go: "Continue without an account",
      hint: "Your own files and downloads, without SoundCloud. Sign in later from the avatar menu.",
      name: "Guest",
      signIn: "Sign in to SoundCloud",
    },
    privacy:
      "You type your password on SoundCloud's website — the app never sees it. Cloudify keeps only the sign-in key, in your system's keychain, and sends it nowhere but SoundCloud.",
    window: {
      title: "Sign in to SoundCloud",
      waiting: "Waiting for sign-in in the SoundCloud window…",
      opening:
        "SoundCloud's sign-in page will open. Sign in there as usual — the window will close by itself.",
      closed: "The window closed before you signed in. You can try again.",
      closedCaptcha:
        "The window closed before you signed in. If a captcha got in the way, sign in with a browser.",
      linuxCaptcha:
        "On Linux, the SoundCloud window often runs into a captcha that can't be passed. If so, sign in with a browser or paste a key.",
    },
    token: {
      label: "Sign-in key",
      cookie: "(the oauth_token cookie)",
      checking: "Checking…",
      submit: "Sign in",
      hint: "On soundcloud.com, where you're already signed in: developer tools → Application (or Storage) → Cookies → soundcloud.com → the oauth_token value.",
      refused: "SoundCloud didn't accept this key — it has most likely expired. Copy a fresh one.",
    },
    browser: {
      intro:
        "Cloudify will open soundcloud.com in your browser. Sign in there as usual — the sign-in is picked up by itself. If you're already signed in there, it all happens at once.",
      looking: "Looking for browsers…",
      none: "There's no browser here to sign in from. Firefox will do — or sign in through the SoundCloud window.",
      names: { ...BROWSERS, yandex: "Yandex Browser" },
      states: {
        ready: "Ready to sign in",
        "needs-access": "macOS hides its files — Full Disk Access needed",
        "never-opened": "Never opened — open it at least once",
        encrypted: "Won't work: it encrypts its sign-in, so it can't be read",
      },
      waiting: (browser: string) => `Waiting for sign-in in ${browser}…`,
      signInWith: (browser: string) => `Sign in with ${browser}`,
      signIn: "Sign in",
      openSettings: "Open settings",
      diskAccess:
        "“Full Disk Access” is in System Settings, under “Privacy & Security”. Turn Cloudify on there and come back; if that doesn't help, restart it.",
      diskAccessDev: "While Cloudify runs from a terminal, the terminal itself needs the access.",
      noDiskAccess:
        "macOS didn't let Cloudify read the browser's files. Give it Full Disk Access — the button is above.",
      notOpened: "The browser didn't open. Try again or sign in another way.",
      timedOut: "No sign-in showed up in ten minutes. You can try again.",
    },
    unreachable: {
      offline: "Offline",
      busy: "Hold on",
      kept: (why: string) =>
        `${why} You're still signed in — as soon as SoundCloud answers, everything will be back.`,
      retry: "Try again",
    },
  },
});
