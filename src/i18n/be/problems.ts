import type { Part } from "@/features/problems/words";
import type { Words } from "@/i18n";
import { ruPlural } from "@/i18n/plural";

// A Belarusian verb agrees with the part it is about («Плэйлісты не
// загрузіліся», «Гісторыя не загрузілася», «Плэйліст не загрузіўся»), so a
// sentence about a part takes the whole `Part`.

type Forms = Record<Part["form"], string>;

/** A part's name and the verb in its form: «Плэйлісты» + «не загрузіліся». */
const said = (part: Part, forms: Forms) => `${part.name} ${forms[part.form]}`;

/** What a part does once it can: «дагрузяцца самі». */
const byItself = (part: Part) =>
  ({
    pl: "дагрузяцца самі",
    f: "дагрузіцца сама",
    m: "дагрузіцца сам",
    n: "дагрузіцца само",
  })[part.form];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const problems: Words["problems"] = {
  expired: {
    title: "Уваход састарэў",
    text: "SoundCloud больш не прымае твой уваход. Так бывае, калі выйсці на сайце або змяніць пароль. Увайдзі зноў: музыка, чарга і бібліятэка застануцца на месцы.",
    short: "Уваход састарэў",
  },
  noConnection: "Няма сеткі",
  notLoaded: (part: Part) =>
    said(part, {
      pl: "не загрузіліся",
      f: "не загрузілася",
      m: "не загрузіўся",
      n: "не загрузілася",
    }),
  notInTime: (part: Part) =>
    said(part, {
      pl: "не паспелі загрузіцца",
      f: "не паспела загрузіцца",
      m: "не паспеў загрузіцца",
      n: "не паспела загрузіцца",
    }),
  notAll: (part: Part) =>
    said(part, {
      pl: "загрузіліся не да канца",
      f: "загрузілася не да канца",
      m: "загрузіўся не да канца",
      n: "загрузілася не да канца",
    }),
  crashed: (part: Part) =>
    said(part, { pl: "зламаліся", f: "зламалася", m: "зламаўся", n: "зламалася" }),
  crashText:
    "Гэтая частка не змагла паказацца, астатняе працуе. Перазапусці яе, а калі паўторыцца, скапіюй падрабязнасці для справаздачы.",
  offline: (part: Part) => `Няма сеткі. ${capital(byItself(part))}, як толькі з'явіцца інтэрнэт.`,
  wait: "SoundCloud просіць пачакаць",
  waitText: (part: Part, secs: number | null) =>
    `Занадта шмат запытаў запар. ${part.name} ${byItself(part)}${secs ? ` праз ${secs} с` : " крыху пазней"}.`,
  reasons: {
    network: "Няма сеткі.",
    "bot-filtered":
      "SoundCloud не пусціў: спрацавала яго абарона ад ботаў. З уваходам усё ў парадку, паспрабуй крыху пазней.",
    forbidden: "SoundCloud не даў да гэтага доступу.",
    "not-found": "На SoundCloud гэтага больш няма: яго выдалілі або схавалі.",
    "not-available": "SoundCloud не аддае гэта тут: у тваім рэгіёне або без абароны.",
    "client-id":
      "SoundCloud нешта памяняў у сябе, і падключыцца не атрымалася. Звычайна гэта хутка праходзіць.",
    decode: "SoundCloud адказаў нешта незразумелае: падобна, ён нешта памяняў у сябе.",
    api: "SoundCloud адказаў памылкай у сябе на серверы. Звычайна гэта хутка праходзіць.",
    "rate-limited": "SoundCloud просіць пачакаць: занадта шмат запытаў запар.",
  },
  like: {
    title: "Лайк не прайшоў",
    what: (track: string) => `Сардэчка ў «${track}» не паставілася.`,
    blocked: "SoundCloud не пусціў лайк",
    blockedText: (track: string) =>
      `Спрацавала яго абарона ад ботаў, і сардэчка ў «${track}» не паставілася. З уваходам усё ў парадку: паспрабуй праз хвіліну або зрабі гэта на сайце.`,
  },
  unlike: {
    title: "Лайк не зняўся",
    what: (track: string) => `Сардэчка ў «${track}» засталося.`,
    blocked: "SoundCloud не даў зняць лайк",
    blockedText: (track: string) =>
      `Спрацавала яго абарона ад ботаў, і сардэчка ў «${track}» засталося. З уваходам усё ў парадку: паспрабуй праз хвіліну або зрабі гэта на сайце.`,
  },
  parts: {
    likes: "Лайкі",
    history: "Гісторыя",
    playlists: "Плэйлісты",
    albums: "Альбомы",
    likedPlaylists: "Лайкнутыя плэйлісты",
    reposts: "Рэпосты",
    followings: "Падпіскі",
    library: "Бібліятэка",
    playlist: "Плэйліст",
    feed: "Стужка",
    selections: "Падборкі SoundCloud",
    artistTop: "Папулярнае артыста",
    related: "Падобныя трэкі для падборкі",
    foundTracks: "Знойдзеныя трэкі",
    foundUsers: "Знойдзеныя людзі",
    foundPlaylists: "Знойдзеныя плэйлісты",
    foundAlbums: "Знойдзеныя альбомы",
    genres: "Жанры",
    genreTracks: "Трэкі жанру",
    results: "Вынікі пошуку",
    diary: "Дзённік",
    notifications: "Апавяшчэнні",
    page: "Частка старонкі",
  },
  asked: {
    session: "Хто ўвайшоў",
    sign_in_with_window: "Уваход праз акно SoundCloud",
    sign_in_with_token: "Уваход па ключы",
    my_likes: "Твае лайкі",
    my_playlists: "Твае плэйлісты",
    my_albums: "Твае альбомы",
    my_liked_playlists: "Лайкнутыя плэйлісты",
    my_reposts: "Твае рэпосты",
    my_followings: "Твае падпіскі",
    play_history: "Гісторыя праслухоўванняў",
    playlist: "Плэйліст цалкам",
    artist_top_tracks: "Папулярнае артыста",
    home_selections: "Падборкі SoundCloud для галоўнай",
    system_playlist: "Плэйліст SoundCloud цалкам",
    feed: "Стужка ад тых, на каго ты падпісаны",
    like_track: "Лайк",
    unlike_track: "Зняць лайк",
    notifications: "Апавяшчэнні",
    search_all: "Пошук",
    search_tracks: "Пошук трэкаў",
    search_track_genres: "Жанры знойдзеных трэкаў",
    search_users: "Пошук людзей",
    search_playlists: "Пошук плэйлістаў",
    search_albums: "Пошук альбомаў",
    genre_recent: "Новае ў жанры",
    genre_popular: "Папулярнае ў жанры",
    search_suggestions: "Падказкі пошуку",
    stream: "Гук трэка",
    waveform: "Хваля трэка",
    track_station: "Радыё па трэку",
    artist_station: "Радыё артыста",
    related_tracks: "Падобныя трэкі",
    diary_start: "Запісаць праслухоўванне ў дзённік",
    diary_progress: "Запісаць, дакуль даслухаў",
    diary_end: "Запісаць, чым скончылася",
    diary_liked: "Запісаць лайк у дзённік",
    diary_more: "Запісаць «больш такога» ў дзённік",
    diary_unreject: "Скасаваць «не тое» ў дзённіку",
    diary_taste: "Што падборка ведае з дзённіка",
    diary_plays: "Дзённік",
    diary_settings: "Налады дзённіка",
    diary_keep: "Колькі захоўваць дзённік",
    diary_city: "Горад для светлавога дня",
    diary_forget: "Прыбраць з дзённіка",
    diary_clear: "Сцерці дзённік",
  },
  details: {
    answer: "Адказ SoundCloud",
    asked: "Што пыталі",
    when: "Калі",
    responseText: "Тэкст адказу",
    reportText: "Тэкст",
    request: "Запыт",
    crash: "SoundCloud ні пры чым: памылка ў самой праграме",
    botFilter: "абарона ад ботаў DataDome",
    network: "Не адказаў: няма сеткі",
    clientId: "Не знайшоўся ключ client_id на soundcloud.com",
    decode: "Адказ незразумелага выгляду",
    storage: "SoundCloud ні пры чым: файл на гэтым камп'ютары",
  },
  status: {
    title: "Што не так",
    count: (n: number) => `${n} ${ruPlural(n, ["праблема", "праблемы", "праблем"])}`,
    signInAgain: "Увайсці зноў",
    back: "Сетка вярнулася",
    retryIn: { before: "Паўтару сам праз", after: "с" },
    restart: "Перазапусціць",
    gotIt: "Зразумела",
    details: "Падрабязней",
    resolvedAt: (time: string) => `прайшло а ${time}`,
    allGood:
      "Зараз усё працуе. Калі SoundCloud нешта не аддасць, гэта з'явіцца тут, а кнопка ўверсе падкажа.",
    past: "Ужо прайшло",
    copied: "Скапіявана",
    copy: "Скапіяваць для справаздачы",
    later: "Пазней",
  },
  held: {
    whatHappened: "што здарылася",
    crashed: "Зламалася",
    afterSignIn: (rest: boolean) => `${rest ? "Астатняе загрузіцца" : "Загрузіцца"} пасля ўваходу`,
    signInAgain: "увайсці зноў",
    whenOnline: (rest: boolean) =>
      `${rest ? "Астатняе дагрузіцца" : "Дагрузіцца"}, калі з'явіцца сетка`,
    loadsIn: (rest: boolean) => ({
      before: rest ? "Астатняе дагрузіцца праз" : "Дагрузіцца праз",
      after: "с",
    }),
    failed: (rest: boolean): string => (rest ? "Загрузілася не ўсё" : "Не загрузілася"),
  },
  wholeApp: {
    title: "Зламалася",
    text: "Нешта ў Cloudify зламалася цалкам. Перазапусці акно: уваход захаваецца, а музыка працягне з таго ж месца.",
    restart: "Перазапусціць акно",
  },
};
