import type { Part } from "@/features/problems/words";
import { area } from "@/i18n/area";
import { enPlural, ruPlural } from "@/i18n/plural";

// The words of src/features/problems: what went wrong, why, and what happens
// next. A Russian verb agrees with the part it is about («Плейлисты не
// загрузились», «История не загрузилась», «Плейлист не загрузился»), so a
// sentence about a part takes the whole `Part`; the English is worded so that
// it never has to agree.

type Forms = Record<Part["form"], string>;

/** A part's name and the verb in its form: «Плейлисты» + «не загрузились». */
const said = (part: Part, forms: Forms) => `${part.name} ${forms[part.form]}`;

/** What a part does once it can: «догрузятся сами». */
const byItself = (part: Part) =>
  ({ pl: "догрузятся сами", f: "догрузится сама", m: "догрузится сам", n: "догрузится само" })[
    part.form
  ];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const problems = area({
  ru: {
    /** SoundCloud stopped taking the sign-in. */
    expired: {
      title: "Вход устарел",
      text: "SoundCloud больше не принимает твой вход. Так бывает, если выйти на сайте или сменить пароль. Войди снова: музыка, очередь и библиотека останутся на месте.",
      short: "Вход устарел",
    },
    noConnection: "Нет сети",
    /** A part SoundCloud did not give. */
    notLoaded: (part: Part) =>
      said(part, {
        pl: "не загрузились",
        f: "не загрузилась",
        m: "не загрузился",
        n: "не загрузилось",
      }),
    /** A part the lost network did not let load. */
    notInTime: (part: Part) =>
      said(part, {
        pl: "не успели загрузиться",
        f: "не успела загрузиться",
        m: "не успел загрузиться",
        n: "не успело загрузиться",
      }),
    /** A long list that stopped part way. */
    notAll: (part: Part) =>
      said(part, {
        pl: "загрузились не до конца",
        f: "загрузилась не до конца",
        m: "загрузился не до конца",
        n: "загрузилось не до конца",
      }),
    /** A part of the window that could not show itself. */
    crashed: (part: Part) =>
      said(part, { pl: "сломались", f: "сломалась", m: "сломался", n: "сломалось" }),
    crashText:
      "Эта часть не смогла показаться, остальное работает. Перезапусти её, а если повторится, скопируй подробности для отчёта.",
    offline: (part: Part) => `Нет сети. ${capital(byItself(part))}, как только появится интернет.`,
    wait: "SoundCloud просит подождать",
    /** `secs`: how long SoundCloud asked to wait, when it said. */
    waitText: (part: Part, secs: number | null) =>
      `Слишком много запросов подряд. ${part.name} ${byItself(part)}${secs ? ` через ${secs} с` : " чуть позже"}.`,
    /** Why SoundCloud did not answer as it should, as a sentence; other kinds say it as `ui.errors`. */
    reasons: {
      network: "Нет сети.",
      "bot-filtered":
        "SoundCloud не пустил: сработала его защита от ботов. С входом всё в порядке, попробуй чуть позже.",
      forbidden: "SoundCloud не дал к этому доступа.",
      "not-found": "На SoundCloud этого больше нет: его удалили или скрыли.",
      "not-available": "SoundCloud не отдаёт это здесь: в твоём регионе или без защиты.",
      "client-id":
        "SoundCloud что-то поменял у себя, и подключиться не вышло. Обычно это быстро проходит.",
      decode: "SoundCloud ответил что-то непонятное: похоже, он что-то поменял у себя.",
      api: "SoundCloud ответил ошибкой у себя на сервере. Обычно это быстро проходит.",
      "rate-limited": "SoundCloud просит подождать: слишком много запросов подряд.",
    },
    /** A like SoundCloud did not take. */
    like: {
      title: "Лайк не прошёл",
      what: (track: string) => `Сердечко у «${track}» не поставилось.`,
      blocked: "SoundCloud не пустил лайк",
      blockedText: (track: string) =>
        `Сработала его защита от ботов, и сердечко у «${track}» не поставилось. С входом всё в порядке: попробуй через минуту или сделай это на сайте.`,
    },
    /** An unlike SoundCloud did not take. */
    unlike: {
      title: "Лайк не снялся",
      what: (track: string) => `Сердечко у «${track}» осталось.`,
      blocked: "SoundCloud не дал снять лайк",
      blockedText: (track: string) =>
        `Сработала его защита от ботов, и сердечко у «${track}» осталось. С входом всё в порядке: попробуй через минуту или сделай это на сайте.`,
    },
    /** The parts a query fills (see `partOf`). */
    parts: {
      likes: "Лайки",
      history: "История",
      playlists: "Плейлисты",
      albums: "Альбомы",
      likedPlaylists: "Лайкнутые плейлисты",
      reposts: "Репосты",
      followings: "Подписки",
      library: "Библиотека",
      playlist: "Плейлист",
      feed: "Лента",
      selections: "Подборки SoundCloud",
      artistTop: "Популярное артиста",
      related: "Похожие треки для подборки",
      foundTracks: "Найденные треки",
      foundUsers: "Найденные люди",
      foundPlaylists: "Найденные плейлисты",
      foundAlbums: "Найденные альбомы",
      genres: "Жанры",
      results: "Результаты поиска",
      diary: "Дневник",
      notifications: "Уведомления",
      conversations: "Сообщения",
      thread: "Переписка",
      page: "Часть страницы",
    },
    /** What each Rust command asks SoundCloud for, in the words of «Что спрашивали». */
    asked: {
      session: "Кто вошёл",
      sign_in_with_window: "Вход через окно SoundCloud",
      sign_in_with_token: "Вход по ключу",
      my_likes: "Твои лайки",
      my_playlists: "Твои плейлисты",
      my_albums: "Твои альбомы",
      my_liked_playlists: "Лайкнутые плейлисты",
      my_reposts: "Твои репосты",
      my_followings: "Твои подписки",
      play_history: "История прослушиваний",
      playlist: "Плейлист целиком",
      artist_top_tracks: "Популярное артиста",
      home_selections: "Подборки SoundCloud для главной",
      system_playlist: "Плейлист SoundCloud целиком",
      feed: "Лента от тех, на кого ты подписан",
      like_track: "Лайк",
      unlike_track: "Снять лайк",
      notifications: "Уведомления",
      conversations: "Сообщения",
      conversation_messages: "Переписка",
      unread_conversations: "Сколько сообщений не прочитано",
      search_all: "Поиск",
      search_tracks: "Поиск треков",
      search_track_genres: "Жанры найденных треков",
      search_users: "Поиск людей",
      search_playlists: "Поиск плейлистов",
      search_albums: "Поиск альбомов",
      search_suggestions: "Подсказки поиска",
      stream: "Звук трека",
      waveform: "Волна трека",
      track_station: "Радио по треку",
      artist_station: "Радио артиста",
      related_tracks: "Похожие треки",
      diary_start: "Записать прослушивание в дневник",
      diary_progress: "Записать, докуда дослушал",
      diary_end: "Записать, чем закончилось",
      diary_liked: "Записать лайк в дневник",
      diary_more: "Записать «больше такого» в дневник",
      diary_unreject: "Отменить «не то» в дневнике",
      diary_taste: "Что подборка знает из дневника",
      diary_plays: "Дневник",
      diary_settings: "Настройки дневника",
      diary_keep: "Сколько хранить дневник",
      diary_city: "Город для светового дня",
      diary_forget: "Убрать из дневника",
      diary_clear: "Стереть дневник",
    },
    /** «Подробнее»: what SoundCloud answered, and the report copied from it. */
    details: {
      answer: "Ответ SoundCloud",
      asked: "Что спрашивали",
      when: "Когда",
      responseText: "Текст ответа",
      /** The answer's text, in a copied report. */
      reportText: "Текст",
      /** A command with no words of its own. */
      request: "Запрос",
      crash: "SoundCloud ни при чём: ошибка в самом приложении",
      botFilter: "защита от ботов DataDome",
      network: "Не ответил: нет сети",
      clientId: "Не нашёлся ключ client_id на soundcloud.com",
      decode: "Ответ непонятного вида",
      storage: "SoundCloud ни при чём: файл на этом компьютере",
    },
    /** The status button and «Что не так». */
    status: {
      title: "Что не так",
      count: (n: number) => `${n} ${ruPlural(n, ["проблема", "проблемы", "проблем"])}`,
      signInAgain: "Войти снова",
      back: "Сеть вернулась",
      /** Around the seconds that count down. */
      retryIn: { before: "Повторю сам через", after: "с" },
      restart: "Перезапустить",
      gotIt: "Понятно",
      details: "Подробнее",
      resolvedAt: (time: string) => `прошло в ${time}`,
      allGood:
        "Сейчас всё работает. Если SoundCloud что-то не отдаст, это появится здесь, а кнопка наверху подскажет.",
      past: "Уже прошло",
      copied: "Скопировано",
      copy: "Скопировать для отчёта",
      later: "Позже",
    },
    /** The quiet line over a part that is held; `rest`: about the rest of a long list. */
    held: {
      whatHappened: "что случилось",
      crashed: "Сломалось",
      afterSignIn: (rest: boolean) => `${rest ? "Остальное загрузится" : "Загрузится"} после входа`,
      signInAgain: "войти снова",
      whenOnline: (rest: boolean) =>
        `${rest ? "Остальное догрузится" : "Догрузится"}, когда появится сеть`,
      /** Around the seconds that count down. */
      loadsIn: (rest: boolean) => ({
        before: rest ? "Остальное догрузится через" : "Догрузится через",
        after: "с",
      }),
      failed: (rest: boolean): string => (rest ? "Загрузилось не всё" : "Не загрузилось"),
    },
    /** When even the window's frame breaks. */
    wholeApp: {
      title: "Сломалось",
      text: "Что-то в Cloudify сломалось целиком. Перезапусти окно: вход сохранится, а музыка продолжит с того же места.",
      restart: "Перезапустить окно",
    },
  },
  en: {
    expired: {
      title: "Sign-in expired",
      text: "SoundCloud no longer accepts your sign-in. This happens if you sign out on the website or change your password. Sign in again: your music, queue and library will stay right where they are.",
      short: "Sign-in expired",
    },
    noConnection: "No connection",
    notLoaded: (part: Part) => `${part.name} didn't load`,
    notInTime: (part: Part) => `${part.name} couldn't load`,
    notAll: (part: Part) => `${part.name} didn't fully load`,
    crashed: (part: Part) => `${part.name} crashed`,
    crashText:
      "This part couldn't show itself; everything else works. Restart it, and if it happens again, copy the details for a bug report.",
    offline: () => "No connection. It'll all load on its own once you're back online.",
    wait: "SoundCloud asks you to wait",
    waitText: (part: Part, secs: number | null) =>
      `Too many requests in a row. ${part.name} will load automatically ${secs ? `in ${secs} s` : "a little later"}.`,
    reasons: {
      network: "No connection.",
      "bot-filtered":
        "SoundCloud blocked it: its bot protection kicked in. Your sign-in is fine; try again a little later.",
      forbidden: "SoundCloud didn't allow access to this.",
      "not-found": "This is no longer on SoundCloud: it was deleted or hidden.",
      "not-available":
        "SoundCloud won't serve this here: not in your region, or not without copy protection.",
      "client-id":
        "SoundCloud changed something on its end, and connecting didn't work. This usually clears up quickly.",
      decode:
        "SoundCloud's answer didn't make sense: it seems to have changed something on its end.",
      api: "SoundCloud answered with an error on its server. This usually clears up quickly.",
      "rate-limited": "SoundCloud asks you to wait: too many requests in a row.",
    },
    like: {
      title: "Like didn't go through",
      what: (track: string) => `The heart on “${track}” didn't stick.`,
      blocked: "SoundCloud blocked the like",
      blockedText: (track: string) =>
        `Its bot protection kicked in, so the heart on “${track}” didn't stick. Your sign-in is fine: try again in a minute or do it on the website.`,
    },
    unlike: {
      title: "Unlike didn't go through",
      what: (track: string) => `The heart on “${track}” stayed.`,
      blocked: "SoundCloud wouldn't remove the like",
      blockedText: (track: string) =>
        `Its bot protection kicked in, so the heart on “${track}” stayed. Your sign-in is fine: try again in a minute or do it on the website.`,
    },
    parts: {
      likes: "Likes",
      history: "History",
      playlists: "Playlists",
      albums: "Albums",
      likedPlaylists: "Liked playlists",
      reposts: "Reposts",
      followings: "Following",
      library: "Library",
      playlist: "Playlist",
      feed: "Feed",
      selections: "SoundCloud picks",
      artistTop: "Artist's popular tracks",
      related: "Similar tracks for the mix",
      foundTracks: "Track results",
      foundUsers: "People results",
      foundPlaylists: "Playlist results",
      foundAlbums: "Album results",
      genres: "Genres",
      results: "Search results",
      diary: "Diary",
      notifications: "Notifications",
      conversations: "Messages",
      thread: "Conversation",
      page: "Part of the page",
    },
    asked: {
      session: "Who's signed in",
      sign_in_with_window: "Sign-in through the SoundCloud window",
      sign_in_with_token: "Sign-in with a key",
      my_likes: "Your likes",
      my_playlists: "Your playlists",
      my_albums: "Your albums",
      my_liked_playlists: "Liked playlists",
      my_reposts: "Your reposts",
      my_followings: "People you follow",
      play_history: "Listening history",
      playlist: "The whole playlist",
      artist_top_tracks: "Artist's popular tracks",
      home_selections: "SoundCloud picks for Home",
      system_playlist: "A whole SoundCloud playlist",
      feed: "Feed from people you follow",
      like_track: "Like",
      unlike_track: "Unlike",
      notifications: "Notifications",
      conversations: "Messages",
      conversation_messages: "Conversation",
      unread_conversations: "How many messages are unread",
      search_all: "Search",
      search_tracks: "Track search",
      search_track_genres: "Genres of the tracks found",
      search_users: "People search",
      search_playlists: "Playlist search",
      search_albums: "Album search",
      search_suggestions: "Search suggestions",
      stream: "Track audio",
      waveform: "Track waveform",
      track_station: "Radio from a track",
      artist_station: "Artist radio",
      related_tracks: "Similar tracks",
      diary_start: "Record a play in the diary",
      diary_progress: "Record how far you listened",
      diary_end: "Record how the play ended",
      diary_liked: "Record a like in the diary",
      diary_more: "Record “more like this” in the diary",
      diary_unreject: "Take back “not this” in the diary",
      diary_taste: "What the mix learns from the diary",
      diary_plays: "Diary",
      diary_settings: "Diary settings",
      diary_keep: "How long to keep the diary",
      diary_city: "City for daylight hours",
      diary_forget: "Remove from the diary",
      diary_clear: "Erase the diary",
    },
    details: {
      answer: "SoundCloud's answer",
      asked: "Asked for",
      when: "When",
      responseText: "Response text",
      reportText: "Text",
      request: "Request",
      crash: "Not SoundCloud's fault: a bug in the app itself",
      botFilter: "DataDome bot protection",
      network: "No answer: no connection",
      clientId: "Couldn't find the client_id key on soundcloud.com",
      decode: "An answer in an unexpected format",
      storage: "Not SoundCloud's fault: a file on this computer",
    },
    status: {
      title: "What's wrong",
      count: (n: number) => `${n} ${enPlural(n, ["problem", "problems"])}`,
      signInAgain: "Sign in again",
      back: "Back online",
      retryIn: { before: "Retrying in", after: "s" },
      restart: "Restart",
      gotIt: "Got it",
      details: "Details",
      resolvedAt: (time: string) => `resolved at ${time}`,
      allGood:
        "Everything's working right now. If SoundCloud holds something back, it'll show up here, and the button up top will let you know.",
      past: "Resolved",
      copied: "Copied",
      copy: "Copy for a bug report",
      later: "Later",
    },
    held: {
      whatHappened: "what happened",
      crashed: "Crashed",
      afterSignIn: (rest: boolean) =>
        rest ? "The rest loads after you sign in" : "Loads after you sign in",
      signInAgain: "sign in again",
      whenOnline: (rest: boolean) =>
        rest ? "The rest loads once you're back online" : "Loads once you're back online",
      loadsIn: (rest: boolean) => ({ before: rest ? "The rest loads in" : "Loads in", after: "s" }),
      failed: (rest: boolean) => (rest ? "Not everything loaded" : "Didn't load"),
    },
    wholeApp: {
      title: "Crashed",
      text: "Something in Cloudify crashed completely. Restart the window: you'll stay signed in, and the music will pick up right where it left off.",
      restart: "Restart the window",
    },
  },
});
