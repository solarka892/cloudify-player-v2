import type { Weather } from "@/api/weather";
import type { Activity, Part } from "@/features/selection/context";
import type { Seed } from "@/features/selection/engine";
import type { MoodId } from "@/features/selection/moods";
import type { Words } from "@/i18n";
import { common } from "@/i18n/be/common";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

/** A no-break space: «7 з 11» is never split across lines or cut in the middle. */
const NB = " ";

const BE_MONTHS_OF = [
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
];
const BE_MONTHS_IN = [
  "студзені",
  "лютым",
  "сакавіку",
  "красавіку",
  "маі",
  "чэрвені",
  "ліпені",
  "жніўні",
  "верасні",
  "кастрычніку",
  "лістападзе",
  "снежні",
];

const beTimes = (n: number) => `${n}${NB}${ruPlural(n, ["раз", "разы", "разоў"])}`;
const beOf = (n: number, of: number) => `${n}${NB}з${NB}${of}`;
const beTitles = (titles: readonly string[]) => titles.map((title) => `«${title}»`).join(", ");

/** «Кожны трэці трэк»: the balance only ever lands on these. */
const BE_ORDINAL: Readonly<Record<number, string>> = {
  2: "другі",
  3: "трэці",
  4: "чацвёрты",
  6: "шосты",
  12: "дванаццаты",
};
function beEvery(n: number): string {
  const said = BE_ORDINAL[n];
  if (said) return said;
  // 1-шы, 2-гі, 3-ці, but 11-ы, 12-ы, 13-ы; the rest 5-ы.
  const tens = n % 100;
  const ending = tens > 10 && tens < 14 ? "ы" : (["ы", "шы", "гі", "ці"][n % 10] ?? "ы");
  return `${n}-${ending}`;
}

const BE_ACTIVITY: Readonly<Record<Activity, string>> = {
  work: "роўна і не замінае думаць",
  reading: "цішэй і мякчэй",
  running: "толькі 150–190 удараў за хвіліну, бадзёра",
  road: "крыху бадзярэй, чым звычайна",
  sleep: "толькі ціхае і павольнае",
};

const BE_PARTS: Readonly<Record<Part, { name: string; when: string }>> = {
  0: { name: "ноч", when: "па начах" },
  1: { name: "раніца", when: "па раніцах" },
  2: { name: "дзень", when: "днём" },
  3: { name: "вечар", when: "па вечарах" },
};

const BE_SKY: Readonly<Record<string, string>> = {
  clear: "ясна",
  clouds: "воблачна",
  rain: "дождж",
  snow: "снег",
  fog: "туман",
  storm: "навальніца",
};

/** How strongly a mood slider leans: «крыху», plain, «нашмат». */
type Degree = "slight" | "plain" | "much";

