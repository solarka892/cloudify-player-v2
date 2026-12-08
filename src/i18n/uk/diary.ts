import type { PartOfDay, PlaySource, StatsPeriod } from "@/api/types";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

const uk = (n: number) => countIn("uk", n);

const ukDays = (n: number) => `${uk(n)} ${ruPlural(n, ["день", "дні", "днів"])}`;

/** The diary's records: «12 записів». */
const ukEntries = (n: number) => `${uk(n)} ${ruPlural(n, ["запис", "записи", "записів"])}`;

/** «ніж минулого тижня». */
const ukBefore = { week: "минулого тижня", month: "минулого місяця", year: "минулого року" };

/** Where a play came from, by the kind of source; `title` is the playlist, query, artist… */
const sources = (words: Record<PlaySource["kind"], (title: string | null) => string>) => words;

/** A period with one before it to compare against. */
type Compared = Exclude<StatsPeriod, "all">;

/** Where the music came from, by the kind of source, as a short name. */
const kinds = (words: Record<PlaySource["kind"], string>) => words;

/** Ukrainian percent: «62 %», with a non-breaking space. */
const ukPercent = (n: number) => `${n} %`;

export const diary: Words["diary"] = {
  title: "Щоденник",
  lead: "Що грало в Cloudify — за днями та частинами доби, і чим закінчився кожен трек. Натисни на рядок — заграє звідти.",
  onlyHere: "Лише на цьому комп'ютері",
  find: "Знайти в щоденнику",
  notFound: (find: string) => `У щоденнику немає «${find}». Шукається за назвою треку й артистом.`,
  empty: {
    title: "Поки тут порожньо",
    text: "Щоденник пишеться сам з першого звуку: кожен рядок — година, трек, звідки він і чим закінчився. Ніч, ранок, день і вечір зберуться самі. Усе лежить лише на цьому комп'ютері.",
    start: "Ввімкнути добірку",
  },

  today: "Сьогодні",
  yesterday: "Учора",
  weekdays: ["Неділя", "Понеділок", "Вівторок", "Середа", "Четвер", "П'ятниця", "Субота"],
  date: (day: number, month: number, year: number | null) =>
    `${day} ${
      [
        "січня",
        "лютого",
        "березня",
        "квітня",
        "травня",
        "червня",
        "липня",
        "серпня",
        "вересня",
        "жовтня",
        "листопада",
        "грудня",
      ][month]
    }${year === null ? "" : ` ${year}`}`,
  partName: (part: PartOfDay, day: number): string =>
    part === "night"
      ? `Ніч на ${day}-те`
      : { morning: "Ранок", day: "День", evening: "Вечір" }[part],
  partTitle: (part: PartOfDay, day: number, date: string): string =>
    part === "night"
      ? `ніч на ${day}-те`
      : `${{ morning: "ранок", day: "день", evening: "вечір" }[part]} ${date}`,
  ofMusic: (heard: string) => `${heard} музики`,
  underMinute: "менше хвилини",
  lightLength: (hours: number, minutes: number) =>
    `${hours} год ${String(minutes).padStart(2, "0")} хв`,
  daylight: (length: string) => `світло ${length}`,
  sky: { light: "світло", dusk: "сутінки", dark: "темно" },
  playAgain: (part: string) => `Увімкнути знову: ${part}`,
  playAgainHint: "Увімкнути знову, по порядку",
  moreTracks: (n: number) => `Ще ${uk(n)} ${ruPlural(n, ["трек", "треки", "треків"])}`,

  ending: {
    playing: (at: string) => `грає · ${at}`,
    paused: (at: string) => `на паузі · ${at}`,
    finished: "дослухав",
    skipped: (at: string) => `пропустив на ${at}`,
    rejected: (at: string) => `«не те» на ${at}`,
    stopped: (at: string) => `зупинив на ${at}`,
  },
  again: "і ввімкнув ще раз",
  liked: "лайкнув",
  more: "попросив більше такого",
  added: "ти додав",
  source: sources({
    selection: () => "добірка",
    likes: () => "з лайків",
    playlist: (title) => (title ? `«${title}»` : "з плейлиста"),
    history: () => "з історії",
    reposts: () => "з репостів",
    artist: (title) => (title ? `популярне · ${title}` : "популярне артиста"),
    station: (title) => (title ? `радіо · ${title}` : "радіо"),
    search: (title) => (title ? `пошук «${title}»` : "з пошуку"),
    resume: () => "з минулого разу",
    diary: (title) => (title ? `зі щоденника · ${title}` : "зі щоденника"),
    feed: () => "зі стрічки",
    notifications: () => "зі сповіщень",
    messages: (title) => (title ? `з листування з ${title}` : "з повідомлень"),
    downloads: () => "із завантажень",
    files: () => "зі своїх файлів",
    other: () => "",
  }),
  row: {
    pause: (title: string) => `Пауза: ${title}`,
    resume: (title: string) => `Грати: ${title}`,
    playFrom: (title: string) => `Слухати звідси: ${title}`,
    forget: (title: string) => `Прибрати зі щоденника: ${title}`,
    forgetHint: "Прибрати зі щоденника",
  },

  stats: {
    views: "Що показати в щоденнику",
    days: "Дні",
    stats: "Статистика",
    periodsLabel: "За який час",
    periods: { week: "Тиждень", month: "Місяць", year: "Рік", all: "Увесь час" },
    heardIn: {
      week: "музики цього тижня",
      month: "музики цього місяця",
      year: "музики цього року",
      all: "музики за весь час у щоденнику",
    },
    more: (diff: string, period: Compared) =>
      `На ${diff} більше, ніж ${ukBefore[period]} на цей час`,
    less: (diff: string, period: Compared) =>
      `На ${diff} менше, ніж ${ukBefore[period]} на цей час`,
    same: (period: Compared) => `Стільки ж, скільки ${ukBefore[period]} на цей час`,
    noneBefore: (period: Compared) =>
      `${{ week: "Минулого тижня", month: "Минулого місяця", year: "Минулого року" }[period]} на цей час музики не було`,
    noCompare: (period: Compared) =>
      `Порівняти поки нема з чим: ${ukBefore[period]} щоденник ще не вівся повністю`,
    kept: (days: number) => `${ukDays(days)} у щоденнику`,
    plays: (n: number) => ruPlural(n, ["прослуховування", "прослуховування", "прослуховувань"]),
    different: (n: number) =>
      `${uk(n)} ${ruPlural(n, ["різний трек", "різні треки", "різних треків"])}`,
    daysOf: (days: number, span: number) => `${uk(days)} із ${uk(span)}`,
    daysWord: (span: number) => `${ruPlural(span, ["дня", "днів", "днів"])} з музикою`,
    inRow: (n: number) => `${ruPlural(n, ["день", "дні", "днів"])} поспіль з музикою`,
    record: (n: number) => `рекорд — ${ukDays(n)}`,
    isRecord: "це рекорд щоденника",

    endings: "Чим закінчувалися",
    finishedShare: (percent: number) => `До кінця — ${ukPercent(percent)}`,
    ending: {
      finished: "до кінця",
      skipped: "пропустив",
      other: "зупинив або ще грає",
    },
    percent: ukPercent,

    artists: "Артисти",
    artistFacts: (plays: string, heard: string) => `${plays} · ${heard}`,
    tracks: "Треки",
    trackFacts: (times: string, heard: string) => `${times} · ${heard}`,
    topQueue: (period: StatsPeriod) =>
      `найбільш слухане ${{ week: "за тиждень", month: "за місяць", year: "за рік", all: "за весь час" }[period]}`,

    when: "Коли слухаєш",
    mostWhen: (part: PartOfDay, weekday: number, period: StatsPeriod) =>
      `Найбільше — ${{ night: "вночі", morning: "вранці", day: "вдень", evening: "ввечері" }[part]}, ${
        period === "week"
          ? [
              "у понеділок",
              "у вівторок",
              "у середу",
              "у четвер",
              "у п'ятницю",
              "у суботу",
              "у неділю",
            ][weekday]
          : [
              "по понеділках",
              "по вівторках",
              "по середах",
              "по четвергах",
              "по п'ятницях",
              "по суботах",
              "по неділях",
            ][weekday]
      }`,
    byHour: "За годинами",
    byWeekday: "За днями тижня",
    parts: { night: "ніч", morning: "ранок", day: "день", evening: "вечір" },
    weekdaysShort: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"],
    hourBar: (hour: number, heard: string) =>
      `${String(hour).padStart(2, "0")}:00–${String((hour + 1) % 24).padStart(2, "0")}:00 — ${heard}`,
    dayBar: (day: string, heard: string) => `${day} — ${heard}`,
    nothing: "нічого",
    byStart: "Трек рахується в годину, коли почав грати.",

    sources: "Звідки музика",
    kind: kinds({
      selection: "Добірка",
      likes: "Лайки",
      playlist: "Плейлисти",
      history: "Історія",
      reposts: "Репости",
      artist: "Популярне артистів",
      station: "Радіо",
      search: "Пошук",
      resume: "З минулого разу",
      diary: "Щоденник",
      feed: "Стрічка",
      notifications: "Сповіщення",
      messages: "Повідомлення",
      downloads: "Завантаження",
      files: "Власні файли",
      other: "Інше",
    }),

    empty: {
      title: "Поки мало прослуховувань",
      text: (period: StatsPeriod) =>
        `${
          {
            week: "Цього тижня у щоденнику ще нічого немає.",
            month: "Цього місяця у щоденнику ще нічого немає.",
            year: "Цього року у щоденнику ще нічого немає.",
            all: "Щоденник поки порожній.",
          }[period]
        } Статистика рахується лише за тим, що записано тут, — увімкни музику, і з'являться години, артисти та треки.`,
      all: "Показати за весь час",
    },
  },

  keepFor: (days: number | null) =>
    days === null ? "завжди" : days === 365 ? "рік" : ukDays(days),
  keepOption: (days: number | null) =>
    days === null ? "Завжди" : days === 365 ? "Рік" : ukDays(days),
  keepChip: (how: string) => `Зберігати ${how}`,
  keepLabel: (how: string | null) =>
    how === null ? "Скільки зберігати щоденник" : `Зберігати ${how}: скільки зберігати щоденник`,
  keepPanel: "Скільки зберігати щоденник",
  keepTitle: "Скільки зберігати",
  keepText:
    "Щоденник лежить лише на цьому комп'ютері й нікуди не надсилається. Що старше за термін, стирається саме.",
  keepList: "Термін",
  records: ukEntries,
  eraseAll: "Стерти щоденник",
  eraseAsk: (n: number) => `Зітру ${ukEntries(n)}. Повернути їх буде неможливо.`,
  erase: "Стерти",
  dontErase: "Не треба",

  light: (place: string | null) => `Світло й темрява: ${place ?? "місто не вибрано"}`,
  lightLabel: (place: string | null) => `Світло й темрява: ${place ?? "місто не вибрано"}. Де ти`,
  zoneNote: "за часовим поясом",
  where: "Де ти",
  whereText:
    "За містом рахується, коли світло, а коли темно, — без інтернету. Вистачає міста, точна адреса не потрібна.",
  city: "Місто",
  findCity: "Знайти місто",
  byZone: "За часовим поясом",
  noCity: "Такого міста немає в списку — вибери найближче велике.",
  cityNote: "Місто впливає на нові записи; уже записані залишаються як були.",

  erasedOld: (n: number) => `Стерто старих записів: ${uk(n)}`,
  keptForever: "Щоденник зберігається завжди",
  nothingOld: "Записів старше за термін немає: усе на місці",
  keepFailed: { title: "Термін не змінився", text: "Щоденник зберігає записи як і раніше." },
  cityChosen: (city: string) =>
    `Світло й темрява — для міста ${city}. Уже записане залишається як було`,
  zoneAgain: "Світло й темрява — знову за часовим поясом",
  cityFailed: { title: "Місто не змінилося", text: "Світло й темрява рахуються як і раніше." },
  erased: "Щоденник стерто. Нові прослуховування записуватимуться далі",
  eraseFailed: { title: "Щоденник не стерся", text: "Записи залишилися на місці." },
  forgotten: (title: string) => `Прибрав зі щоденника: ${title}`,
  undo: "Повернути",
  forgetFailed: {
    title: "Запис не прибрався",
    text: (title: string) => `«${title}» досі у щоденнику.`,
  },
  writeFailed: {
    title: "Щоденник не записується",
    text: "Прослуховування зараз не зберігаються, а музика грає як зазвичай.",
  },
  gone: "Цей трек тут більше не грає",
};
