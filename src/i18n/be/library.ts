import type { Words } from "@/i18n";
import { common } from "@/i18n/be/common";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

const be = (n: number) => countIn("be", n);

const beTracks = common.tracks;

/** «4 разы»: the number and its word never part at a line's end. */
const beTimes = (n: number) => `${n}\u00a0${ruPlural(n, ["раз", "разы", "разоў"])}`;

const BE_MONTHS = [
  "Студзень",
  "Люты",
  "Сакавік",
  "Красавік",
  "Май",
  "Чэрвень",
  "Ліпень",
  "Жнівень",
  "Верасень",
  "Кастрычнік",
  "Лістапад",
  "Снежань",
];

export const library: Words["library"] = {
  sections: {
    all: "Бібліятэка",
    likes: "Лайкі",
    playlists: "Плэйлісты",
    albums: "Альбомы",
    reposts: "Рэпосты",
    followings: "Падпіскі",
    stations: "Станцыі",
    history: "Гісторыя",
    downloads: "Спампоўкі",
    files: "Мае файлы",
    later: "Пазней",
  },
  chips: { label: "Раздзелы бібліятэкі", all: "Усё" },
  parts: { artist: "Старонка артыста", track: "Старонка трэка" },
  stage: {
    toStart: "У пачатак спісу",
    toEnd: "У канец спісу",
    toEndLoading: (done: number, total: number) =>
      `У канец спісу — загружана ${be(done)} з ${be(total)}`,
    found: (shown: number, total: number) => `${be(shown)} з ${be(total)}`,
    clear: "Ачысціць",
    noMatch: (query: string) => `Нічога не знайшлося па «${query}». Паспрабуй частку слова.`,
  },
  sort: {
    label: "Парадак",
    options: {
      added: "Як дададзена",
      oldest: "Спачатку старыя",
      title: "Па назве",
      artist: "Па артысце",
      duration: "Па даўжыні",
      size: "Па колькасці трэкаў",
      name: "Па імені",
    },
  },
  shuffle: {
    all: (count: number | null) => (count ? `Перамяшаць усе ${be(count)}` : "Перамяшаць усё"),
    found: "Перамяшаць знойдзенае",
  },
  wall: {
    found: (n: number) => `знайшлося ${be(n)}`,
    loaded: (done: number, total: number) => `загружана ${be(done)} з ${be(total)}`,
  },
  tiles: {
    open: (title: string) => `Адкрыць «${title}»`,
    play: (title: string) => `Слухаць «${title}»`,
    radio: (name: string) => `Уключыць радыё ${name}`,
  },
  tile: {
    play: (title: string, playing: boolean, badge: string | null) =>
      `${playing ? "Паўза" : "Слухаць"}: ${title}${badge ? `, ${badge}` : ""}`,
    preview: "Go+ · 30 с",
    like: "У лайкі",
    unlike: "Прыбраць з лайкаў",
    likeTrack: (title: string) => `У лайкі: ${title}`,
    unlikeTrack: (title: string) => `Прыбраць з лайкаў: ${title}`,
    more: "Яшчэ",
    moreFor: (title: string) => `Яшчэ: ${title}`,
    uploadedAs: (shown: string, uploaded: string) => `${shown} · загружана як «${uploaded}»`,
  },
  handle: {
    label: (list: string) => `${list} па часе`,
    month: (month: number, year: number) => `${BE_MONTHS[month]} ${year}`,
  },
  menu: {
    label: (title: string) => `Дзеянні з трэкам ${title}`,
    playNext: "Граць наступным",
    removeOwn: "Прыбраць з «Маіх файлаў»",
    removedOwn: (title: string) =>
      `Прыбраў «${title}» з маіх файлаў — твой файл на камп'ютары не крануты`,
    openTrack: "Адкрыць трэк",
    addToPlaylist: "Дадаць у плэйліст…",
    deleteDownload: "Выдаліць спампаванае",
    pauseRunning: (percent: number) => `Паўза · спампавана ${percent} %`,
    pauseQueued: "Паўза · чакае чаргі",
    resume: "Працягнуць спампоўку",
    again: "Спампаваць зноў",
    download: "Спампаваць",
    cancel: "Скасаваць спампоўку",
    asUploaded: "Як загружана",
    realName: "Сапраўднае імя",
    radio: "Радыё па трэку",
    fromTrack: "Падборка па трэку",
    fromTrackWait: "Падборка яшчэ збіраецца — паспрабуй праз пару секунд",
    toArtist: "Перайсці да артыста",
    copied: "Спасылка на трэк скапіявана",
  },
  copyLink: "Скапіяваць спасылку",
  copyFailed: "Не атрымалася скапіяваць спасылку",
  nothingToPlay: "Тут няма чаго ўключыць: ніводзін трэк не грае ў гэтай праграме",
  failed: {
    trackRadio: {
      title: "Радыё па трэку не ўключылася",
      what: (title: string) => `Радыё па «${title}» не загрузілася.`,
    },
    artistRadio: {
      title: "Радыё артыста не ўключылася",
      what: (name: string) => `Радыё ${name} не загрузілася.`,
    },
    playlist: {
      title: "Плэйліст не ўключыўся",
      what: (title: string) => `«${title}» не загрузіўся.`,
    },
  },
  playlistsAndAlbums: "Плэйлісты і альбомы",
  overview: {
    find: "Знайсці ў сябе",
    foundPlaylists: "Знойдзеныя плэйлісты",
    foundPeople: "Знойдзеныя падпіскі",
    foundLikes: "Знойдзеныя лайкі",
    latestLikes: "Апошнія лайкі",
    latestReposts: "Апошнія рэпосты",
    saved: "Спампаваныя трэкі",
  },
  likes: {
    find: "Знайсці ў лайках",
    empty: "Пакуль няма лайкаў. Пастаў сэрцайка трэку на SoundCloud — ён з'явіцца тут.",
    cleanup: (n: number) => `Чыстка лайкаў: ${beTracks(n)} ты амаль заўсёды прапускаеш`,
    removed: (title: string) => `Прыбраў з лайкаў: ${title}`,
    removedMany: (n: number) => `Прыбраў з лайкаў ${beTracks(n)}`,
    undo: "Вярнуць",
    added: (title: string) => `У лайках: ${title}`,
  },
  playlists: {
    find: "Знайсці плэйліст",
    empty: "Плэйлістаў пакуль няма: ні сваіх, ні лайкнутых. Ствары першы — кнопка вышэй.",
  },
  albums: {
    find: "Знайсці альбом",
    empty: "Альбомаў пакуль няма. Лайкні альбом на SoundCloud — ён з'явіцца тут.",
  },
  reposts: {
    shuffle: "Перамяшаць рэпосты",
    find: "Знайсці ў рэпостах",
    empty: "Рэпостаў пакуль няма. Зрабі рэпост трэка на SoundCloud — ён з'явіцца тут.",
    tracks: "Трэкі",
    tracksLabel: "Рэпосты: трэкі",
    playlistsLabel: "Рэпосты: плэйлісты",
  },
  followings: {
    find: "Знайсці ў падпісках",
    empty: "Ты пакуль ні на каго не падпісаны.",
  },
  stations: {
    find: "Знайсці станцыю",
    title: "Радыё тваіх артыстаў",
    gathering: "Збіраю станцыі з лайкаў…",
    empty: "Станцыі з'явяцца, калі ў лайках будзе хоць бы два трэкі аднаго артыста.",
    // «у» is written «ў» after a vowel: «3 трэкі ў лайках», «5 трэкаў у лайках».
    line: (n: number) => `${beTracks(n)} ${ruPlural(n, ["у", "ў", "у"])} лайках`,
  },
  history: {
    shuffle: "Перамяшаць гісторыю",
    find: "Знайсці ў гісторыі",
    title: "Нядаўна грала",
    empty: "Гісторыя пустая: SoundCloud пакуль не памятае, што ты слухаў.",
  },
  playlist: {
    album: "Альбом",
    playlist: "Плэйліст",
    play: "Слухаць",
    shuffle: "Перамяшаць",
    from: (title: string) => `з «${title}»`,
    like: "У бібліятэку",
    unlike: "Прыбраць з бібліятэкі",
    repost: "Рэпостнуць",
    unrepost: "Прыбраць рэпост",
    albumLinkCopied: "Спасылка на альбом скапіявана",
    playlistLinkCopied: "Спасылка на плэйліст скапіявана",
    findInAlbum: "Знайсці ў альбоме",
    findInPlaylist: "Знайсці ў плэйлісце",
    empty: (title: string) => `У «${title}» пакуль няма трэкаў, якія аддае SoundCloud.`,
  },
  cleanup: {
    title: "Чыстка лайкаў",
    lead: "Што ты лайкнуў, але амаль заўсёды прапускаеш — па тваім дзённіку. Па адным: слухай кавалачак і вырашай. Стрэлкі ← → або змахні картку.",
    nothing:
      "Чысціць няма чаго: лайкі, якія ты слухаў, ты даслухоўваеш. Як толькі нейкі пачнеш кідаць у першыя секунды, ён з'явіцца тут.",
    place: (at: number, of: number) => `${be(at)} з ${be(of)}`,
    remove: "Прыбраць",
    keep: "Пакінуць",
    skip: "Вырашу потым",
    removeTitle: "Прыбраць з лайкаў (←)",
    keepTitle: "Пакінуць у лайках (→)",
    skipTitle: "Не вырашаць зараз (↓)",
    undo: "Вярнуць",
    undoTitle: "Вярнуць папярэднюю картку (⌘Z)",
    undoTitleOther: "Вярнуць папярэднюю картку (Ctrl+Z)",
    undoRelike: "Лайк ужо зняты на SoundCloud: «Вярнуць» паставіць яго зноў, і ён стане першым",
    piece: {
      play: "Слухаць кавалачак (прабел)",
      pause: "Паўза (прабел)",
      again: "Яшчэ раз (прабел)",
      loading: "Загружаю кавалачак",
      failed: "Кавалачак не грае",
    },
    honest: "«Прыбраць» здымае лайк на SoundCloud праз 7 секунд — да гэтага яго можна вярнуць.",
    done: {
      title: "Гатова",
      line: (removed: number, kept: number, skipped: number) =>
        [
          removed > 0 || kept === 0 ? `прыбраў ${be(removed)}` : null,
          kept > 0 ? `пакінуў ${be(kept)}` : null,
          skipped > 0 ? `адклаў ${be(skipped)}` : null,
        ]
          .filter(Boolean)
          .join(", "),
      stayed: (n: number) =>
        `${beTracks(n)} ${ruPlural(n, ["застаўся", "засталіся", "засталіся"])} ў лайках: SoundCloud не даў прыбраць (глядзі «Што не так») або ты націснуў «Вярнуць».`,
      rest: "Пакінутыя не прапаную яшчэ тры месяцы.",
      back: "Вярнуцца ў лайкі",
    },
    why: (plays: number, early: number, rejected: number) =>
      [
        early > 0 ? `прапускаў у першыя секунды ${beTimes(early)} з ${plays}` : null,
        rejected === 1 ? "націскаў «не тое»" : null,
        rejected > 1 ? `«не тое» ${beTimes(rejected)}` : null,
        "ні разу не даслухаў",
      ]
        .filter(Boolean)
        .join(", "),
  },
};
