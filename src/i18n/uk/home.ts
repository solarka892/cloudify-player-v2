import type { Words } from "@/i18n";
import { common } from "@/i18n/uk/common";

export const home: Words["home"] = {
  parts: {
    mix: "Добірка",
    resume: "«Продовжити»",
    likes: "Лайки",
    playlists: "Плейлисти",
    shelves: "Добірки SoundCloud",
    feed: "Стрічка",
  },
  hero: {
    title: "Добірка",
    offline: "Добірка збереться, щойно з'явиться мережа.",
    signedOut: "Добірка збереться, коли ти знову увійдеш.",
    failed: "Добірка не зібралася: лайки не завантажилися.",
    rules:
      "Поки за правилами: два лайки, потім трек зі станції. Тебе ще не вивчив — учуся з кожним треком, який дослухаєш або пропустиш.",
    learning: (plays: number, of: number) =>
      `Учуся на твоєму щоденнику: ${plays} із ${of} прослуховувань. Поки правила важливіші за те, що я вивчив.`,
    learned: (plays: number) =>
      `Добираю за твоїм щоденником — ${common.plays(plays)}. Пропущене сюди не повернеться.`,
    unreadable: "Щоденник зараз не читається, тому за правилами: два лайки, потім трек зі станції.",
    noLikes: "Поки нема з чого зібрати: постав пару лайків на SoundCloud — і добірка з'явиться.",
    needsMeasured: (activity: string) =>
      `Для «${activity}» потрібні треки з виміряним темпом і гучністю — поки таких мало. Застосунок міряє кожен трек, який грає.`,
    noneWhilePlaying:
      "Такого не знайшлося серед твоїх лайків і схожих треків — добірка грає як раніше.",
    none: "Не знайшлося такого серед твоїх лайків і схожих треків. Спробуй інший настрій.",
    gathering: "Збираю з твоїх лайків та історії…",
    pause: "Пауза",
    play: "Слухати добірку",
    next: "Далі",
    notThis: "Не те — більше не пропонувати",
    notThisHint: "Не те — більше не пропонувати, і схожого менше",
    tune: "Налаштувати добірку",
    moods: "Настрій добірки",
    mood: "Настрій…",
    moodHint: "Настрій і чим зайнятий — у «Налаштувати добірку»",
  },
  resume: {
    title: "Продовжити",
    nowPlaying: (at: string) => `Зараз грає · ${at}`,
    stopped: (day: string, at: string) => `Зупинився ${day} на ${at}`,
    played: (day: string) => `Слухав ${day}`,
    pause: (title: string) => `Пауза: ${title}`,
    resume: (title: string) => `Продовжити: ${title}`,
    empty: "Тут буде трек, на якому ти зупинився.",
  },
  likes: {
    title: "Лайки",
    empty: "Поки немає лайків. Постав серденько треку на SoundCloud — він з'явиться тут.",
    play: (title: string, note: string | null) => `Слухати: ${title}${note ? `, ${note}` : ""}`,
  },
  playlists: {
    title: "Плейлисти",
    empty: "Власних плейлистів поки немає. Збери перший на SoundCloud — він з'явиться тут.",
    nothingPlays: (title: string) => `У «${title}» немає треків, які тут грають`,
    didNotStart: "Плейлист не ввімкнувся",
    didNotLoad: (title: string) => `«${title}» не завантажився.`,
  },
  feed: {
    title: "Стрічка",
    empty:
      "Стрічка поки порожня. Підпишись на когось на SoundCloud — і тут з'являться їхні нові треки та репости.",
    repostedBy: "репост від",
    and: "і",
    andMore: (n: number) => `і ще ${n}`,
    playlist: "Плейлист",
    album: "Альбом",
    openPlaylist: (title: string) => `Відкрити плейлист «${title}»`,
    openAlbum: (title: string) => `Відкрити альбом «${title}»`,
  },
  rows: {
    buzzing: "Артисти, за якими варто стежити",
    curated: "Кураторські добірки",
    trending: "Тренди за жанрами",
    more: "Ще того, що тобі подобається",
    madeFor: "Зібрано для тебе",
    mixedFor: "Мікси для тебе",
    stations: "Станції SoundCloud",
  },
  fromSoundCloud: "Від SoundCloud",
};
