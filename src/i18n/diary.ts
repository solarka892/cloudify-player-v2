import type { PartOfDay, PlaySource, StatsPeriod } from "@/api/types";
import { area } from "@/i18n/area";
import { countIn } from "@/i18n/numbers";
import { enPlural, ruPlural } from "@/i18n/plural";

// The diary: its page, its days and parts of the day, how each play ended and
// where it came from, its two settings, and what it says when one changes.

const ru = (n: number) => countIn("ru", n);
const en = (n: number) => countIn("en", n);
const ruDays = (n: number) => `${ru(n)} ${ruPlural(n, ["день", "дня", "дней"])}`;
const enDays = (n: number) => `${en(n)} ${enPlural(n, ["day", "days"])}`;
/** The diary's records: «12 записей» / "12 entries". */
const ruEntries = (n: number) => `${ru(n)} ${ruPlural(n, ["запись", "записи", "записей"])}`;
const enEntries = (n: number) => `${en(n)} ${enPlural(n, ["entry", "entries"])}`;
/** «чем на прошлой неделе» / "than last week". */
const ruBefore = { week: "на прошлой неделе", month: "в прошлом месяце", year: "в прошлом году" };
const enBefore = { week: "last week", month: "last month", year: "last year" };

/** Where a play came from, by the kind of source; `title` is the playlist, query, artist… */
const sources = (words: Record<PlaySource["kind"], (title: string | null) => string>) => words;

/** A period with one before it to compare against. */
type Compared = Exclude<StatsPeriod, "all">;
/** Where the music came from, by the kind of source, as a short name. */
const kinds = (words: Record<PlaySource["kind"], string>) => words;
/** Russian percent: «62 %», with a non-breaking space. */
const ruPercent = (n: number) => `${n}\u00a0%`;

/** 1 → "1st", 2 → "2nd", 11 → "11th", 23 → "23rd". */
const ordinal = (n: number) => {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
};

