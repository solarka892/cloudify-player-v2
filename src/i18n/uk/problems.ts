import type { Part } from "@/features/problems/words";
import type { Words } from "@/i18n";
import { ruPlural } from "@/i18n/plural";

// A Ukrainian verb agrees with the part it is about («Плейлисти не
// завантажилися», «Історія не завантажилась», «Плейлист не завантажився»), so
// a sentence about a part takes the whole `Part`.

type Forms = Record<Part["form"], string>;

/** A part's name and the verb in its form: «Плейлисти» + «не завантажилися». */
const said = (part: Part, forms: Forms) => `${part.name} ${forms[part.form]}`;

/** What a part does once it can: «дозавантажаться самі». */
const byItself = (part: Part) =>
  ({
    pl: "дозавантажаться самі",
    f: "дозавантажиться сама",
    m: "дозавантажиться сам",
    n: "дозавантажиться саме",
  })[part.form];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const problems: Words["problems"] = {
  expired: {
    title: "Вхід застарів",
    text: "SoundCloud більше не приймає твій вхід. Так буває, якщо вийти на сайті або змінити пароль. Увійди знову: музика, черга і бібліотека залишаться на місці.",
    short: "Вхід застарів",
  },
  noConnection: "Немає мережі",
  notLoaded: (part: Part) =>
    said(part, {
      pl: "не завантажилися",
      f: "не завантажилась",
      m: "не завантажився",
      n: "не завантажилось",
    }),
  notInTime: (part: Part) =>
    said(part, {
      pl: "не встигли завантажитися",
      f: "не встигла завантажитися",
      m: "не встиг завантажитися",
      n: "не встигло завантажитися",
    }),
  notAll: (part: Part) =>
    said(part, {
      pl: "завантажилися не до кінця",
      f: "завантажилась не до кінця",
      m: "завантажився не до кінця",
      n: "завантажилось не до кінця",
    }),
  crashed: (part: Part) =>
    said(part, { pl: "зламалися", f: "зламалась", m: "зламався", n: "зламалось" }),
  crashText:
    "Ця частина не змогла показатися, решта працює. Перезапусти її, а якщо повториться, скопіюй подробиці для звіту.",
  offline: (part: Part) => `Немає мережі. ${capital(byItself(part))}, щойно з'явиться інтернет.`,
  wait: "SoundCloud просить зачекати",
  waitText: (part: Part, secs: number | null) =>
    `Забагато запитів поспіль. ${part.name} ${byItself(part)}${secs ? ` через ${secs} с` : " трохи згодом"}.`,
  reasons: {
    network: "Немає мережі.",
    "bot-filtered":
      "SoundCloud не пустив: спрацював його захист від ботів. З входом усе гаразд, спробуй трохи згодом.",
    forbidden: "SoundCloud не дав до цього доступу.",
    "not-found": "На SoundCloud цього більше немає: його видалили або приховали.",
    "not-available": "SoundCloud не віддає це тут: у твоєму регіоні або без захисту.",
    "client-id":
      "SoundCloud щось змінив у себе, і підключитися не вийшло. Зазвичай це швидко минає.",
    decode: "SoundCloud відповів щось незрозуміле: схоже, він щось змінив у себе.",
    api: "SoundCloud відповів помилкою у себе на сервері. Зазвичай це швидко минає.",
    "rate-limited": "SoundCloud просить зачекати: забагато запитів поспіль.",
  },
  like: {
    title: "Лайк не пройшов",
    what: (track: string) => `Серденько в «${track}» не поставилося.`,
    blocked: "SoundCloud не пустив лайк",
    blockedText: (track: string) =>
      `Спрацював його захист від ботів, і серденько в «${track}» не поставилося. З входом усе гаразд: спробуй за хвилину або зроби це на сайті.`,
  },
  unlike: {
    title: "Лайк не вдалося зняти",
    what: (track: string) => `Серденько в «${track}» залишилося.`,
    blocked: "SoundCloud не дав зняти лайк",
    blockedText: (track: string) =>
      `Спрацював його захист від ботів, і серденько в «${track}» залишилося. З входом усе гаразд: спробуй за хвилину або зроби це на сайті.`,
  },
  parts: {
    likes: "Лайки",
    history: "Історія",
    playlists: "Плейлисти",
    albums: "Альбоми",
    likedPlaylists: "Лайкнуті плейлисти",
    reposts: "Репости",
    followings: "Підписки",
    library: "Бібліотека",
    playlist: "Плейлист",
    feed: "Стрічка",
    selections: "Добірки SoundCloud",
    artistTop: "Популярне артиста",
    related: "Схожі треки для добірки",
    foundTracks: "Знайдені треки",
    foundUsers: "Знайдені люди",
    foundPlaylists: "Знайдені плейлисти",
    foundAlbums: "Знайдені альбоми",
    genres: "Жанри",
    genreTracks: "Треки жанру",
    results: "Результати пошуку",
    diary: "Щоденник",
    notifications: "Сповіщення",
    page: "Частина сторінки",
  },
  asked: {
    session: "Хто ввійшов",
    sign_in_with_window: "Вхід через вікно SoundCloud",
    sign_in_with_token: "Вхід за ключем",
    my_likes: "Твої лайки",
    my_playlists: "Твої плейлисти",
    my_albums: "Твої альбоми",
    my_liked_playlists: "Лайкнуті плейлисти",
    my_reposts: "Твої репости",
    my_followings: "Твої підписки",
    play_history: "Історія прослуховувань",
    playlist: "Плейлист повністю",
    artist_top_tracks: "Популярне артиста",
    home_selections: "Добірки SoundCloud для головної",
    system_playlist: "Плейлист SoundCloud повністю",
    feed: "Стрічка від тих, на кого ти підписаний",
    like_track: "Лайк",
    unlike_track: "Зняти лайк",
    notifications: "Сповіщення",
    search_all: "Пошук",
    search_tracks: "Пошук треків",
    search_track_genres: "Жанри знайдених треків",
    search_users: "Пошук людей",
    search_playlists: "Пошук плейлистів",
    search_albums: "Пошук альбомів",
    genre_recent: "Нове в жанрі",
    genre_popular: "Популярне в жанрі",
    search_suggestions: "Підказки пошуку",
    stream: "Звук треку",
    waveform: "Хвиля треку",
    track_station: "Радіо за треком",
    artist_station: "Радіо артиста",
    related_tracks: "Схожі треки",
    diary_start: "Записати прослуховування в щоденник",
    diary_progress: "Записати, докуди дослухав",
    diary_end: "Записати, чим закінчилося",
    diary_liked: "Записати лайк у щоденник",
    diary_more: "Записати «більше такого» у щоденник",
    diary_unreject: "Скасувати «не те» у щоденнику",
    diary_taste: "Що добірка знає зі щоденника",
    diary_plays: "Щоденник",
    diary_settings: "Налаштування щоденника",
    diary_keep: "Скільки зберігати щоденник",
    diary_city: "Місто для світлового дня",
    diary_forget: "Прибрати зі щоденника",
    diary_clear: "Стерти щоденник",
  },
  details: {
    answer: "Відповідь SoundCloud",
    asked: "Що питали",
    when: "Коли",
    responseText: "Текст відповіді",
    reportText: "Текст",
    request: "Запит",
    crash: "SoundCloud ні до чого: помилка в самому застосунку",
    botFilter: "захист від ботів DataDome",
    network: "Не відповів: немає мережі",
    clientId: "Не знайшовся ключ client_id на soundcloud.com",
    decode: "Відповідь незрозумілого вигляду",
    storage: "SoundCloud ні до чого: файл на цьому комп'ютері",
  },
  status: {
    title: "Що не так",
    count: (n: number) => `${n} ${ruPlural(n, ["проблема", "проблеми", "проблем"])}`,
    signInAgain: "Увійти знову",
    back: "Мережа повернулася",
    retryIn: { before: "Повторю сам через", after: "с" },
    restart: "Перезапустити",
    gotIt: "Зрозуміло",
    details: "Докладніше",
    resolvedAt: (time: string) => `минуло о ${time}`,
    allGood:
      "Зараз усе працює. Якщо SoundCloud щось не віддасть, це з'явиться тут, а кнопка нагорі підкаже.",
    past: "Уже минуло",
    copied: "Скопійовано",
    copy: "Скопіювати для звіту",
    later: "Пізніше",
  },
  held: {
    whatHappened: "що сталося",
    crashed: "Зламалося",
    afterSignIn: (rest: boolean) => `${rest ? "Решта завантажиться" : "Завантажиться"} після входу`,
    signInAgain: "увійти знову",
    whenOnline: (rest: boolean) =>
      `${rest ? "Решта дозавантажиться" : "Дозавантажиться"}, коли з'явиться мережа`,
    loadsIn: (rest: boolean) => ({
      before: rest ? "Решта дозавантажиться через" : "Дозавантажиться через",
      after: "с",
    }),
    failed: (rest: boolean): string => (rest ? "Завантажилося не все" : "Не завантажилося"),
  },
  wholeApp: {
    title: "Зламалося",
    text: "Щось у Cloudify зламалося цілком. Перезапусти вікно: вхід збережеться, а музика продовжить із того самого місця.",
    restart: "Перезапустити вікно",
  },
};
