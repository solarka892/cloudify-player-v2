import type { PartOfDay, PlaySource, StatsPeriod } from "@/api/types";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

const be = (n: number) => countIn("be", n);

const beDays = (n: number) => `${be(n)} ${ruPlural(n, ["дзень", "дні", "дзён"])}`;

/** The diary's records: «12 запісаў». */
const beEntries = (n: number) => `${be(n)} ${ruPlural(n, ["запіс", "запісы", "запісаў"])}`;

/** «чым на мінулым тыдні». */
const beBefore = { week: "на мінулым тыдні", month: "у мінулым месяцы", year: "у мінулым годзе" };

/** Where a play came from, by the kind of source; `title` is the playlist, query, artist… */
const sources = (words: Record<PlaySource["kind"], (title: string | null) => string>) => words;

/** A period with one before it to compare against. */
type Compared = Exclude<StatsPeriod, "all">;

/** Where the music came from, by the kind of source, as a short name. */
const kinds = (words: Record<PlaySource["kind"], string>) => words;

/** Belarusian percent: «62 %», with a non-breaking space. */
const bePercent = (n: number) => `${n}\u00a0%`;

export const diary: Words["diary"] = {
  title: "Дзённік",
  lead: "Што грала ў Cloudify — па днях і частках сутак, і чым скончыўся кожны трэк. Націсні на радок — зайграе адтуль.",
  onlyHere: "Толькі на гэтым камп'ютары",
  find: "Знайсці ў дзённіку",
  notFound: (find: string) => `У дзённіку няма «${find}». Шукаецца па назве трэка і імені артыста.`,
  empty: {
    title: "Пакуль тут пуста",
    text: "Дзённік пішацца сам з першага гуку: кожны радок — гадзіна, трэк, адкуль ён і чым скончыўся. Ноч, раніца, дзень і вечар збяруцца самі. Усё ляжыць толькі на гэтым камп'ютары.",
    start: "Уключыць падборку",
  },

  today: "Сёння",
  yesterday: "Учора",
  weekdays: ["Нядзеля", "Панядзелак", "Аўторак", "Серада", "Чацвер", "Пятніца", "Субота"],
  date: (day: number, month: number, year: number | null) =>
    `${day} ${
      [
        "студзеня",
        "лютага",
        "сакавіка",
        "красавіка",
        "мая",
        "чэрвеня",
        "ліпеня",
        "жніўня",
        "верасня",
        "кастрычніка",
        "лістапада",
        "снежня",
      ][month]
    }${year === null ? "" : ` ${year}`}`,
  partName: (part: PartOfDay, day: number): string =>
    part === "night"
      ? `Ноч на ${day}-е`
      : { morning: "Раніца", day: "Дзень", evening: "Вечар" }[part],
  partTitle: (part: PartOfDay, day: number, date: string): string =>
    part === "night"
      ? `ноч на ${day}-е`
      : `${{ morning: "раніца", day: "дзень", evening: "вечар" }[part]} ${date}`,
  ofMusic: (heard: string) => `${heard} музыкі`,
  underMinute: "менш за хвіліну",
  lightLength: (hours: number, minutes: number) =>
    `${hours} гадз ${String(minutes).padStart(2, "0")} хв`,
  daylight: (length: string) => `светла ${length}`,
  sky: { light: "светла", dusk: "прыцемкі", dark: "цёмна" },
  playAgain: (part: string) => `Уключыць зноў: ${part}`,
  playAgainHint: "Уключыць зноў, па парадку",
  moreTracks: (n: number) => `Яшчэ ${be(n)} ${ruPlural(n, ["трэк", "трэкі", "трэкаў"])}`,

  ending: {
    playing: (at: string) => `грае · ${at}`,
    paused: (at: string) => `на паўзе · ${at}`,
    finished: "даслухаў",
    skipped: (at: string) => `прапусціў на ${at}`,
    rejected: (at: string) => `«не тое» на ${at}`,
    stopped: (at: string) => `спыніў на ${at}`,
  },
  again: "і ўключыў яшчэ раз",
  liked: "лайкнуў",
  more: "папрасіў больш такога",
  added: "ты дадаў",
  source: sources({
    selection: () => "падборка",
    likes: () => "з лайкаў",
    playlist: (title) => (title ? `«${title}»` : "з плэйліста"),
    history: () => "з гісторыі",
    reposts: () => "з рэпостаў",
    artist: (title) => (title ? `папулярнае · ${title}` : "папулярнае артыста"),
    station: (title) => (title ? `радыё · ${title}` : "радыё"),
    search: (title) => (title ? `пошук «${title}»` : "з пошуку"),
    resume: () => "з мінулага разу",
    diary: (title) => (title ? `з дзённіка · ${title}` : "з дзённіка"),
    feed: () => "са стужкі",
    notifications: () => "з апавяшчэнняў",
    messages: (title) => (title ? `з перапіскі з ${title}` : "з паведамленняў"),
    downloads: () => "са спамповак",
    files: () => "са сваіх файлаў",
    other: () => "",
  }),
  row: {
    pause: (title: string) => `Паўза: ${title}`,
    resume: (title: string) => `Граць: ${title}`,
    playFrom: (title: string) => `Слухаць адсюль: ${title}`,
    forget: (title: string) => `Прыбраць з дзённіка: ${title}`,
    forgetHint: "Прыбраць з дзённіка",
  },

  stats: {
    views: "Што паказаць у дзённіку",
    days: "Дні",
    stats: "Статыстыка",
    periodsLabel: "За які час",
    periods: { week: "Тыдзень", month: "Месяц", year: "Год", all: "Увесь час" },
    heardIn: {
      week: "музыкі на гэтым тыдні",
      month: "музыкі ў гэтым месяцы",
      year: "музыкі ў гэтым годзе",
      all: "музыкі за ўвесь час у дзённіку",
    },
    more: (diff: string, period: Compared) =>
      `На ${diff} больш, чым ${beBefore[period]} да гэтага часу`,
    less: (diff: string, period: Compared) =>
      `На ${diff} менш, чым ${beBefore[period]} да гэтага часу`,
    // After «колькі» (a vowel) «у» is written «ў».
    same: (period: Compared) =>
      `Столькі ж, колькі ${{ week: "на мінулым тыдні", month: "ў мінулым месяцы", year: "ў мінулым годзе" }[period]} да гэтага часу`,
    noneBefore: (period: Compared) =>
      `${{ week: "На мінулым тыдні", month: "У мінулым месяцы", year: "У мінулым годзе" }[period]} да гэтага часу музыкі не было`,
    noCompare: (period: Compared) =>
      `Параўнаць пакуль няма з чым: ${beBefore[period]} дзённік яшчэ не вёўся цалкам`,
    kept: (days: number) => `У дзённіку ${beDays(days)}`,
    plays: (n: number) => ruPlural(n, ["праслухоўванне", "праслухоўванні", "праслухоўванняў"]),
    different: (n: number) =>
      `${be(n)} ${ruPlural(n, ["розны трэк", "розныя трэкі", "розных трэкаў"])}`,
    daysOf: (days: number, span: number) => `${be(days)} з ${be(span)}`,
    daysWord: (span: number) => `${ruPlural(span, ["дня", "дзён", "дзён"])} з музыкай`,
    inRow: (n: number) => `${ruPlural(n, ["дзень", "дні", "дзён"])} запар з музыкай`,
    record: (n: number) => `рэкорд — ${beDays(n)}`,
    isRecord: "гэта рэкорд дзённіка",

    endings: "Чым заканчваліся",
    finishedShare: (percent: number) => `Да канца — ${bePercent(percent)}`,
    ending: {
      finished: "да канца",
      skipped: "прапусціў",
      other: "спыніў або яшчэ грае",
    },
    percent: bePercent,

    artists: "Артысты",
    artistFacts: (plays: string, heard: string) => `${plays} · ${heard}`,
    tracks: "Трэкі",
    trackFacts: (times: string, heard: string) => `${times} · ${heard}`,
    topQueue: (period: StatsPeriod) =>
      `самае слуханае ${{ week: "за тыдзень", month: "за месяц", year: "за год", all: "за ўвесь час" }[period]}`,

    when: "Калі слухаеш",
    mostWhen: (part: PartOfDay, weekday: number, period: StatsPeriod) =>
      `Больш за ўсё — ${{ night: "ноччу", morning: "раніцай", day: "днём", evening: "вечарам" }[part]} ${
        period === "week"
          ? // After «ноччу» (a vowel) «у» is written «ў»: «ноччу ў пятніцу», «вечарам у пятніцу».
            `${part === "night" ? "ў" : "у"} ${
              ["панядзелак", "аўторак", "сераду", "чацвер", "пятніцу", "суботу", "нядзелю"][weekday]
            }`
          : [
              "па панядзелках",
              "па аўторках",
              "па серадах",
              "па чацвяргах",
              "па пятніцах",
              "па суботах",
              "па нядзелях",
            ][weekday]
      }`,
    byHour: "Па гадзінах",
    byWeekday: "Па днях тыдня",
    parts: { night: "ноч", morning: "раніца", day: "дзень", evening: "вечар" },
    weekdaysShort: ["Пн", "Аў", "Ср", "Чц", "Пт", "Сб", "Нд"],
    hourBar: (hour: number, heard: string) =>
      `${String(hour).padStart(2, "0")}:00–${String((hour + 1) % 24).padStart(2, "0")}:00 — ${heard}`,
    dayBar: (day: string, heard: string) => `${day} — ${heard}`,
    nothing: "нічога",
    byStart: "Трэк лічыцца ў гадзіну, калі пачаў граць.",

    sources: "Адкуль музыка",
    kind: kinds({
      selection: "Падборка",
      likes: "Лайкі",
      playlist: "Плэйлісты",
      history: "Гісторыя",
      reposts: "Рэпосты",
      artist: "Папулярнае артыстаў",
      station: "Радыё",
      search: "Пошук",
      resume: "З мінулага разу",
      diary: "Дзённік",
      feed: "Стужка",
      notifications: "Апавяшчэнні",
      messages: "Паведамленні",
      downloads: "Спампоўкі",
      files: "Свае файлы",
      other: "Іншае",
    }),

    empty: {
      title: "Пакуль мала праслухоўванняў",
      text: (period: StatsPeriod) =>
        `${
          {
            week: "На гэтым тыдні ў дзённіку яшчэ нічога няма.",
            month: "У гэтым месяцы ў дзённіку яшчэ нічога няма.",
            year: "У гэтым годзе ў дзённіку яшчэ нічога няма.",
            all: "Дзённік пакуль пусты.",
          }[period]
        } Статыстыка лічыцца толькі па тым, што запісана тут, — уключы музыку, і з'явяцца гадзіны, артысты і трэкі.`,
      all: "Паказаць за ўвесь час",
    },
  },

  keepFor: (days: number | null) =>
    days === null ? "заўсёды" : days === 365 ? "год" : beDays(days),
  keepOption: (days: number | null) =>
    days === null ? "Заўсёды" : days === 365 ? "Год" : beDays(days),
  keepChip: (how: string) => `Захоўваць ${how}`,
  keepLabel: (how: string | null) =>
    how === null ? "Колькі захоўваць дзённік" : `Захоўваць ${how}: колькі захоўваць дзённік`,
  keepPanel: "Колькі захоўваць дзённік",
  keepTitle: "Колькі захоўваць",
  keepText:
    "Дзённік ляжыць толькі на гэтым камп'ютары і нікуды не адпраўляецца. Што старэйшае за тэрмін, сціраецца само.",
  keepList: "Тэрмін",
  records: beEntries,
  eraseAll: "Сцерці дзённік",
  eraseAsk: (n: number) => `Сатру ${beEntries(n)}. Вярнуць іх будзе нельга.`,
  erase: "Сцерці",
  dontErase: "Не трэба",

  light: (place: string | null) => `Святло і цемра: ${place ?? "горад не выбраны"}`,
  lightLabel: (place: string | null) => `Святло і цемра: ${place ?? "горад не выбраны"}. Дзе ты`,
  zoneNote: "па часавым поясе",
  where: "Дзе ты",
  whereText:
    "Па горадзе лічыцца, калі светла і калі цёмна, — без інтэрнэту. Хапае горада, дакладны адрас не патрэбны.",
  city: "Горад",
  findCity: "Знайсці горад",
  byZone: "Па часавым поясе",
  noCity: "Такога горада няма ў спісе — выберы бліжэйшы вялікі.",
  cityNote: "Горад уплывае на новыя запісы, а ўжо запісаныя застаюцца як былі.",

  erasedOld: (n: number) =>
    `Сцёр ${beEntries(n)}, ${ruPlural(n, ["старэйшы", "старэйшыя", "старэйшых"])} за тэрмін`,
  keptForever: "Дзённік захоўваецца заўсёды",
  nothingOld: "Няма запісаў, старэйшых за тэрмін: усё на месцы",
  keepFailed: { title: "Тэрмін не змяніўся", text: "Дзённік захоўвае запісы па-ранейшаму." },
  cityChosen: (city: string) =>
    `Святло і цемра — для горада ${city}. Ужо запісанае застаецца як было`,
  zoneAgain: "Святло і цемра — зноў па часавым поясе",
  cityFailed: { title: "Горад не змяніўся", text: "Святло і цемра лічацца па-ранейшаму." },
  erased: "Дзённік сцёрты. Новыя праслухоўванні будуць запісвацца далей",
  eraseFailed: { title: "Дзённік не сцёрся", text: "Запісы засталіся на месцы." },
  forgotten: (title: string) => `Прыбраў з дзённіка: ${title}`,
  undo: "Вярнуць",
  forgetFailed: {
    title: "Запіс не прыбраўся",
    text: (title: string) => `«${title}» застаўся ў дзённіку.`,
  },
  writeFailed: {
    title: "Дзённік не запісваецца",
    text: "Праслухоўванні зараз не захоўваюцца, а музыка грае як звычайна.",
  },
  gone: "Гэты трэк тут больш не грае",
};