export const diary = area({
  ru: {
    title: "Дневник",
    lead: "Что играло в Cloudify — по дням и частям суток, и чем закончился каждый трек. Нажми на строчку — заиграет оттуда.",
    onlyHere: "Только на этом компьютере",
    find: "Найти в дневнике",
    notFound: (find: string) => `В дневнике нет «${find}». Ищется по названию трека и артисту.`,
    empty: {
      title: "Пока здесь пусто",
      text: "Дневник пишется сам с первого звука: каждая строчка — час, трек, откуда он и чем закончился. Ночь, утро, день и вечер соберутся сами. Всё лежит только на этом компьютере.",
      start: "Включить подборку",
    },

    // Days and their parts.
    today: "Сегодня",
    yesterday: "Вчера",
    weekdays: ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"],
    /** «4 ноября», with the year once it is not this one: «4 ноября 2025». */
    date: (day: number, month: number, year: number | null) =>
      `${day} ${
        [
          "января",
          "февраля",
          "марта",
          "апреля",
          "мая",
          "июня",
          "июля",
          "августа",
          "сентября",
          "октября",
          "ноября",
          "декабря",
        ][month]
      }${year === null ? "" : ` ${year}`}`,
    /** A part's block: «Ночь на 4-е» (a night belongs to the day it ends in), «Утро», «День», «Вечер». */
    partName: (part: PartOfDay, day: number): string =>
      part === "night"
        ? `Ночь на ${day}-е`
        : { morning: "Утро", day: "День", evening: "Вечер" }[part],
    /** What the player names a part played again: «ночь на 4-е», «вечер 3 ноября». */
    partTitle: (part: PartOfDay, day: number, date: string): string =>
      part === "night"
        ? `ночь на ${day}-е`
        : `${{ morning: "утро", day: "день", evening: "вечер" }[part]} ${date}`,
    /** A day's plays: «2 ч 10 мин музыки». */
    ofMusic: (heard: string) => `${heard} музыки`,
    underMinute: "меньше минуты",
    /** How long the light lasted: «9 ч 02 мин». */
    lightLength: (hours: number, minutes: number) =>
      `${hours} ч ${String(minutes).padStart(2, "0")} мин`,
    daylight: (length: string) => `светло ${length}`,
    sky: { light: "светло", dusk: "сумерки", dark: "темно" },
    playAgain: (part: string) => `Включить снова: ${part}`,
    playAgainHint: "Включить снова, по порядку",
    moreTracks: (n: number) => `Ещё ${ru(n)} ${ruPlural(n, ["трек", "трека", "треков"])}`,
    days: "Дни",
    /** A day on the strip of days: «Сегодня, 4 ноября: 2 ч 10 мин». */
    stripDay: (day: string, date: string, heard: string | null) =>
      `${day}, ${date}: ${heard ?? "ничего не играло"}`,

    // One play.
    ending: {
      playing: (at: string) => `играет · ${at}`,
      paused: (at: string) => `на паузе · ${at}`,
      finished: "дослушал",
      skipped: (at: string) => `пропустил на ${at}`,
      rejected: (at: string) => `«не то» на ${at}`,
      stopped: (at: string) => `остановил на ${at}`,
    },
    again: "и включил ещё раз",
    liked: "лайкнул",
    more: "попросил больше такого",
    added: "ты добавил",
    source: sources({
      selection: () => "подборка",
      likes: () => "из лайков",
      playlist: (title) => (title ? `«${title}»` : "из плейлиста"),
      history: () => "из истории",
      reposts: () => "из репостов",
      artist: (title) => (title ? `популярное · ${title}` : "популярное артиста"),
      station: (title) => (title ? `радио · ${title}` : "радио"),
      search: (title) => (title ? `поиск «${title}»` : "из поиска"),
      resume: () => "с прошлого раза",
      diary: (title) => (title ? `из дневника · ${title}` : "из дневника"),
      feed: () => "из ленты",
      notifications: () => "из уведомлений",
      messages: (title) => (title ? `из переписки с ${title}` : "из сообщений"),
      downloads: () => "из загрузок",
      files: () => "из своих файлов",
      other: () => "",
    }),
    row: {
      pause: (title: string) => `Пауза: ${title}`,
      resume: (title: string) => `Играть: ${title}`,
      playFrom: (title: string) => `Слушать отсюда: ${title}`,
      forget: (title: string) => `Убрать из дневника: ${title}`,
      forgetHint: "Убрать из дневника",
    },

    // «Статистика»: counts from the diary for a week, month, year or all of it.
    stats: {
      views: "Что показать в дневнике",
      days: "Дни",
      stats: "Статистика",
      periodsLabel: "За какое время",
      periods: { week: "Неделя", month: "Месяц", year: "Год", all: "Всё время" },
      /** Under the big number of hours. */
      heardIn: {
        week: "музыки на этой неделе",
        month: "музыки в этом месяце",
        year: "музыки в этом году",
        all: "музыки за всё время в дневнике",
      },
      /** «На 2 ч больше, чем на прошлой неделе к этому времени». */
      more: (diff: string, period: Compared) =>
        `На ${diff} больше, чем ${ruBefore[period]} к этому времени`,
      less: (diff: string, period: Compared) =>
        `На ${diff} меньше, чем ${ruBefore[period]} к этому времени`,
      same: (period: Compared) => `Столько же, сколько ${ruBefore[period]} к этому времени`,
      noneBefore: (period: Compared) =>
        `${{ week: "На прошлой неделе", month: "В прошлом месяце", year: "В прошлом году" }[period]} к этому времени музыки не было`,
      noCompare: (period: Compared) =>
        `Сравнить пока не с чем: ${ruBefore[period]} дневник ещё не вёлся целиком`,
      /** For all of it: «37 дней в дневнике». */
      kept: (days: number) => `${ruDays(days)} в дневнике`,
      plays: (n: number) => ruPlural(n, ["прослушивание", "прослушивания", "прослушиваний"]),
      different: (n: number) =>
        `${ru(n)} ${ruPlural(n, ["разный трек", "разных трека", "разных треков"])}`,
      /** «5 из 7» over «дней с музыкой». */
      daysOf: (days: number, span: number) => `${ru(days)} из ${ru(span)}`,
      daysWord: (span: number) => `${ruPlural(span, ["дня", "дней", "дней"])} с музыкой`,
      inRow: (n: number) => `${ruPlural(n, ["день", "дня", "дней"])} подряд с музыкой`,
      record: (n: number) => `рекорд — ${ruDays(n)}`,
      isRecord: "это рекорд дневника",

      endings: "Чем заканчивались",
      finishedShare: (percent: number) => `До конца — ${ruPercent(percent)}`,
      ending: {
        finished: "до конца",
        skipped: "пропустил",
        other: "остановил или ещё играет",
      },
      percent: ruPercent,

      artists: "Артисты",
      /** «12 прослушиваний · 1 ч 10 мин». */
      artistFacts: (plays: string, heard: string) => `${plays} · ${heard}`,
      tracks: "Треки",
      /** «3 раза · 10 мин». */
      trackFacts: (times: string, heard: string) => `${times} · ${heard}`,
      /** What the player names the most heard played in a row. */
      topQueue: (period: StatsPeriod) =>
        `самое слушаемое ${{ week: "за неделю", month: "за месяц", year: "за год", all: "за всё время" }[period]}`,

      when: "Когда слушаешь",
      /** «Больше всего — вечером, в пятницу» (a week) / «…, по пятницам». */
      mostWhen: (part: PartOfDay, weekday: number, period: StatsPeriod) =>
        `Больше всего — ${{ night: "ночью", morning: "утром", day: "днём", evening: "вечером" }[part]}, ${
          period === "week"
            ? [
                "в понедельник",
                "во вторник",
                "в среду",
                "в четверг",
                "в пятницу",
                "в субботу",
                "в воскресенье",
              ][weekday]
            : [
                "по понедельникам",
                "по вторникам",
                "по средам",
                "по четвергам",
                "по пятницам",
                "по субботам",
                "по воскресеньям",
              ][weekday]
        }`,
      byHour: "По часам",
      byWeekday: "По дням недели",
      parts: { night: "ночь", morning: "утро", day: "день", evening: "вечер" },
      /** Monday first. */
      weekdaysShort: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
      /** One bar: «19:00–20:00 — 1 ч 10 мин». */
      hourBar: (hour: number, heard: string) =>
        `${String(hour).padStart(2, "0")}:00–${String((hour + 1) % 24).padStart(2, "0")}:00 — ${heard}`,
      dayBar: (day: string, heard: string) => `${day} — ${heard}`,
      nothing: "ничего",
      byStart: "Трек считается в час, когда начал играть.",

      sources: "Откуда музыка",
      kind: kinds({
        selection: "Подборка",
        likes: "Лайки",
        playlist: "Плейлисты",
        history: "История",
        reposts: "Репосты",
        artist: "Популярное артистов",
        station: "Радио",
        search: "Поиск",
        resume: "С прошлого раза",
        diary: "Дневник",
        feed: "Лента",
        notifications: "Уведомления",
        messages: "Сообщения",
        downloads: "Загрузки",
        files: "Свои файлы",
        other: "Другое",
      }),

      empty: {
        title: "Пока мало прослушиваний",
        text: (period: StatsPeriod) =>
          `${
            {
              week: "На этой неделе в дневнике ещё ничего нет.",
              month: "В этом месяце в дневнике ещё ничего нет.",
              year: "В этом году в дневнике ещё ничего нет.",
              all: "Дневник пока пуст.",
            }[period]
          } Статистика считается только по тому, что записано здесь, — включи музыку, и появятся часы, артисты и треки.`,
        all: "Показать за всё время",
      },
    },

    // How long it keeps.
    /** How long, as the chip says it: «30 дней», «год», «всегда». */
    keepFor: (days: number | null) =>
      days === null ? "всегда" : days === 365 ? "год" : ruDays(days),
    /** A choice in the menu: «30 дней», «Год», «Всегда». */
    keepOption: (days: number | null) =>
      days === null ? "Всегда" : days === 365 ? "Год" : ruDays(days),
    keepChip: (how: string) => `Хранить ${how}`,
    /** `null` while it is not known yet. */
    keepLabel: (how: string | null) => `Хранить ${how ?? ""}: сколько хранить дневник`,
    keepPanel: "Сколько хранить дневник",
    keepTitle: "Сколько хранить",
    keepText:
      "Дневник лежит только на этом компьютере и никуда не отправляется. Что старше срока, стирается само.",
    keepList: "Срок",
    records: ruEntries,
    eraseAll: "Стереть дневник",
    eraseAsk: (n: number) => `Сотру ${ruEntries(n)}. Вернуть их будет нельзя.`,
    erase: "Стереть",
    dontErase: "Не надо",

    // Where you are.
    /** The chip: «Свет и темнота: Москва»; `null` for no city yet. */
    light: (place: string | null) => `Свет и темнота: ${place ?? "город не выбран"}`,
    lightLabel: (place: string | null) => `Свет и темнота: ${place ?? "город не выбран"}. Где ты`,
    zoneNote: "по часовому поясу",
    where: "Где ты",
    whereText:
      "По городу считается, когда светло и когда темно, — без интернета. Хватает города, точный адрес не нужен.",
    city: "Город",
    findCity: "Найти город",
    byZone: "По часовому поясу",
    noCity: "Такого города нет в списке — выбери ближайший большой.",
    cityNote: "Город влияет на новые записи; уже записанные остаются как были.",

    // What it says.
    erasedOld: (n: number) => `Стёр ${ruEntries(n)} старше срока`,
    keptForever: "Дневник хранится всегда",
    nothingOld: "Записей старше срока нет: всё на месте",
    keepFailed: { title: "Срок не поменялся", text: "Дневник хранит записи по-прежнему." },
    cityChosen: (city: string) =>
      `Свет и темнота — для города ${city}. Уже записанное остаётся как было`,
    zoneAgain: "Свет и темнота — снова по часовому поясу",
    cityFailed: { title: "Город не сменился", text: "Свет и темнота считаются по-прежнему." },
    erased: "Дневник стёрт. Новые прослушивания будут записываться дальше",
    eraseFailed: { title: "Дневник не стёрся", text: "Записи остались на месте." },
    forgotten: (title: string) => `Убрал из дневника: ${title}`,
    undo: "Вернуть",
    forgetFailed: {
      title: "Запись не убралась",
      text: (title: string) => `«${title}» осталась в дневнике.`,
    },
    writeFailed: {
      title: "Дневник не записывается",
      text: "Прослушивания сейчас не сохраняются, а музыка играет как обычно.",
    },
    gone: "Этот трек здесь больше не играет",
  },
  en: {
    title: "Diary",
    lead: "What played in Cloudify, by day and time of day, and how each track ended. Click a line to play from there.",
    onlyHere: "Only on this computer",
    find: "Find in the diary",
    notFound: (find: string) =>
      `Nothing in the diary matches “${find}”. Search looks at track titles and artists.`,
    empty: {
      title: "Nothing here yet",
      text: "The diary writes itself from the first sound: each line is the hour, the track, where it came from and how it ended. Night, morning, afternoon and evening sort themselves out. It all stays on this computer.",
      start: "Play the mix",
    },

    today: "Today",
    yesterday: "Yesterday",
    weekdays: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    date: (day: number, month: number, year: number | null) =>
      `${
        [
          "January",
          "February",
          "March",
          "April",
          "May",
          "June",
          "July",
          "August",
          "September",
          "October",
          "November",
          "December",
        ][month]
      } ${day}${year === null ? "" : `, ${year}`}`,
    partName: (part: PartOfDay, day: number): string =>
      part === "night"
        ? `Night into the ${ordinal(day)}`
        : { morning: "Morning", day: "Afternoon", evening: "Evening" }[part],
    partTitle: (part: PartOfDay, day: number, date: string): string =>
      part === "night"
        ? `night into the ${ordinal(day)}`
        : `${{ morning: "morning", day: "afternoon", evening: "evening" }[part]} of ${date}`,
    ofMusic: (heard: string) => `${heard} of music`,
    underMinute: "under a minute",
    lightLength: (hours: number, minutes: number) => `${hours} h ${minutes} min`,
    daylight: (length: string) => `${length} of daylight`,
    sky: { light: "daylight", dusk: "dusk", dark: "dark" },
    playAgain: (part: string) => `Play again: ${part}`,
    playAgainHint: "Play again, in order",
    moreTracks: (n: number) => `${en(n)} more ${enPlural(n, ["track", "tracks"])}`,
    days: "Days",
    stripDay: (day: string, date: string, heard: string | null) =>
      `${day}, ${date}: ${heard ?? "nothing played"}`,

    ending: {
      playing: (at: string) => `playing · ${at}`,
      paused: (at: string) => `paused · ${at}`,
      finished: "played to the end",
      skipped: (at: string) => `skipped at ${at}`,
      rejected: (at: string) => `“not this” at ${at}`,
      stopped: (at: string) => `stopped at ${at}`,
    },
    again: "and played it again",
    liked: "liked",
    more: "asked for more like this",
    added: "you added",
    source: sources({
      selection: () => "from the mix",
      likes: () => "from likes",
      playlist: (title) => (title ? `“${title}”` : "from a playlist"),
      history: () => "from history",
      reposts: () => "from reposts",
      artist: (title) => (title ? `popular · ${title}` : "artist's popular tracks"),
      station: (title) => (title ? `radio · ${title}` : "radio"),
      search: (title) => (title ? `search “${title}”` : "from search"),
      resume: () => "from last time",
      diary: (title) => (title ? `from the diary · ${title}` : "from the diary"),
      feed: () => "from the feed",
      notifications: () => "from notifications",
      messages: (title) => (title ? `from a chat with ${title}` : "from messages"),
      downloads: () => "from downloads",
      files: () => "from your files",
      other: () => "",
    }),
    row: {
      pause: (title: string) => `Pause: ${title}`,
      resume: (title: string) => `Play: ${title}`,
      playFrom: (title: string) => `Play from here: ${title}`,
      forget: (title: string) => `Remove from the diary: ${title}`,
      forgetHint: "Remove from the diary",
    },

    stats: {
      views: "What the diary shows",
      days: "Days",
      stats: "Stats",
      periodsLabel: "Time period",
      periods: { week: "Week", month: "Month", year: "Year", all: "All time" },
      heardIn: {
        week: "of music this week",
        month: "of music this month",
        year: "of music this year",
        all: "of music in the diary, all time",
      },
      more: (diff: string, period: Compared) =>
        `${diff} more than ${enBefore[period]} by this time`,
      less: (diff: string, period: Compared) =>
        `${diff} less than ${enBefore[period]} by this time`,
      same: (period: Compared) => `About the same as ${enBefore[period]} by this time`,
      noneBefore: (period: Compared) => `No music ${enBefore[period]} by this time`,
      noCompare: (period: Compared) =>
        `Nothing to compare with yet: the diary doesn't cover all of ${enBefore[period]}`,
      kept: (days: number) => `${enDays(days)} in the diary`,
      plays: (n: number) => enPlural(n, ["play", "plays"]),
      different: (n: number) => `${en(n)} different ${enPlural(n, ["track", "tracks"])}`,
      daysOf: (days: number, span: number) => `${en(days)} of ${en(span)}`,
      daysWord: (span: number) => `${enPlural(span, ["day", "days"])} with music`,
      inRow: (n: number) => `${enPlural(n, ["day", "days"])} in a row with music`,
      record: (n: number) => `record: ${enDays(n)}`,
      isRecord: "the diary's record",

      endings: "How tracks ended",
      finishedShare: (percent: number) => `Played to the end: ${percent}%`,
      ending: {
        finished: "to the end",
        skipped: "skipped",
        other: "stopped or still playing",
      },
      percent: (n: number) => `${n}%`,

      artists: "Artists",
      artistFacts: (plays: string, heard: string) => `${plays} · ${heard}`,
      tracks: "Tracks",
      trackFacts: (times: string, heard: string) => `${times} · ${heard}`,
      topQueue: (period: StatsPeriod) =>
        `most played ${{ week: "this week", month: "this month", year: "this year", all: "of all time" }[period]}`,

      when: "When you listen",
      mostWhen: (part: PartOfDay, weekday: number, period: StatsPeriod) =>
        `Most of all ${{ night: "at night", morning: "in the morning", day: "in the afternoon", evening: "in the evening" }[part]}, ${
          period === "week"
            ? `on ${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][weekday]}`
            : `on ${["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"][weekday]}`
        }`,
      byHour: "By hour",
      byWeekday: "By weekday",
      parts: { night: "night", morning: "morning", day: "afternoon", evening: "evening" },
      weekdaysShort: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
      hourBar: (hour: number, heard: string) =>
        `${String(hour).padStart(2, "0")}:00–${String((hour + 1) % 24).padStart(2, "0")}:00 — ${heard}`,
      dayBar: (day: string, heard: string) => `${day} — ${heard}`,
      nothing: "nothing",
      byStart: "A track counts in the hour it started.",

      sources: "Where the music came from",
      kind: kinds({
        selection: "The mix",
        likes: "Likes",
        playlist: "Playlists",
        history: "History",
        reposts: "Reposts",
        artist: "Artists' popular tracks",
        station: "Radio",
        search: "Search",
        resume: "From last time",
        diary: "The diary",
        feed: "Feed",
        notifications: "Notifications",
        messages: "Messages",
        downloads: "Downloads",
        files: "Your files",
        other: "Other",
      }),

      empty: {
        title: "Not much listening yet",
        text: (period: StatsPeriod) =>
          `${
            {
              week: "Nothing in the diary this week yet.",
              month: "Nothing in the diary this month yet.",
              year: "Nothing in the diary this year yet.",
              all: "The diary is empty so far.",
            }[period]
          } Stats are counted only from what's written here — play some music and the hours, artists and tracks will show up.`,
        all: "Show all time",
      },
    },

    keepFor: (days: number | null) =>
      days === null ? "forever" : days === 365 ? "a year" : enDays(days),
    keepOption: (days: number | null) =>
      days === null ? "Forever" : days === 365 ? "A year" : enDays(days),
    keepChip: (how: string) => `Keep ${how}`,
    keepLabel: (how: string | null) =>
      how === null ? "How long to keep the diary" : `Keep ${how}: how long to keep the diary`,
    keepPanel: "How long to keep the diary",
    keepTitle: "How long to keep",
    keepText:
      "The diary stays on this computer and is never sent anywhere. Anything older than the chosen time is erased on its own.",
    keepList: "Keep for",
    records: enEntries,
    eraseAll: "Erase the diary",
    eraseAsk: (n: number) => `This erases ${enEntries(n)}. It can't be undone.`,
    erase: "Erase",
    dontErase: "Never mind",

    light: (place: string | null) => `Light and dark: ${place ?? "no city chosen"}`,
    lightLabel: (place: string | null) =>
      `Light and dark: ${place ?? "no city chosen"}. Where you are`,
    zoneNote: "by time zone",
    where: "Where you are",
    whereText:
      "The city is used to work out when it's light and when it's dark, offline. A city is enough — no exact address needed.",
    city: "City",
    findCity: "Find a city",
    byZone: "By time zone",
    noCity: "That city isn't on the list — pick the nearest big one.",
    cityNote: "The city affects new entries; ones already written stay as they were.",

    erasedOld: (n: number) => `Erased ${en(n)} old ${enPlural(n, ["entry", "entries"])}`,
    keptForever: "The diary is kept forever",
    nothingOld: "Nothing is that old: everything stays",
    keepFailed: {
      title: "The keep period didn't change",
      text: "The diary keeps entries as before.",
    },
    cityChosen: (city: string) =>
      `Light and dark now follow ${city}. What's already written stays as it was`,
    zoneAgain: "Light and dark follow the time zone again",
    cityFailed: {
      title: "The city didn't change",
      text: "Light and dark are worked out as before.",
    },
    erased: "Diary erased. New plays will still be written down",
    eraseFailed: { title: "The diary wasn't erased", text: "The entries are still there." },
    forgotten: (title: string) => `Removed from the diary: ${title}`,
    undo: "Undo",
    forgetFailed: {
      title: "The entry wasn't removed",
      text: (title: string) => `“${title}” is still in the diary.`,
    },
    writeFailed: {
      title: "The diary isn't recording",
      text: "Plays aren't being saved right now, but the music plays as usual.",
    },
    gone: "This track doesn't play here anymore",
  },
});
