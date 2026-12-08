import { area } from "@/i18n/area";

// «Подключения»: Last.fm (скробблинг) and the Discord status. Both optional,
// both off until the person turns them on.

export const connect = area({
  ru: {
    title: "Подключения",
    lastfm: {
      title: "Last.fm",
      about:
        "Записывает в твой профиль Last.fm, что ты слушаешь. Работает по твоему собственному ключу: у Cloudify своего нет.",
      keys: "Ключ и секрет",
      keysSaved:
        "Ключ и секрет сохранены в защищённом хранилище системы. Обратно в окно они не приходят.",
      keysNone:
        "Ключ создаётся бесплатно на last.fm/api/account/create (приложение назови как хочешь). Он и секрет лежат только в защищённом хранилище системы.",
      keyPlaceholder: "API key",
      secretPlaceholder: "Shared secret",
      save: "Сохранить",
      signIn: "Войти",
      signInHint: "Откроется last.fm: разреши доступ и вернись сюда.",
      waiting: "Жду, пока ты разрешишь доступ на last.fm…",
      allowed: "Я разрешил",
      notYet:
        "last.fm пока не получил разрешения. Разреши на открывшейся странице и нажми ещё раз.",
      connectedAs: (user: string) => `Подключено: ${user}`,
      queued: (n: number) => (n > 0 ? ` · ждёт отправки: ${n}` : ""),
      disconnect: "Отключить",
      disconnectHint: "Забывает ключ, секрет и вход.",
      rules:
        "Запись идёт, когда услышана половина трека или 4 минуты; треки короче 30 секунд не считаются. Уходят артист, название, длина и когда началось — больше ничего.",
      failed: (why: string) => `Last.fm не ответил: ${why}`,
    },
    discord: {
      title: "Discord",
      switchName: "Показывать в Discord, что играет",
      switchHint:
        "«Слушает …» в твоём профиле Discord: название, артист, обложка и время. Идёт через приложение Discord на этом компьютере, оно должно быть запущено.",
      idName: "Номер приложения Discord",
      idHint:
        "Создай приложение на discord.com/developers/applications и вставь его Application ID — это не секрет.",
      idPlaceholder: "Application ID",
      needsId: "Включено, но номера приложения нет — статус не покажется.",
    },
    proxy: {
      title: "Закрытые по стране треки",
      about:
        "Если SoundCloud не отдаёт трек в твоём регионе, Cloudify может попробовать ещё раз через твой собственный прокси (посредник в сети). Только для таких треков и только если ты включишь; всё остальное идёт напрямую.",
      switchName: "Пробовать через прокси",
      switchHint:
        "Включай, только если тебе можно ходить через этот прокси. Cloudify сам прокси не ищет и не даёт.",
      addressName: "Адрес прокси",
      addressNone: "Например socks5://127.0.0.1:1080 или http://логин:пароль@хост:порт.",
      placeholder: "socks5://127.0.0.1:1080",
      save: "Сохранить",
      forget: "Убрать",
      test: "Проверить",
      testing: "Проверяю…",
      works: "SoundCloud отвечает через прокси.",
      listNote:
        "С включённым прокси такие треки не серые: нажатие сначала пробует обычный путь, потом прокси. Подборка их сама не берёт.",
      addressSaved: (shown: string) =>
        `Сохранён: ${shown}. Логин и пароль, если они есть, лежат в защищённом хранилище и обратно в окно не приходят.`,
      failed: (why: string) => `Не вышло: ${why}`,
    },
  },
  en: {
    title: "Connections",
    lastfm: {
      title: "Last.fm",
      about:
        "Writes what you listen to into your Last.fm profile. It works with your own key: Cloudify has none of its own.",
      keys: "Key and secret",
      keysSaved:
        "The key and secret are kept in the system's secure storage. They never come back to the window.",
      keysNone:
        "A key is free at last.fm/api/account/create (name the app anything). It and the secret are kept only in the system's secure storage.",
      keyPlaceholder: "API key",
      secretPlaceholder: "Shared secret",
      save: "Save",
      signIn: "Sign in",
      signInHint: "last.fm opens: allow access and come back here.",
      waiting: "Waiting for you to allow access on last.fm…",
      allowed: "I allowed it",
      notYet:
        "last.fm has not got your permission yet. Allow it on the page that opened and press again.",
      connectedAs: (user: string) => `Connected: ${user}`,
      queued: (n: number) => (n > 0 ? ` · waiting to be sent: ${n}` : ""),
      disconnect: "Disconnect",
      disconnectHint: "Forgets the key, the secret and the sign-in.",
      rules:
        "A play is written once half the track or 4 minutes were heard; tracks under 30 seconds do not count. Only the artist, the title, the length and when it started go out.",
      failed: (why: string) => `Last.fm did not answer: ${why}`,
    },
    discord: {
      title: "Discord",
      switchName: "Show what's playing on Discord",
      switchHint:
        "“Listening to …” on your Discord profile: the title, the artist, the cover and the time. It goes through the Discord app on this computer, which must be running.",
      idName: "Discord application ID",
      idHint:
        "Create an application at discord.com/developers/applications and paste its Application ID — it is not a secret.",
      idPlaceholder: "Application ID",
      needsId: "On, but there is no application ID — the status will not show.",
    },
    proxy: {
      title: "Tracks closed by country",
      about:
        "If SoundCloud won't give a track in your region, Cloudify can try again through your own proxy (a go-between on the network). Only for such tracks and only if you turn it on; everything else goes directly.",
      switchName: "Try through the proxy",
      switchHint:
        "Turn it on only if you are allowed to use this proxy. Cloudify neither finds nor provides proxies.",
      addressName: "Proxy address",
      addressNone: "For example socks5://127.0.0.1:1080 or http://user:password@host:port.",
      placeholder: "socks5://127.0.0.1:1080",
      save: "Save",
      forget: "Remove",
      test: "Test",
      testing: "Testing…",
      works: "SoundCloud answers through the proxy.",
      listNote:
        "With the proxy on, such tracks are not greyed out: a press tries the normal way first, then the proxy. The mix never picks them by itself.",
      addressSaved: (shown: string) =>
        `Saved: ${shown}. The user name and password, if any, are kept in the secure storage and never come back to the window.`,
      failed: (why: string) => `It did not work: ${why}`,
    },
  },
});
