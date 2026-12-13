import type { Weather } from "@/api/weather";
import type { Activity, Part } from "@/features/selection/context";
import type { Seed } from "@/features/selection/engine";
import type { MoodId } from "@/features/selection/moods";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";
import { common } from "@/i18n/uk/common";

/** A no-break space: «7 із 11» is never split across lines or cut in the middle. */
const NB = " ";

const UK_MONTHS_OF = [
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
];
const UK_MONTHS_IN = [
  "січні",
  "лютому",
  "березні",
  "квітні",
  "травні",
  "червні",
  "липні",
  "серпні",
  "вересні",
  "жовтні",
  "листопаді",
  "грудні",
];

const ukTimes = (n: number) => `${n}${NB}${ruPlural(n, ["раз", "рази", "разів"])}`;
const ukOf = (n: number, of: number) => `${n}${NB}із${NB}${of}`;
const ukTitles = (titles: readonly string[]) => titles.map((title) => `«${title}»`).join(", ");

/** «Кожен третій трек»: the balance only ever lands on these. */
const UK_ORDINAL: Readonly<Record<number, string>> = {
  2: "другий",
  3: "третій",
  4: "четвертий",
  6: "шостий",
  12: "дванадцятий",
};
const ukEvery = (n: number) => UK_ORDINAL[n] ?? `${n}-й`;

const UK_ACTIVITY: Readonly<Record<Activity, string>> = {
  work: "рівно й не заважає думати",
  reading: "тихіше й м'якше",
  running: "лише 150–190 ударів на хвилину, бадьоро",
  road: "трохи бадьоріше за звичайне",
  sleep: "лише тихе й повільне",
};

const UK_PARTS: Readonly<Record<Part, { name: string; when: string }>> = {
  0: { name: "ніч", when: "вночі" },
  1: { name: "ранок", when: "вранці" },
  2: { name: "день", when: "вдень" },
  3: { name: "вечір", when: "увечері" },
};

const UK_SKY: Readonly<Record<string, string>> = {
  clear: "ясно",
  clouds: "хмарно",
  rain: "дощ",
  snow: "сніг",
  fog: "туман",
  storm: "гроза",
};

/** How strongly a mood slider leans: «трохи», plain, «набагато». */
type Degree = "slight" | "plain" | "much";