export const selection: Words["selection"] = {
  moods: {
    usual: "Як звычайна",
    fav: "Любімае",
    new: "Незнаёмае",
    up: "Бадзярэй",
    calm: "Спакайней",
  },
  moodLine: (mood: MoodId, likes: number | null) =>
    ({
      usual: `Бясконца, з тваіх ${likes ? `${countIn("be", likes)} ` : ""}лайкаў і таго, што ты слухаеш. Прапушчанае сюды не вернецца.`,
      fav: "Толькі твае лайкі, уперамешку.",
      new: "Падобнае на тое, што ты слухаеш, — ад артыстаў, якіх няма ў тваіх лайках.",
      up: "Хутчэй і гучней: пад дарогу, залу ці прыборку.",
      calm: "Цішэй і павольней: на ноч або каб засяродзіцца.",
    })[mood],
  when: {
    today: {
      0: "сёння ўначы",
      1: "сёння раніцай",
      2: "сёння днём",
      3: "сёння ўвечары",
    },
    yesterday: {
      0: "учора ўначы",
      1: "учора раніцай",
      2: "учора днём",
      3: "учора ўвечары",
    },
    twoDaysAgo: "заўчора",
    onWeekday: [
      "у нядзелю",
      "у панядзелак",
      "у аўторак",
      "у сераду",
      "у чацвер",
      "у пятніцу",
      "у суботу",
    ],
    onDate: (day: number, month: number, year: number | null) =>
      `${day} ${BE_MONTHS_OF[month]}${year === null ? "" : ` ${year}`}`,
    inMonth: (month: number, year: number | null) =>
      `у ${BE_MONTHS_IN[month]}${year === null ? "" : ` ${year}`}`,
  },
  why: {
    grownFrom: (title: string, reason: Seed["reason"], related: boolean, when: string | null) => {
      switch (reason) {
        case "finished":
          return when === null
            ? `Падобны на «${title}» — яго ты даслухаў`
            : `Падобны на «${title}» — ты яго даслухаў ${when}`;
        case "more":
          return `Падобны на «${title}» — ты прасіў больш такога`;
        case "from":
          return `Падобны на «${title}» — з яго пачалася падборка`;
        case "played":
          return related
            ? `Падобны на «${title}» — яго ты ўключаў апошнім`
            : `Са станцыі па «${title}» — яго ты ўключаў апошнім`;
        case "liked":
          return related
            ? `Падобны на «${title}» — твой апошні лайк`
            : `Са станцыі па «${title}» — твой апошні лайк`;
      }
    },
    more: (title: string) => `Ты прасіў больш такога, як «${title}»`,
    from: (title: string) => `Блізка да «${title}» — з яго пачалася падборка`,
    likedNow: (title: string) => `Ты толькі што лайкнуў «${title}» — яго артыст`,
    winter: (times: number) =>
      times > 1 ? `Мінулай зімой ты слухаў яго ${beTimes(times)}` : "Мінулай зімой ты яго слухаў",
    yearAgo: (times: number) =>
      times > 1
        ? `На гэтым тыдні год таму ты слухаў яго ${beTimes(times)}`
        : "На гэтым тыдні год таму ты слухаў тое самае",
    history: (when: string | null) =>
      when === null ? "З тваёй гісторыі" : `З гісторыі: слухаў ${when}`,
    liked: "З тваіх лайкаў",
    finished: (times: number, of: number) =>
      times === of
        ? of === 1
          ? "ты даслухаў яго"
          : `даслухаў усе${NB}${of}`
        : `даслухаў ${beOf(times, of)}`,
    again: (times: number) => `ставіў на паўтор ${beTimes(times)}`,
    missed: (when: string) => `даўно не чуў — апошні раз ${when}`,
    artist: (name: string, finished: number, plays: number) =>
      `${name}: даслухоўваеш ${beOf(finished, plays)}`,
    stranger: "новы для цябе артыст",
    soundsLike: (title: string) => `гучыць як «${title}» — яго ты даслухоўваеш`,
    sound: (bpm: number | null) =>
      bpm
        ? `гучыць як тое, што ты даслухоўваеш (${Math.round(bpm)}${NB}BPM)`
        : "гучыць як тое, што ты даслухоўваеш",
    rules: "пакуль па правілах — цябе яшчэ не вывучыў",
  },
  mix: {
    familiarOnly: "Толькі знаёмае: лайкі, гісторыя і дзённік",
    newOnly: "Толькі новае: станцыі і падобныя трэкі",
    even: "Пароўну знаёмага і новага",
    everyNew: (n: number) => `Кожны ${beEvery(n)} трэк — новы`,
    everyFamiliar: (n: number) => `Кожны ${beEvery(n)} трэк — знаёмы, астатняе новае`,
  },
  sourceNames: {
    likes: "Лайкі",
    history: "Гісторыя",
    winter: "Мінулай зімой",
    yearAgo: "Гэты тыдзень год таму",
    stations: "Станцыі",
    related: "Падобныя трэкі",
  },
  source: {
    likes: (n: number) => `${common.tracks(n)} · нядаўна праслуханыя — у канцы`,
    likesEmpty: "Пуста: пастаў пару лайкаў на SoundCloud",
    history: (n: number) =>
      `${common.tracks(n)} з гісторыі SoundCloud і дзённіка, якія ты даслухоўваеш`,
    historyLater:
      "Пуста: гісторыя SoundCloud прыйдзе, калі дзённік даведаецца, што з яе ты даслухоўваеш",
    historyEmpty:
      "Пуста: з гісторыі SoundCloud зараз няма чаго прапанаваць звыш лайкаў і нядаўняга",
    stations: (titles: readonly string[], reason: "finished" | "played" | "liked") =>
      reason === "finished"
        ? `Па ${beTitles(titles)} — ${titles.length > 1 ? "іх" : "яго"} ты даслухаў нядаўна`
        : reason === "played"
          ? `Па ${beTitles(titles)} — яго ты ўключаў апошнім`
          : `Па ${beTitles(titles)} — твой апошні лайк`,
    stationsEmpty: "Пуста: няма ад чаго пачаць — няма ні гісторыі, ні лайкаў",
    related: (titles: readonly string[]) => `Побач з ${beTitles(titles)}`,
    relatedEmpty: "Пуста: з'явяцца, калі даслухаеш першы трэк",
    winter: (n: number) => `${common.tracks(n)}, якія ты даслухоўваў мінулай зімой`,
    yearAgo: (n: number) => `${common.tracks(n)} з таго ж тыдня год таму`,
    winterLater: (when: string) => `Пуста: з'явіцца пасля першай зімы з дзённікам — ${when}`,
    yearAgoLater: (when: string) => `Пуста: дзённіку будзе год ${when} — тады і з'явіцца`,
    winterEmpty: "Пуста: мінулай зімой ты тут нічога не даслухаў",
    yearAgoEmpty: "Пуста: на гэтым тыдні год таму ты тут нічога не даслухаў",
  },
  desk: {
    empty: "Пакуль пуста",
    title: "Наладзіць падборку",
    closeHint: "Закрыць (Esc)",
    balance: "Знаёмае і новае",
    noNew:
      "Новых зараз няма: станцыі яшчэ не адказалі або знайшлі толькі тое, што ты ўжо чуў, — пакуль грае знаёмае.",
    next: "Далей у падборцы",
    isNew: "новае",
    isFamiliar: "знаёмае",
    familiarKey: "знаёмае: лайкі, гісторыя, дзённік",
    newKey: "новае: станцыі і падобныя",
    moreLike: (title: string) => `Больш такога, як «${title}»`,
    lessLike: (title: string) => `Менш такога, як «${title}»`,
    takeBackMore: (title: string) => `Прыбраць: больш такога, як «${title}»`,
    fromLike: (title: string) => `Падборка па «${title}»`,
    takeBackFrom: (title: string) => `Прыбраць: падборка па «${title}»`,
    takeBackLess: (title: string) => `Прыбраць: менш такога, як «${title}»`,
    sources: "З чаго",
    howOften: (source: string) => `Як часта: ${source}`,
    weights: { 0.5: "радзей", 1: "як звычайна", 2: "часцей" },
    known: "Што падборка ведае пра цябе",
    unreadable:
      "Дзённік зараз не чытаецца, таму падборка грае па правілах: лайк, потым два трэкі са станцый.",
    rules: {
      before: "Пакуль нічога: дзённік пусты. Падборка грае па правілах — ",
      strong: "лайк, потым два трэкі са станцый",
      after: ".",
    },
    rulesNext: (plays: number) =>
      `Кожны трэк, які ты даслухаеш, прапусціш або назавеш «не тое», запішацца ў дзённік — і падборка пачне вучыцца. Праз ${plays} праслухоўванняў вывучанае стане важнейшым за правілы.`,
    learning: {
      before: "Вучуся: ",
      strong: (plays: number, of: number) => `${plays} з ${of}`,
      after: " праслухоўванняў — пакуль правілы важнейшыя.",
    },
    learned: {
      before: "Вывучана па ",
      strong: (plays: number) => countIn("be", plays),
      after: (plays: number) =>
        ` ${ruPlural(plays, ["праслухоўванні", "праслухоўваннях", "праслухоўваннях"])} дзённіка.`,
    },
    heardOut: "Даслухоўваеш",
    left: "Кідаеш у першыя секунды",
    heardOutOf: (n: number, of: number) => `даслухоўваеш ${n} з ${of}`,
    leftOf: (n: number, of: number) => `кідаеш ${n} з ${of}`,
    rejected: (n: number) => `«Не тое» — ${common.tracks(n)}: іх падборка больш не прапануе.`,
    hearing: (n: number) => `Слых уключаны: падборка пачула ${common.tracks(n)}`,
  },
  /** «Сбросить подборку» at the foot of «Настроить подборку». */
  startOver: {
    button: "Скінуць падборку",
    hint: "Забыць, чаму яна навучылася, і вучыцца нанова",
    /** When it began to learn again. */
    since: (at: number) =>
      `Вучыцца нанова з ${new Date(at).toLocaleDateString("be-BY", { day: "numeric", month: "long" })}`,
    ask: "Падборка забудзе ўсё, чаму навучылася: даслуханае і прапушчанае да гэтай хвіліны, націсканні, паўзункі і налады гэтай панэлі. Дзённік застанецца цэлым — яна проста пачне вучыцца па ім нанова, з гэтага моманту. Каб пацвердзіць, напішы cloudify.",
    typeLabel: (word: string) => `Напішы ${word}`,
    yes: "Скінуць",
    no: "Адмена",
    done: "Падборка скінута: вучыцца нанова з гэтай хвіліны",
    undo: "Вярнуць",
    bringBack: "Вярнуць вывучанае",
    broughtBack: "Падборка зноў памятае ўвесь дзённік",
  },
  moment: {
    mood: "Настрой зараз",
    hardName: "Спакайней або жорсцей",
    darkName: "Святлей або цямней",
    calmer: "Спакайней",
    harder: "Жорсцей",
    lighter: "Святлей",
    darker: "Цямней",
    shifts: { calmer: "спакайней", harder: "жорсцей", lighter: "святлей", darker: "цямней" },
    usual: "як звычайна",
    degree: (shift: string, degree: Degree) =>
      degree === "slight" ? `крыху ${shift}` : degree === "much" ? `нашмат ${shift}` : shift,
    moodHint:
      "Пасунь — і падборка падладзіцца пад сам гук: энергію і яркасць. Самі паўзункі за гадзіну-паўтары вернуцца да звычайнага.",
    moodNow: (hard: string, dark: string, back: number | null) =>
      `Зараз: ${hard}, ${dark}${back === null ? "" : ` · вернецца да звычайнага прыкладна праз ${back} хв`}`,
    doing: "Чым заняты",
    activities: {
      work: "Праца",
      reading: "Чытанне",
      running: "Бег",
      road: "Дарога",
      sleep: "Засынаю",
    },
    activityNote: (activity: Activity, strict: boolean) =>
      `${BE_ACTIVITY[activity]}${
        strict ? ". Строга: толькі тое, у чаго праграма ўжо вымерала тэмп і гучнасць" : ""
      }. Праграма сама не адгадвае — націсні яшчэ раз, каб зняць.`,
    noActivity:
      "Скажы, чым заняты, — падборка падладзіцца і запомніць, што ты даслухоўваеш за гэтым.",
    partNow: (part: Part, plays: number) =>
      `Зараз ${BE_PARTS[part].name}: падборка цягнецца да таго, што ты даслухоўваеш ${BE_PARTS[part].when}${
        plays > 0
          ? ` (у дзённіку такіх праслухоўванняў ${plays})`
          : " — як толькі такія праслухоўванні з'явяцца ў дзённіку"
      }.`,
    weatherAndCheck: "Надвор'е і праверка",
    weather: "Надвор'е",
    weatherOff: "Выключана: праграма не запытвае надвор'е.",
    weatherNoCity:
      "Назаві свой горад у «Дзённіку» — надвор'е запытваецца толькі для яго, без дакладнага месца.",
    weatherNow: (city: string, sky: Weather["kind"], temp: number) =>
      `${city}: ${BE_SKY[sky] ?? sky}, ${temp > 0 ? "+" : ""}${Math.round(temp)}° — ад Open-Meteo, раз на паўгадзіны.`,
    weatherAsking: "Запытваю надвор'е… Без сеткі падборка проста абыходзіцца без яго.",
    checkTitle: "Праверыць, ці дапамагае",
    checkName: "Праверыць, ці дапамагае абстаноўка",
    checkOff: "Тыдзень з абстаноўкай, тыдзень без — і сумленнае параўнанне, колькі даслухоўваеш.",
    checking: (result: string | null) =>
      `Тыдзень падборка ўлічвае абстаноўку, тыдзень — не. ${result ?? ""}`,
  },
  check: {
    few: (on: number, off: number, need: number) =>
      `Пакуль мала праслухоўванняў: з абстаноўкай ${on}, без — ${off}; трэба хоць бы па ${need}.`,
    same: (on: number, off: number) =>
      `Розніцы няма: даслухоўваеш ${on} % з абстаноўкай і ${off} % без. Абстаноўка не дапамагае — так і ёсць.`,
    better: (on: number, off: number) =>
      `З абстаноўкай даслухоўваеш часцей: ${on} % супраць ${off} %.`,
    worse: (on: number, off: number) =>
      `Без абстаноўкі даслухоўваеш часцей: ${off} % супраць ${on} %. Яе можна выключыць.`,
  },
  badge: {
    learning: (plays: number, of: number) => `Вучуся: ${plays} з ${of}`,
    unreadable: "Дзённік не чытаецца — па правілах",
    rules: "Правілы па змаўчанні",
    learningHint: (of: number) =>
      `Падборка вучыцца на дзённіку: пасля ${of} праслухоўванняў вывучанае стане важнейшым за правілы`,
    rulesHint:
      "Падборка яшчэ нічога пра цябе не вывучыла і грае па правілах: лайк, потым два трэкі са станцый",
  },
  slider: { familiar: "Знаёмае", new: "Новае", name: "Знаёмае або новае" },
  said: {
    notThis: (title: string) => `«${title}» — больш не прапаную, і падобнага менш`,
    notThisShort: "Не тое — прыбраў",
    undo: "Вярнуць",
    anew: "Хваля нанова — па новых наладах",
    anewShort: "Хваля нанова",
    alreadyMore: (title: string) => `Ужо шукаю больш такога, як «${title}»`,
    more: (title: string) => `Далей — больш падобнага на «${title}»`,
    moreShort: "Больш такога",
  },
};
