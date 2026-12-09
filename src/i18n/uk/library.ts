import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";
import { common } from "@/i18n/uk/common";

const uk = (n: number) => countIn("uk", n);

const ukTracks = common.tracks;

const UK_MONTHS = [
  "Січень",
  "Лютий",
  "Березень",
  "Квітень",
  "Травень",
  "Червень",
  "Липень",
  "Серпень",
  "Вересень",
  "Жовтень",
  "Листопад",
  "Грудень",
];

export const library: Words["library"] = {
  sections: {
    all: "Бібліотека",
    likes: "Лайки",
    playlists: "Плейлисти",
    albums: "Альбоми",
    reposts: "Репости",
    followings: "Підписки",
    stations: "Станції",
    history: "Історія",
    downloads: "Завантаження",
    files: "Мої файли",
    later: "Пізніше",
  },
  chips: { label: "Розділи бібліотеки", all: "Усе" },
  parts: { artist: "Сторінка артиста", track: "Сторінка треку" },
  stage: {
    toStart: "На початок списку",
    toEnd: "У кінець списку",
    toEndLoading: (done: number, total: number) =>
      `У кінець списку — завантажено ${uk(done)} із ${uk(total)}`,
    found: (shown: number, total: number) => `${uk(shown)} із ${uk(total)}`,
    clear: "Очистити",
    noMatch: (query: string) => `Нічого не знайшлося за «${query}». Спробуй частину слова.`,
  },
  sort: {
    label: "Порядок",
    options: {
      added: "Як додано",
      oldest: "Спочатку старі",
      title: "За назвою",
      artist: "За артистом",
      duration: "За тривалістю",
      size: "За кількістю треків",
      name: "За іменем",
    },
  },
  shuffle: {
    all: (count: number | null) => (count ? `Перемішати всі ${uk(count)}` : "Перемішати всі"),
    found: "Перемішати знайдене",
  },
  wall: {
    found: (n: number) => `знайшлося ${uk(n)}`,
    loaded: (done: number, total: number) => `завантажено ${uk(done)} із ${uk(total)}`,
  },
  tiles: {
    open: (title: string) => `Відкрити «${title}»`,
    play: (title: string) => `Слухати «${title}»`,
    radio: (name: string) => `Увімкнути радіо ${name}`,
  },
  tile: {
    play: (title: string, playing: boolean, badge: string | null) =>
      `${playing ? "Пауза" : "Слухати"}: ${title}${badge ? `, ${badge}` : ""}`,
    preview: "Go+ · 30 с",
    like: "У лайки",
    unlike: "Прибрати з лайків",
    likeTrack: (title: string) => `У лайки: ${title}`,
    unlikeTrack: (title: string) => `Прибрати з лайків: ${title}`,
    more: "Ще",
    moreFor: (title: string) => `Ще: ${title}`,
    uploadedAs: (shown: string, uploaded: string) => `${shown} · завантажено як «${uploaded}»`,
  },
  handle: {
    label: (list: string) => `${list} за часом`,
    month: (month: number, year: number) => `${UK_MONTHS[month]} ${year}`,
  },
  menu: {
    label: (title: string) => `Дії з треком ${title}`,
    playNext: "Грати наступним",
    removeOwn: "Прибрати з «Моїх файлів»",
    removedOwn: (title: string) =>
      `Прибрав «${title}» з моїх файлів — твій файл на комп'ютері не чіпали`,
    openTrack: "Відкрити трек",
    addToPlaylist: "Додати до плейлиста…",
    deleteDownload: "Видалити завантажене",
    pauseRunning: (percent: number) => `Пауза · завантажено ${percent} %`,
    pauseQueued: "Пауза · чекає на чергу",
    resume: "Продовжити завантаження",
    again: "Завантажити знову",
    download: "Завантажити",
    cancel: "Скасувати завантаження",
    asUploaded: "Як завантажено",
    realName: "Справжнє ім'я",
    radio: "Радіо за треком",
    fromTrack: "Добірка за треком",
    fromTrackWait: "Добірка ще збирається — спробуй за пару секунд",
    toArtist: "Перейти до артиста",
    copied: "Посилання на трек скопійовано",
  },
  copyLink: "Скопіювати посилання",
  copyFailed: "Не вдалося скопіювати посилання",
  nothingToPlay: "Тут нічого вмикати: жоден трек не грає в цьому застосунку",
  failed: {
    trackRadio: {
      title: "Радіо за треком не ввімкнулося",
      what: (title: string) => `Радіо за «${title}» не завантажилося.`,
    },
    artistRadio: {
      title: "Радіо артиста не ввімкнулося",
      what: (name: string) => `Радіо ${name} не завантажилося.`,
    },
    playlist: {
      title: "Плейлист не ввімкнувся",
      what: (title: string) => `«${title}» не завантажився.`,
    },
  },
  playlistsAndAlbums: "Плейлисти й альбоми",
  overview: {
    find: "Знайти в себе",
    foundPlaylists: "Знайдені плейлисти",
    foundPeople: "Знайдені підписки",
    foundLikes: "Знайдені лайки",
    latestLikes: "Останні лайки",
    latestReposts: "Останні репости",
    saved: "Завантажені треки",
  },
  likes: {
    find: "Знайти в лайках",
    empty: "Поки немає лайків. Постав серденько треку на SoundCloud — він з'явиться тут.",
    cleanup: (n: number) => `Чистка лайків: ${ukTracks(n)} ти майже завжди пропускаєш`,
    removed: (title: string) => `Прибрав з лайків: ${title}`,
    removedMany: (n: number) => `Прибрав з лайків ${ukTracks(n)}`,
    undo: "Повернути",
    added: (title: string) => `У лайках: ${title}`,
  },
  playlists: {
    find: "Знайти плейлист",
    empty: "Плейлистів поки немає: ні власних, ні лайкнутих. Створи перший — кнопка вище.",
  },
  albums: {
    find: "Знайти альбом",
    empty: "Альбомів поки немає. Лайкни альбом на SoundCloud — він з'явиться тут.",
  },
  reposts: {
    shuffle: "Перемішати репости",
    find: "Знайти в репостах",
    empty: "Репостів поки немає. Зроби репост треку на SoundCloud — він з'явиться тут.",
    tracks: "Треки",
    tracksLabel: "Репости: треки",
    playlistsLabel: "Репости: плейлисти",
  },
  followings: {
    find: "Знайти в підписках",
    empty: "Ти поки ні на кого не підписаний.",
  },
  stations: {
    find: "Знайти станцію",
    title: "Радіо твоїх артистів",
    gathering: "Збираю станції з лайків…",
    empty: "Станції з'являться, коли в лайках буде хоча б два треки одного артиста.",
    line: (n: number) => `${ukTracks(n)} у лайках`,
  },
  history: {
    shuffle: "Перемішати історію",
    find: "Знайти в історії",
    title: "Нещодавно грало",
    empty: "Історія порожня: SoundCloud поки не пам'ятає, що ти слухав.",
  },
  playlist: {
    album: "Альбом",
    playlist: "Плейлист",
    play: "Слухати",
    shuffle: "Перемішати",
    from: (title: string) => `з «${title}»`,
    like: "У бібліотеку",
    unlike: "Прибрати з бібліотеки",
    repost: "Зробити репост",
    unrepost: "Прибрати репост",
    albumLinkCopied: "Посилання на альбом скопійовано",
    playlistLinkCopied: "Посилання на плейлист скопійовано",
    findInAlbum: "Знайти в альбомі",
    findInPlaylist: "Знайти в плейлисті",
    empty: (title: string) => `У «${title}» поки немає треків, які віддає SoundCloud.`,
  },
  cleanup: {
    title: "Чистка лайків",
    lead: "Що ти лайкнув, але майже завжди пропускаєш — за твоїм щоденником. По одному: слухай шматочок і вирішуй. Стрілки ← → або змахни картку.",
    nothing:
      "Чистити нічого: лайки, які ти слухав, ти дослуховуєш. Щойно якийсь почнеш кидати в перші секунди, він з'явиться тут.",
    place: (at: number, of: number) => `${uk(at)} із ${uk(of)}`,
    remove: "Прибрати",
    keep: "Залишити",
    skip: "Вирішу потім",
    removeTitle: "Прибрати з лайків (←)",
    keepTitle: "Залишити в лайках (→)",
    skipTitle: "Не вирішувати зараз (↓)",
    undo: "Повернути",
    undoTitle: "Повернути попередню картку (⌘Z)",
    undoTitleOther: "Повернути попередню картку (Ctrl+Z)",
    undoRelike:
      "Лайк уже знято на SoundCloud: «Повернути» поставить його заново, і він стане першим",
    piece: {
      play: "Слухати шматочок (пробіл)",
      pause: "Пауза (пробіл)",
      again: "Ще раз (пробіл)",
      loading: "Завантажую шматочок",
      failed: "Шматочок не грає",
    },
    honest: "«Прибрати» знімає лайк на SoundCloud через 7 секунд — до цього його можна повернути.",
    done: {
      title: "Готово",
      line: (removed: number, kept: number, skipped: number) =>
        [
          removed > 0 || kept === 0 ? `прибрав ${uk(removed)}` : null,
          kept > 0 ? `залишив ${uk(kept)}` : null,
          skipped > 0 ? `відклав ${uk(skipped)}` : null,
        ]
          .filter(Boolean)
          .join(", "),
      stayed: (n: number) =>
        `${ukTracks(n)} ${ruPlural(n, ["залишився", "залишилися", "залишилися"])} у лайках: SoundCloud не дав прибрати (дивись «Що не так») або ти натиснув «Повернути».`,
      rest: "Залишені не запропоную ще три місяці.",
      back: "Повернутися до лайків",
    },
    why: (plays: number, early: number, rejected: number) =>
      [
        early > 0 ? `пропускав у перші секунди ${common.times(early)} із ${plays}` : null,
        rejected === 1 ? "натискав «не те»" : null,
        rejected > 1 ? `«не те» ${common.times(rejected)}` : null,
        "жодного разу не дослухав",
      ]
        .filter(Boolean)
        .join(", "),
  },
};
