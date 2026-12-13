import type { Words } from "@/i18n";

// Browsers by their own names: never translated.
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
  disclaimer: "Неафіцыйны кліент. Не звязаны з SoundCloud. Карыстайся на свой страх і рызыку.",
  pitch:
    "Твае лайкі, плэйлісты і падборка з таго, што ты слухаеш, — у асобным акне, без укладак і рэкламы.",
  expired: "Уваход састарэў: SoundCloud больш не прымае стары ключ. Увайдзі зноў.",
  signIn: "Увайсці праз SoundCloud",
  viaBrowser: "Праз браўзер",
  viaToken: "Уставіць ключ уручную",
  guest: {
    go: "Увайсці без акаўнта",
    hint: "Свае файлы і спампаванае, без SoundCloud. Увайсці можна потым, у меню аватара.",
    name: "Госць",
    signIn: "Увайсці ў SoundCloud",
  },
  privacy:
    "Пароль уводзіцца на сайце SoundCloud — праграма яго не бачыць. Cloudify захоўвае толькі ключ уваходу, у звязцы ключоў сістэмы, і адпраўляе яго толькі ў SoundCloud.",
  window: {
    title: "Уваход у SoundCloud",
    waiting: "Чакаю ўваход у акне SoundCloud…",
    opening:
      "Адкрыецца старонка ўваходу SoundCloud. Увайдзі там як звычайна — акно закрыецца само.",
    closed: "Акно закрылася да ўваходу. Можна паспрабаваць яшчэ раз.",
    closedCaptcha: "Акно закрылася да ўваходу. Калі перашкаджала капча — увайдзі праз браўзер.",
    linuxCaptcha:
      "На Linux акно SoundCloud часта сустракае капчу, якую не прайсці. Тады ўвайдзі праз браўзер ці ўстаў ключ.",
  },
  token: {
    label: "Ключ уваходу",
    cookie: "(cookie oauth_token)",
    checking: "Правяраю…",
    submit: "Увайсці",
    hint: "На soundcloud.com, дзе ты ўжо ўвайшоў: інструменты распрацоўшчыка → Application (Сховішча) → Cookies → soundcloud.com → значэнне oauth_token.",
    refused: "SoundCloud не прыняў гэты ключ — хутчэй за ўсё, ён састарэў. Скапіюй свежы.",
  },
  browser: {
    intro:
      "Cloudify адкрые soundcloud.com у браўзеры. Увайдзі там як звычайна — уваход падхопіцца сам. Калі ты там ужо ўвайшоў, усё адбудзецца адразу.",
    looking: "Гляджу, якія браўзеры ёсць…",
    none: "Браўзера, з якога можна ўвайсці, тут няма. Падыдзе Firefox — ці ўвайдзі праз акно SoundCloud.",
    names: { ...BROWSERS, yandex: "Яндэкс Браўзер" },
    states: {
      ready: "Можна ўвайсці",
      "needs-access": "macOS хавае яго файлы — патрэбны поўны доступ да дыска",
      "never-opened": "Ні разу не адкрываўся — адкрый яго хоць бы раз",
      encrypted: "Не выйдзе: ён шыфруе ўваход, яго не прачытаць",
    },
    waiting: (browser: string) => `Чакаю ўваход у ${browser}…`,
    signInWith: (browser: string) => `Увайсці праз ${browser}`,
    signIn: "Увайсці",
    openSettings: "Адкрыць налады",
    diskAccess:
      "«Поўны доступ да дыска» — у Сістэмных наладах, у раздзеле «Канфідэнцыяльнасць і бяспека». Уключы там Cloudify і вярніся сюды; калі не дапамагло, перазапусці яго.",
    diskAccessDev: "Пакуль Cloudify запушчаны з тэрмінала, доступ патрэбны самому тэрміналу.",
    noDiskAccess:
      "macOS не пусціў Cloudify да файлаў браўзера. Дай яму поўны доступ да дыска — кнопка вышэй.",
    notOpened: "Браўзер не адкрыўся. Паспрабуй яшчэ раз ці ўвайдзі іншым спосабам.",
    timedOut: "За дзесяць хвілін уваход так і не з'явіўся. Можна паспрабаваць яшчэ раз.",
  },
  unreachable: {
    offline: "Няма сувязі",
    busy: "Хвілінку",
    kept: (why: string) =>
      `${why} Уваход захаваны — як толькі SoundCloud адкажа, усё будзе на месцы.`,
    retry: "Паспрабаваць зноў",
  },
};