export const selection: Words["selection"] = {
  moods: {
    usual: "Як зазвичай",
    fav: "Улюблене",
    new: "Незнайоме",
    up: "Бадьоріше",
    calm: "Спокійніше",
  },
  moodLine: (mood: MoodId, likes: number | null) =>
    ({
      usual: `Безкінечно, з твоїх ${likes ? `${countIn("uk", likes)} ` : ""}лайків і того, що ти слухаєш. Пропущене сюди не повернеться.`,
      fav: "Лише твої лайки, упереміш.",
      new: "Схоже на те, що ти слухаєш, — від артистів, яких немає в твоїх лайках.",
      up: "Швидше й гучніше: під дорогу, зал чи прибирання.",
      calm: "Тихіше й повільніше: на ніч або щоб зосередитися.",
    })[mood],
  when: {
    today: {
      0: "сьогодні вночі",
      1: "сьогодні вранці",
      2: "сьогодні вдень",
      3: "сьогодні ввечері",
    },
    yesterday: {
      0: "учора вночі",
      1: "учора вранці",
      2: "учора вдень",
      3: "учора ввечері",
    },
    twoDaysAgo: "позавчора",
    onWeekday: [
      "у неділю",
      "у понеділок",
      "у вівторок",
      "у середу",
      "у четвер",
      "у п'ятницю",
      "у суботу",
    ],
    onDate: (day: number, month: number, year: number | null) =>
      `${day} ${UK_MONTHS_OF[month]}${year === null ? "" : ` ${year}`}`,
    inMonth: (month: number, year: number | null) =>
      `у ${UK_MONTHS_IN[month]}${year === null ? "" : ` ${year}`}`,
  },
  why: {
    grownFrom: (title: string, reason: Seed["reason"], related: boolean, when: string | null) => {
      switch (reason) {
        case "finished":
          return when === null
            ? `Схожий на «${title}» — його ти дослухав`
            : `Схожий на «${title}» — ти дослухав його ${when}`;
        case "more":
          return `Схожий на «${title}» — ти просив більше такого`;
        case "from":
          return `Схожий на «${title}» — з нього почалася добірка`;
        case "played":
          return related
            ? `Схожий на «${title}» — його ти вмикав останнім`
            : `Зі станції за «${title}» — його ти вмикав останнім`;
        case "liked":
          return related
            ? `Схожий на «${title}» — твій останній лайк`
            : `Зі станції за «${title}» — твій останній лайк`;
      }
    },
    more: (title: string) => `Ти просив більше такого, як «${title}»`,
    from: (title: string) => `Близько до «${title}» — з нього почалася добірка`,
    likedNow: (title: string) => `Ти щойно лайкнув «${title}» — його артист`,
    winter: (times: number) =>
      times > 1 ? `Минулої зими ти слухав його ${ukTimes(times)}` : "Минулої зими ти його слухав",
    yearAgo: (times: number) =>
      times > 1
        ? `Цього тижня рік тому ти слухав його ${ukTimes(times)}`
        : "Цього тижня рік тому ти слухав те саме",
    history: (when: string | null) =>
      when === null ? "З твоєї історії" : `З історії: слухав ${when}`,
    liked: "З твоїх лайків",
    finished: (times: number, of: number) =>
      times === of
        ? of === 1
          ? "ти дослухав його"
          : `дослухав усі${NB}${of}`
        : `дослухав ${ukOf(times, of)}`,
    again: (times: number) => `ставив на повтор ${ukTimes(times)}`,
    missed: (when: string) => `давно не чув — востаннє ${when}`,
    artist: (name: string, finished: number, plays: number) =>
      `${name}: дослуховуєш ${ukOf(finished, plays)}`,
    stranger: "новий для тебе артист",
    soundsLike: (title: string) => `звучить як «${title}» — його ти дослуховуєш`,
    sound: (bpm: number | null) =>
      bpm
        ? `звучить як те, що ти дослуховуєш (${Math.round(bpm)}${NB}BPM)`
        : "звучить як те, що ти дослуховуєш",
    rules: "поки за правилами — тебе ще не вивчив",
  },
  mix: {
    familiarOnly: "Лише знайоме: лайки, історія та щоденник",
    newOnly: "Лише нове: станції та схожі треки",
    even: "Порівну знайомого й нового",
    everyNew: (n: number) => `Кожен ${ukEvery(n)} трек — новий`,
    everyFamiliar: (n: number) => `Кожен ${ukEvery(n)} трек — знайомий, решта нові`,
  },
  sourceNames: {
    likes: "Лайки",
    history: "Історія",
    winter: "Минулої зими",
    yearAgo: "Цей тиждень рік тому",
    stations: "Станції",
    related: "Схожі треки",
  },
  source: {
    likes: (n: number) => `${common.tracks(n)} · нещодавно відтворені — наприкінці`,
    likesEmpty: "Порожньо: постав пару лайків на SoundCloud",
    history: (n: number) =>
      `${common.tracks(n)} з історії SoundCloud і щоденника, які ти дослуховуєш`,
    historyLater:
      "Порожньо: історія SoundCloud прийде, коли щоденник дізнається, що з неї ти дослуховуєш",
    historyEmpty: "Порожньо: з історії SoundCloud зараз нічого запропонувати понад лайки й недавнє",
    stations: (titles: readonly string[], reason: "finished" | "played" | "liked") =>
      reason === "finished"
        ? `За ${ukTitles(titles)} — ${titles.length > 1 ? "їх" : "його"} ти дослухав нещодавно`
        : reason === "played"
          ? `За ${ukTitles(titles)} — його ти вмикав останнім`
          : `За ${ukTitles(titles)} — твій останній лайк`,
    stationsEmpty: "Порожньо: нема від чого почати — немає ні історії, ні лайків",
    related: (titles: readonly string[]) => `Поряд із ${ukTitles(titles)}`,
    relatedEmpty: "Порожньо: з'являться, коли дослухаєш перший трек",
    winter: (n: number) => `${common.tracks(n)}, які ти дослуховував минулої зими`,
    yearAgo: (n: number) => `${common.tracks(n)} з того самого тижня рік тому`,
    winterLater: (when: string) => `Порожньо: з'явиться ${when} — після першої зими зі щоденником`,
    yearAgoLater: (when: string) => `Порожньо: з'явиться ${when}, коли щоденнику буде рік`,
    winterEmpty: "Порожньо: минулої зими ти тут нічого не дослухав",
    yearAgoEmpty: "Порожньо: цього тижня рік тому ти тут нічого не дослухав",
  },
  desk: {
    empty: "Поки порожньо",
    title: "Налаштувати добірку",
    closeHint: "Закрити (Esc)",
    balance: "Знайоме й нове",
    noNew:
      "Нових зараз немає: станції ще не відповіли або знайшли лише те, що ти вже чув, — поки грає знайоме.",
    next: "Далі в добірці",
    isNew: "нове",
    isFamiliar: "знайоме",
    familiarKey: "знайоме: лайки, історія, щоденник",
    newKey: "нове: станції та схожі",
    moreLike: (title: string) => `Більше такого, як «${title}»`,
    lessLike: (title: string) => `Менше такого, як «${title}»`,
    takeBackMore: (title: string) => `Прибрати: більше такого, як «${title}»`,
    fromLike: (title: string) => `Добірка за «${title}»`,
    takeBackFrom: (title: string) => `Прибрати: добірка за «${title}»`,
    takeBackLess: (title: string) => `Прибрати: менше такого, як «${title}»`,
    sources: "З чого",
    howOften: (source: string) => `Як часто: ${source}`,
    weights: { 0.5: "рідше", 1: "як зазвичай", 2: "частіше" },
    known: "Що добірка знає про тебе",
    unreadable:
      "Щоденник зараз не читається, тому добірка грає за правилами: лайк, потім два треки зі станцій.",
    rules: {
      before: "Поки нічого: щоденник порожній. Добірка грає за правилами — ",
      strong: "лайк, потім два треки зі станцій",
      after: ".",
    },
    rulesNext: (plays: number) =>
      `Кожен трек, який ти дослухаєш, пропустиш чи назвеш «не те», запишеться у щоденник — і добірка почне вчитися. Після ${plays} прослуховувань вивчене стане важливішим за правила.`,
    learning: {
      before: "Учуся: ",
      strong: (plays: number, of: number) => `${plays} із ${of}`,
      after: " прослуховувань — поки правила важливіші.",
    },
    learned: {
      before: "Вивчено за ",
      strong: (plays: number) => countIn("uk", plays),
      after: (plays: number) =>
        ` ${ruPlural(plays, ["прослуховуванням", "прослуховуваннями", "прослуховуваннями"])} щоденника.`,
    },
    heardOut: "Дослуховуєш",
    left: "Кидаєш у перші секунди",
    heardOutOf: (n: number, of: number) => `дослуховуєш ${n} із ${of}`,
    leftOf: (n: number, of: number) => `кидаєш ${n} із ${of}`,
    rejected: (n: number) => `«Не те» — ${common.tracks(n)}: їх добірка більше не запропонує.`,
    hearing: (n: number) => `Слух увімкнено: добірка почула ${common.tracks(n)}`,
  },
  /** «Сбросить подборку» at the foot of «Настроить подборку». */
  startOver: {
    button: "Скинути добірку",
    hint: "Забути, чого вона навчилася, і вчитися наново",
    /** When it began to learn again. */
    since: (at: number) =>
      `Вчиться наново з ${new Date(at).toLocaleDateString("uk-UA", { day: "numeric", month: "long" })}`,
    ask: "Добірка забуде все, чого навчилася: дослухане й пропущене до цієї хвилини, натискання, повзунки й налаштування цієї панелі. Щоденник залишиться цілим — вона просто почне вчитися з нього наново, з цього моменту. Щоб підтвердити, напиши cloudify.",
    typeLabel: (word: string) => `Напиши ${word}`,
    yes: "Скинути",
    no: "Скасувати",
    done: "Добірку скинуто: вчиться наново з цієї хвилини",
    undo: "Повернути",
    bringBack: "Повернути вивчене",
    broughtBack: "Добірка знову пам’ятає весь щоденник",
  },
  moment: {
    mood: "Настрій зараз",
    hardName: "Спокійніше чи жорсткіше",
    darkName: "Світліше чи темніше",
    calmer: "Спокійніше",
    harder: "Жорсткіше",
    lighter: "Світліше",
    darker: "Темніше",
    shifts: { calmer: "спокійніше", harder: "жорсткіше", lighter: "світліше", darker: "темніше" },
    usual: "як зазвичай",
    degree: (shift: string, degree: Degree) =>
      degree === "slight" ? `трохи ${shift}` : degree === "much" ? `набагато ${shift}` : shift,
    moodHint:
      "Посунь — і добірка підлаштується за самим звуком: енергією та яскравістю. Самі повзунки за годину-півтори повернуться до звичайного.",
    moodNow: (hard: string, dark: string, back: number | null) =>
      `Зараз: ${hard}, ${dark}${back === null ? "" : ` · повернеться до звичайного приблизно через ${back} хв`}`,
    doing: "Чим зайнятий",
    activities: {
      work: "Робота",
      reading: "Читання",
      running: "Біг",
      road: "Дорога",
      sleep: "Засинаю",
    },
    activityNote: (activity: Activity, strict: boolean) =>
      `${UK_ACTIVITY[activity]}${
        strict ? ". Строго: лише те, у чого застосунок уже виміряв темп і гучність" : ""
      }. Застосунок сам не вгадує — натисни ще раз, щоб зняти.`,
    noActivity:
      "Скажи, чим зайнятий, — добірка підлаштується й запам'ятає, що ти дослуховуєш за цим.",
    partNow: (part: Part, plays: number) =>
      `Зараз ${UK_PARTS[part].name}: добірка тягнеться до того, що ти дослуховуєш ${UK_PARTS[part].when}${
        plays > 0
          ? ` (у щоденнику таких прослуховувань ${plays})`
          : " — щойно такі прослуховування з'являться у щоденнику"
      }.`,
    weatherAndCheck: "Погода й перевірка",
    weather: "Погода",
    weatherOff: "Вимкнено: застосунок погоду не питає.",
    weatherNoCity:
      "Назви своє місто в «Щоденнику» — погода питається лише для нього, без точного місця.",
    weatherNow: (city: string, sky: Weather["kind"], temp: number) =>
      `${city}: ${UK_SKY[sky] ?? sky}, ${temp > 0 ? "+" : ""}${Math.round(temp)}° — від Open-Meteo, раз на пів години.`,
    weatherAsking: "Питаю погоду… Без мережі добірка просто обходиться без неї.",
    checkTitle: "Перевірити, чи допомагає",
    checkName: "Перевірити, чи допомагає обстановка",
    checkOff: "Тиждень з обстановкою, тиждень без — і чесне порівняння, скільки дослуховуєш.",
    checking: (result: string | null) =>
      `Тиждень добірка враховує обстановку, тиждень ні. ${result ?? ""}`,
  },
  check: {
    few: (on: number, off: number, need: number) =>
      `Поки мало прослуховувань: з обстановкою ${on}, без — ${off}; потрібно хоча б по ${need}.`,
    same: (on: number, off: number) =>
      `Різниці немає: дослуховуєш ${on} % з обстановкою і ${off} % без. Обстановка не допомагає — так і є.`,
    better: (on: number, off: number) =>
      `З обстановкою дослуховуєш частіше: ${on} % проти ${off} %.`,
    worse: (on: number, off: number) =>
      `Без обстановки дослуховуєш частіше: ${off} % проти ${on} %. Її можна вимкнути.`,
  },
  badge: {
    learning: (plays: number, of: number) => `Учуся: ${plays} із ${of}`,
    unreadable: "Щоденник не читається — за правилами",
    rules: "Правила за замовчуванням",
    learningHint: (of: number) =>
      `Добірка вчиться на щоденнику: після ${of} прослуховувань вивчене стане важливішим за правила`,
    rulesHint:
      "Добірка ще нічого про тебе не вивчила і грає за правилами: лайк, потім два треки зі станцій",
  },
  slider: { familiar: "Знайоме", new: "Нове", name: "Знайоме чи нове" },
  said: {
    notThis: (title: string) => `«${title}» — більше не запропоную, і схожого менше`,
    notThisShort: "Не те — прибрав",
    undo: "Повернути",
    anew: "Хвиля заново — за новими налаштуваннями",
    anewShort: "Хвиля заново",
    alreadyMore: (title: string) => `Уже шукаю більше такого, як «${title}»`,
    more: (title: string) => `Далі — більше схожого на «${title}»`,
    moreShort: "Більше такого",
  },
};
