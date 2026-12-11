import type { Weather } from "@/api/weather";
import type { Activity, Part } from "@/features/selection/context";
import type { Seed } from "@/features/selection/engine";
import type { MoodId } from "@/features/selection/moods";
import { area } from "@/i18n/area";
import { common } from "@/i18n/common";
import { countIn } from "@/i18n/numbers";
import { enPlural, ruPlural } from "@/i18n/plural";

// The words of «Подборка» (src/features/selection): its moods, the «почему»
// line under the playing track, «Настроить подборку» with its «Сейчас», and
// what the selection says while it plays.

/** A no-break space: «7 из 11» is never split across lines or cut in the middle. */
const NB = "\u00a0";

const RU_MONTHS_OF = [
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
];
const RU_MONTHS_IN = [
  "январе",
  "феврале",
  "марте",
  "апреле",
  "мае",
  "июне",
  "июле",
  "августе",
  "сентябре",
  "октябре",
  "ноябре",
  "декабре",
];
const EN_MONTHS = [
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
];

const ruTimes = (n: number) => `${n}${NB}${ruPlural(n, ["раз", "раза", "раз"])}`;
const enTimes = (n: number) => `${n}${NB}${enPlural(n, ["time", "times"])}`;
const ruOf = (n: number, of: number) => `${n}${NB}из${NB}${of}`;
const enOf = (n: number, of: number) => `${n}${NB}of${NB}${of}`;
const ruTitles = (titles: readonly string[]) => titles.map((title) => `«${title}»`).join(", ");
const enTitles = (titles: readonly string[]) => titles.map((title) => `“${title}”`).join(", ");

/** «Каждый третий трек»: the balance only ever lands on these. */
const RU_ORDINAL: Readonly<Record<number, string>> = {
  2: "второй",
  3: "третий",
  4: "четвёртый",
  6: "шестой",
  12: "двенадцатый",
};
const EN_ORDINAL: Readonly<Record<number, string>> = {
  2: "second",
  3: "third",
  4: "fourth",
  6: "sixth",
  12: "twelfth",
};
const ruEvery = (n: number) => RU_ORDINAL[n] ?? `${n}-й`;
function enEvery(n: number): string {
  const said = EN_ORDINAL[n];
  if (said) return said;
  const tens = n % 100;
  const suffix = tens > 10 && tens < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

/** What each activity does to the music, as the note under the chips says it. */
const RU_ACTIVITY: Readonly<Record<Activity, string>> = {
  work: "ровно и не мешает думать",
  reading: "тише и мягче",
  running: "только 150–190 ударов в минуту, бодро",
  road: "чуть бодрее обычного",
  sleep: "только тихое и медленное",
};
const EN_ACTIVITY: Readonly<Record<Activity, string>> = {
  work: "steady and easy to think to",
  reading: "quieter and softer",
  running: "only 150–190 beats per minute, upbeat",
  road: "a bit livelier than usual",
  sleep: "only quiet and slow",
};

/** The part of the day, and when it comes round: «ночь», «по ночам». */
const RU_PARTS: Readonly<Record<Part, { name: string; when: string }>> = {
  0: { name: "ночь", when: "по ночам" },
  1: { name: "утро", when: "по утрам" },
  2: { name: "день", when: "днём" },
  3: { name: "вечер", when: "по вечерам" },
};
const EN_PARTS: Readonly<Record<Part, { name: string; when: string }>> = {
  0: { name: "night", when: "at night" },
  1: { name: "morning", when: "in the mornings" },
  2: { name: "afternoon", when: "in the afternoons" },
  3: { name: "evening", when: "in the evenings" },
};

/** The sky, as Open-Meteo's kinds say it (an unknown kind is shown as it came). */
const RU_SKY: Readonly<Record<string, string>> = {
  clear: "ясно",
  clouds: "облачно",
  rain: "дождь",
  snow: "снег",
  fog: "туман",
  storm: "гроза",
};
const EN_SKY: Readonly<Record<string, string>> = {
  clear: "clear",
  clouds: "cloudy",
  rain: "rain",
  snow: "snow",
  fog: "fog",
  storm: "thunderstorm",
};

/** How strongly a mood slider leans: «чуть», plain, «намного». */
type Degree = "slight" | "plain" | "much";

export const selection = area({
  ru: {
    moods: {
      usual: "Как обычно",
      fav: "Любимое",
      new: "Незнакомое",
      up: "Бодрее",
      calm: "Спокойнее",
    },
    /** The line under «Подборка»: what this mood plays, truthfully. */
    moodLine: (mood: MoodId, likes: number | null) =>
      ({
        usual: `Бесконечно, из твоих ${likes ? `${countIn("ru", likes)} ` : ""}лайков и того, что ты слушаешь. Скипнутое сюда не вернётся.`,
        fav: "Только твои лайки, вперемешку.",
        new: "Похожее на то, что ты слушаешь, — от артистов, которых нет в твоих лайках.",
        up: "Быстрее и громче: под дорогу, зал или уборку.",
        calm: "Тише и медленнее: на ночь или чтобы сосредоточиться.",
      })[mood],
    /** When something happened, as a person says it: «сегодня утром», «вчера», «в субботу», «12 октября». */
    when: {
      today: { 0: "сегодня ночью", 1: "сегодня утром", 2: "сегодня днём", 3: "сегодня вечером" },
      yesterday: { 0: "вчера ночью", 1: "вчера утром", 2: "вчера днём", 3: "вчера вечером" },
      twoDaysAgo: "позавчера",
      /** By `Date.getDay()`: Sunday first. */
      onWeekday: [
        "в воскресенье",
        "в понедельник",
        "во вторник",
        "в среду",
        "в четверг",
        "в пятницу",
        "в субботу",
      ],
      onDate: (day: number, month: number, year: number | null) =>
        `${day} ${RU_MONTHS_OF[month]}${year === null ? "" : ` ${year}`}`,
      /** «в августе», «в марте 2027». */
      inMonth: (month: number, year: number | null) =>
        `в ${RU_MONTHS_IN[month]}${year === null ? "" : ` ${year}`}`,
    },
    /** The «почему» line: only words for the facts the engine worked out. */
    why: {
      /** What a radio or a related list grew from; `when` only for a track heard out. */
      grownFrom: (title: string, reason: Seed["reason"], related: boolean, when: string | null) => {
        switch (reason) {
          case "finished":
            return when === null
              ? `Похож на «${title}» — его ты дослушал`
              : `Похож на «${title}» — ты дослушал его ${when}`;
          case "more":
            return `Похож на «${title}» — ты просил больше такого`;
          case "from":
            return `Похож на «${title}» — с него началась подборка`;
          case "played":
            return related
              ? `Похож на «${title}» — его ты включал последним`
              : `Со станции по «${title}» — его ты включал последним`;
          case "liked":
            return related
              ? `Похож на «${title}» — твой последний лайк`
              : `Со станции по «${title}» — твой последний лайк`;
        }
      },
      more: (title: string) => `Ты просил больше такого, как «${title}»`,
      from: (title: string) => `Близко к «${title}» — с него началась подборка`,
      likedNow: (title: string) => `Ты только что лайкнул «${title}» — его артист`,
      winter: (times: number) =>
        times > 1 ? `Прошлой зимой ты слушал его ${ruTimes(times)}` : "Прошлой зимой ты его слушал",
      yearAgo: (times: number) =>
        times > 1
          ? `Эту неделю год назад ты слушал его ${ruTimes(times)}`
          : "Эту неделю год назад ты слушал то же",
      history: (when: string | null) =>
        when === null ? "Из твоей истории" : `Из истории: слушал ${when}`,
      liked: "Из твоих лайков",
      finished: (times: number, of: number) =>
        times === of
          ? of === 1
            ? "ты дослушал его"
            : `дослушал все${NB}${of}`
          : `дослушал ${ruOf(times, of)}`,
      again: (times: number) => `ставил на повтор ${ruTimes(times)}`,
      missed: (when: string) => `давно не слышал — последний раз ${when}`,
      artist: (name: string, finished: number, plays: number) =>
        `${name}: дослушиваешь ${ruOf(finished, plays)}`,
      stranger: "новый для тебя артист",
      soundsLike: (title: string) => `звучит как «${title}» — его ты дослушиваешь`,
      sound: (bpm: number | null) =>
        bpm
          ? `звучит как то, что ты дослушиваешь (${Math.round(bpm)}${NB}BPM)`
          : "звучит как то, что ты дослушиваешь",
      rules: "пока по правилам — тебя ещё не выучил",
    },
    /** What a position of the balance means, in one sentence. */
    mix: {
      familiarOnly: "Только знакомое: лайки, история и дневник",
      newOnly: "Только новое: станции и похожие треки",
      even: "Поровну знакомого и нового",
      everyNew: (n: number) => `Каждый ${ruEvery(n)} трек — новый`,
      everyFamiliar: (n: number) => `Каждый ${ruEvery(n)} трек — знакомый, остальное новое`,
    },
    sourceNames: {
      likes: "Лайки",
      history: "История",
      winter: "Прошлой зимой",
      yearAgo: "Эта неделя год назад",
      stations: "Станции",
      related: "Похожие треки",
    },
    /** What each source holds now, or honestly why it holds nothing yet. */
    source: {
      likes: (n: number) => `${common.ru.tracks(n)} · недавно игравшие — в конце`,
      likesEmpty: "Пусто: поставь пару лайков на SoundCloud",
      history: (n: number) =>
        `${common.ru.tracks(n)} из истории SoundCloud и дневника, которые ты дослушиваешь`,
      historyLater:
        "Пусто: история SoundCloud придёт, когда дневник узнает, что из неё ты дослушиваешь",
      historyEmpty:
        "Пусто: из истории SoundCloud сейчас нечего предложить сверх лайков и недавнего",
      /** By the first two tracks the radios grew from. */
      stations: (titles: readonly string[], reason: "finished" | "played" | "liked") =>
        reason === "finished"
          ? `По ${ruTitles(titles)} — ${titles.length > 1 ? "их" : "его"} ты дослушал недавно`
          : reason === "played"
            ? `По ${ruTitles(titles)} — его ты включал последним`
            : `По ${ruTitles(titles)} — твоему последнему лайку`,
      stationsEmpty: "Пусто: не от чего начать — нет ни истории, ни лайков",
      related: (titles: readonly string[]) => `Рядом с ${ruTitles(titles)}`,
      relatedEmpty: "Пусто: появятся, когда дослушаешь первый трек",
      winter: (n: number) => `${common.ru.tracks(n)}, которые ты дослушивал прошлой зимой`,
      yearAgo: (n: number) => `${common.ru.tracks(n)} с той же недели год назад`,
      /** `when` is a month with its year: «в марте 2027». */
      winterLater: (when: string) => `Пусто: появится ${when} — после первой зимы с дневником`,
      yearAgoLater: (when: string) => `Пусто: появится ${when}, когда дневнику будет год`,
      winterEmpty: "Пусто: прошлой зимой ты здесь ничего не дослушал",
      yearAgoEmpty: "Пусто: в эту неделю год назад ты здесь ничего не дослушал",
    },
    /** «Настроить подборку». */
    desk: {
      empty: "Пока пусто",
      title: "Настроить подборку",
      closeHint: "Закрыть (Esc)",
      balance: "Знакомое и новое",
      noNew:
        "Новых сейчас нет: станции ещё не ответили или нашли только то, что ты уже слышал, — пока играет знакомое.",
      next: "Дальше в подборке",
      isNew: "новое",
      isFamiliar: "знакомое",
      familiarKey: "знакомое: лайки, история, дневник",
      newKey: "новое: станции и похожие",
      moreLike: (title: string) => `Больше такого, как «${title}»`,
      lessLike: (title: string) => `Меньше такого, как «${title}»`,
      takeBackMore: (title: string) => `Убрать: больше такого, как «${title}»`,
      fromLike: (title: string) => `Подборка по «${title}»`,
      takeBackFrom: (title: string) => `Убрать: подборка по «${title}»`,
      takeBackLess: (title: string) => `Убрать: меньше такого, как «${title}»`,
      sources: "Из чего",
      howOften: (source: string) => `Как часто: ${source}`,
      /** A source's weight. */
      weights: { 0.5: "реже", 1: "как обычно", 2: "чаще" },
      known: "Что подборка знает о тебе",
      unreadable:
        "Дневник сейчас не читается, поэтому подборка играет по правилам: лайк, потом два трека со станций.",
      /** A sentence with its middle in bold: before, the bold part, after. */
      rules: {
        before: "Пока ничего: дневник пустой. Подборка играет по правилам — ",
        strong: "лайк, потом два трека со станций",
        after: ".",
      },
      rulesNext: (plays: number) =>
        `Каждый трек, который ты дослушаешь, пропустишь или назовёшь «не то», запишется в дневник — и подборка начнёт учиться. Через ${plays} прослушиваний выученное станет главнее правил.`,
      learning: {
        before: "Учусь: ",
        strong: (plays: number, of: number) => `${plays} из ${of}`,
        after: " прослушиваний — пока правила главнее.",
      },
      learned: {
        before: "Выучено по ",
        strong: (plays: number) => countIn("ru", plays),
        after: (plays: number) =>
          ` ${ruPlural(plays, ["прослушиванию", "прослушиваниям", "прослушиваниям"])} дневника.`,
      },
      heardOut: "Дослушиваешь",
      left: "Бросаешь в первые секунды",
      heardOutOf: (n: number, of: number) => `дослушиваешь ${n} из ${of}`,
      leftOf: (n: number, of: number) => `бросаешь ${n} из ${of}`,
      rejected: (n: number) => `«Не то» — ${common.ru.tracks(n)}: их подборка больше не предложит.`,
      /** Shown only where the app can hear: how many tracks it has heard. */
      hearing: (n: number) => `Слух включён: подборка услышала ${common.ru.tracks(n)}`,
    },
    /** «Сейчас» in «Настроить подборку»: the moment the selection leans on. */
    /** «Сбросить подборку» at the foot of «Настроить подборку». */
    startOver: {
      button: "Сбросить подборку",
      hint: "Забыть, чему она научилась, и учиться заново",
      /** When it began to learn again. */
      since: (at: number) =>
        `Учится заново с ${new Date(at).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}`,
      ask: "Подборка забудет всё, чему научилась: дослушанное и пропущенное до этой минуты, нажатия, ползунки и настройки этой панели. Дневник останется целым — она просто начнёт учиться по нему заново, с этого момента. Чтобы подтвердить, напиши cloudify.",
      typeLabel: (word: string) => `Напиши ${word}`,
      yes: "Сбросить",
      no: "Отмена",
      done: "Подборка сброшена: учится заново с этой минуты",
      undo: "Вернуть",
      bringBack: "Вернуть выученное",
      broughtBack: "Подборка снова помнит всё из дневника",
    },
    moment: {
      mood: "Настроение сейчас",
      hardName: "Спокойнее или жёстче",
      darkName: "Светлее или темнее",
      calmer: "Спокойнее",
      harder: "Жёстче",
      lighter: "Светлее",
      darker: "Темнее",
      /** Where a slider leans, inside a sentence. */
      shifts: { calmer: "спокойнее", harder: "жёстче", lighter: "светлее", darker: "темнее" },
      usual: "как обычно",
      degree: (shift: string, degree: Degree) =>
        degree === "slight" ? `чуть ${shift}` : degree === "much" ? `намного ${shift}` : shift,
      moodHint:
        "Сдвинь — и подборка подстроится по самому звуку: энергии и яркости. Сами ползунки за час-полтора вернутся к обычному.",
      /** `back`: minutes until the sliders are back where they were. */
      moodNow: (hard: string, dark: string, back: number | null) =>
        `Сейчас: ${hard}, ${dark}${back === null ? "" : ` · вернётся к обычному примерно через ${back} мин`}`,
      doing: "Чем занят",
      activities: {
        work: "Работа",
        reading: "Чтение",
        running: "Бег",
        road: "Дорога",
        sleep: "Засыпаю",
      },
      /** `strict`: running and falling asleep hold the music to its measured sound. */
      activityNote: (activity: Activity, strict: boolean) =>
        `${RU_ACTIVITY[activity]}${
          strict ? ". Строго: только то, у чего приложение уже измерило темп и громкость" : ""
        }. Приложение само не угадывает — нажми ещё раз, чтобы снять.`,
      noActivity:
        "Скажи, чем занят, — подборка подстроится и запомнит, что ты дослушиваешь за этим.",
      partNow: (part: Part, plays: number) =>
        `Сейчас ${RU_PARTS[part].name}: подборка тянется к тому, что ты дослушиваешь ${RU_PARTS[part].when}${
          plays > 0
            ? ` (в дневнике таких прослушиваний ${plays})`
            : " — как только такие прослушивания появятся в дневнике"
        }.`,
      weatherAndCheck: "Погода и проверка",
      weather: "Погода",
      weatherOff: "Выключена: приложение погоду не спрашивает.",
      weatherNoCity:
        "Назови свой город в «Дневнике» — погода спрашивается только для него, без точного места.",
      weatherNow: (city: string, sky: Weather["kind"], temp: number) =>
        `${city}: ${RU_SKY[sky] ?? sky}, ${temp > 0 ? "+" : ""}${Math.round(temp)}° — от Open-Meteo, раз в полчаса.`,
      weatherAsking: "Спрашиваю погоду… Без сети подборка просто обходится без неё.",
      checkTitle: "Проверить, помогает ли",
      checkName: "Проверить, помогает ли обстановка",
      checkOff: "Неделя с обстановкой, неделя без — и честное сравнение, сколько дослушиваешь.",
      /** `result`: what the check shows so far. */
      checking: (result: string | null) =>
        `Неделю подборка учитывает обстановку, неделю нет. ${result ?? ""}`,
    },
    /** The check's answer in plain words, never claiming more than the plays show. */
    check: {
      few: (on: number, off: number, need: number) =>
        `Пока мало прослушиваний: с обстановкой ${on}, без — ${off}; нужно хотя бы по ${need}.`,
      same: (on: number, off: number) =>
        `Разницы нет: дослушиваешь ${on} % с обстановкой и ${off} % без. Обстановка не помогает — так и есть.`,
      better: (on: number, off: number) =>
        `С обстановкой дослушиваешь чаще: ${on} % против ${off} %.`,
      worse: (on: number, off: number) =>
        `Без обстановки дослушиваешь чаще: ${off} % против ${on} %. Её можно выключить.`,
    },
    /** The honest note of how much the selection has learned. */
    badge: {
      learning: (plays: number, of: number) => `Учусь: ${plays} из ${of}`,
      unreadable: "Дневник не читается — по правилам",
      rules: "Правила по умолчанию",
      learningHint: (of: number) =>
        `Подборка учится на дневнике: после ${of} прослушиваний выученное станет главнее правил`,
      rulesHint:
        "Подборка ещё ничего о тебе не выучила и играет по правилам: лайк, потом два трека со станций",
    },
    /** «Знакомое ↔ новое». */
    slider: { familiar: "Знакомое", new: "Новое", name: "Знакомое или новое" },
    /** What the player says after a press on the playing track. */
    said: {
      notThis: (title: string) => `«${title}» — больше не предложу, и похожего меньше`,
      notThisShort: "Не то — убрал",
      undo: "Вернуть",
      anew: "Волна заново — под новые настройки",
      anewShort: "Волна заново",
      alreadyMore: (title: string) => `Уже ищу больше такого, как «${title}»`,
      more: (title: string) => `Дальше — больше похожего на «${title}»`,
      moreShort: "Больше такого",
    },
  },
  en: {
    moods: {
      usual: "As usual",
      fav: "Favorites",
      new: "New to you",
      up: "Livelier",
      calm: "Calmer",
    },
    moodLine: (mood: MoodId, likes: number | null) =>
      ({
        usual: `Endless, from your ${likes ? `${countIn("en", likes)} ` : ""}likes and what you listen to. Skipped tracks won't come back.`,
        fav: "Only your likes, shuffled.",
        new: "Similar to what you listen to — from artists who aren't in your likes.",
        up: "Faster and louder: for the road, the gym or cleaning up.",
        calm: "Quieter and slower: for the night or to focus.",
      })[mood],
    when: {
      today: {
        0: "early this morning",
        1: "this morning",
        2: "this afternoon",
        3: "this evening",
      },
      yesterday: {
        0: "early yesterday morning",
        1: "yesterday morning",
        2: "yesterday afternoon",
        3: "yesterday evening",
      },
      twoDaysAgo: "two days ago",
      onWeekday: [
        "on Sunday",
        "on Monday",
        "on Tuesday",
        "on Wednesday",
        "on Thursday",
        "on Friday",
        "on Saturday",
      ],
      onDate: (day: number, month: number, year: number | null) =>
        `on ${EN_MONTHS[month]} ${day}${year === null ? "" : `, ${year}`}`,
      inMonth: (month: number, year: number | null) =>
        `in ${EN_MONTHS[month]}${year === null ? "" : ` ${year}`}`,
    },
    why: {
      grownFrom: (title: string, reason: Seed["reason"], related: boolean, when: string | null) => {
        switch (reason) {
          case "finished":
            return when === null
              ? `Similar to “${title}” — you played it to the end`
              : `Similar to “${title}” — you played it to the end ${when}`;
          case "more":
            return `Similar to “${title}” — you asked for more like it`;
          case "from":
            return `Similar to “${title}” — your mix started from it`;
          case "played":
            return related
              ? `Similar to “${title}” — the last one you played`
              : `From the “${title}” station — the last one you played`;
          case "liked":
            return related
              ? `Similar to “${title}” — your latest like`
              : `From the “${title}” station — your latest like`;
        }
      },
      more: (title: string) => `You asked for more like “${title}”`,
      from: (title: string) => `Close to “${title}”, the track this mix started from`,
      likedNow: (title: string) => `You just liked “${title}” — same artist`,
      winter: (times: number) =>
        times > 1 ? `Last winter you played it ${enTimes(times)}` : "You played it last winter",
      yearAgo: (times: number) =>
        times > 1
          ? `This week a year ago you played it ${enTimes(times)}`
          : "You played it this week a year ago",
      history: (when: string | null) =>
        when === null ? "From your history" : `From your history: played ${when}`,
      liked: "From your likes",
      finished: (times: number, of: number) =>
        times === of
          ? of === 1
            ? "you played it to the end"
            : `played to the end all${NB}${of}${NB}times`
          : `played to the end ${enOf(times, of)} times`,
      again: (times: number) => `put it on repeat ${enTimes(times)}`,
      missed: (when: string) => `haven't heard it in a while — last time ${when}`,
      artist: (name: string, finished: number, plays: number) =>
        `${name}: you play ${enOf(finished, plays)} to the end`,
      stranger: "an artist new to you",
      soundsLike: (title: string) => `sounds like “${title}”, which you play to the end`,
      sound: (bpm: number | null) =>
        bpm
          ? `sounds like what you play to the end (${Math.round(bpm)}${NB}BPM)`
          : "sounds like what you play to the end",
      rules: "by the rules for now — I don't know your taste yet",
    },
    mix: {
      familiarOnly: "Only familiar: likes, history and the diary",
      newOnly: "Only new: stations and similar tracks",
      even: "Half familiar, half new",
      everyNew: (n: number) => `Every ${enEvery(n)} track is new`,
      everyFamiliar: (n: number) => `Every ${enEvery(n)} track is familiar, the rest are new`,
    },
    sourceNames: {
      likes: "Likes",
      history: "History",
      winter: "Last winter",
      yearAgo: "This week a year ago",
      stations: "Stations",
      related: "Similar tracks",
    },
    source: {
      likes: (n: number) => `${common.en.tracks(n)} · recently played ones go last`,
      likesEmpty: "Empty: like a couple of tracks on SoundCloud",
      history: (n: number) =>
        `${common.en.tracks(n)} from your SoundCloud history and diary that you play to the end`,
      historyLater:
        "Empty: SoundCloud history arrives once the diary learns which of its tracks you play to the end",
      historyEmpty:
        "Empty: SoundCloud history has nothing to add right now beyond likes and recent plays",
      stations: (titles: readonly string[], reason: "finished" | "played" | "liked") =>
        reason === "finished"
          ? `Based on ${enTitles(titles)} — you played ${titles.length > 1 ? "them" : "it"} to the end recently`
          : reason === "played"
            ? `Based on ${enTitles(titles)} — the last one you played`
            : `Based on ${enTitles(titles)} — your latest like`,
      stationsEmpty: "Empty: nothing to start from — no history and no likes",
      related: (titles: readonly string[]) => `Close to ${enTitles(titles)}`,
      relatedEmpty: "Empty: they'll show up once you play your first track to the end",
      winter: (n: number) => `${common.en.tracks(n)} you played to the end last winter`,
      yearAgo: (n: number) => `${common.en.tracks(n)} from the same week a year ago`,
      winterLater: (when: string) =>
        `Empty: arrives ${when} — after your first winter with the diary`,
      yearAgoLater: (when: string) => `Empty: arrives ${when}, when the diary turns one`,
      winterEmpty: "Empty: you didn't play anything to the end here last winter",
      yearAgoEmpty: "Empty: you didn't play anything to the end here this week a year ago",
    },
    desk: {
      empty: "Empty for now",
      title: "Tune the mix",
      closeHint: "Close (Esc)",
      balance: "Familiar and new",
      noNew:
        "Nothing new right now: the stations haven't answered yet or found only what you've already heard — familiar tracks play meanwhile.",
      next: "Up next in the mix",
      isNew: "new",
      isFamiliar: "familiar",
      familiarKey: "familiar: likes, history, diary",
      newKey: "new: stations and similar",
      moreLike: (title: string) => `More like “${title}”`,
      lessLike: (title: string) => `Less like “${title}”`,
      takeBackMore: (title: string) => `Remove: more like “${title}”`,
      fromLike: (title: string) => `Mix from “${title}”`,
      takeBackFrom: (title: string) => `Remove: mix from “${title}”`,
      takeBackLess: (title: string) => `Remove: less like “${title}”`,
      sources: "Made from",
      howOften: (source: string) => `How often: ${source}`,
      weights: { 0.5: "less", 1: "as usual", 2: "more" },
      known: "What the mix knows about you",
      unreadable:
        "The diary can't be read right now, so the mix plays by the rules: a like, then two tracks from stations.",
      rules: {
        before: "Nothing yet: the diary is empty. The mix plays by the rules — ",
        strong: "a like, then two tracks from stations",
        after: ".",
      },
      rulesNext: (plays: number) =>
        `Every track you play to the end, skip or call “not this” goes into the diary — and the mix starts learning. After ${plays} plays, what it has learned outweighs the rules.`,
      learning: {
        before: "Learning: ",
        strong: (plays: number, of: number) => `${plays} of ${of}`,
        after: " plays — the rules still lead for now.",
      },
      learned: {
        before: "Learned from ",
        strong: (plays: number) => countIn("en", plays),
        after: (plays: number) => ` diary ${enPlural(plays, ["play", "plays"])}.`,
      },
      heardOut: "You play to the end",
      left: "You drop in the first seconds",
      heardOutOf: (n: number, of: number) => `${n} of ${of} to the end`,
      leftOf: (n: number, of: number) => `${n} of ${of} dropped`,
      rejected: (n: number) =>
        `“Not this” — ${common.en.tracks(n)}: the mix won't offer them again.`,
      hearing: (n: number) => `Hearing is on: ${common.en.tracks(n)} heard`,
    },
    /** «Сбросить подборку» at the foot of «Настроить подборку». */
    startOver: {
      button: "Reset the mix",
      hint: "Forget what it learned and learn again",
      /** When it began to learn again. */
      since: (at: number) =>
        `Learning again since ${new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`,
      ask: "The mix will forget everything it learned: what you heard out and skipped until now, your presses, the sliders and this panel's settings. The diary stays whole — the mix just starts learning from it again, from this moment. To confirm, type cloudify.",
      typeLabel: (word: string) => `Type ${word}`,
      yes: "Reset",
      no: "Cancel",
      done: "The mix is reset: it learns again from now",
      undo: "Undo",
      bringBack: "Bring back what it learned",
      broughtBack: "The mix remembers the whole diary again",
    },
    moment: {
      mood: "Mood right now",
      hardName: "Calmer or harder",
      darkName: "Lighter or darker",
      calmer: "Calmer",
      harder: "Harder",
      lighter: "Lighter",
      darker: "Darker",
      shifts: { calmer: "calmer", harder: "harder", lighter: "lighter", darker: "darker" },
      usual: "as usual",
      degree: (shift: string, degree: Degree) =>
        degree === "slight" ? `a bit ${shift}` : degree === "much" ? `much ${shift}` : shift,
      moodHint:
        "Move them and the mix follows the sound itself: energy and brightness. The sliders drift back to usual within an hour or so.",
      moodNow: (hard: string, dark: string, back: number | null) =>
        `Right now: ${hard}, ${dark}${back === null ? "" : ` · back to usual in about ${back} min`}`,
      doing: "What you're doing",
      activities: {
        work: "Work",
        reading: "Reading",
        running: "Running",
        road: "On the road",
        sleep: "Falling asleep",
      },
      activityNote: (activity: Activity, strict: boolean) =>
        `${EN_ACTIVITY[activity]}${
          strict
            ? ". Strict: only tracks whose tempo and loudness the app has already measured"
            : ""
        }. The app never guesses — press again to clear.`,
      noActivity:
        "Say what you're doing — the mix adjusts and remembers what you play to the end while you do it.",
      partNow: (part: Part, plays: number) =>
        `It's ${EN_PARTS[part].name} now: the mix leans toward what you play to the end ${EN_PARTS[part].when}${
          plays > 0
            ? ` (${countIn("en", plays)} such ${enPlural(plays, ["play", "plays"])} in the diary)`
            : " — once such plays show up in the diary"
        }.`,
      weatherAndCheck: "Weather and the check",
      weather: "Weather",
      weatherOff: "Off: the app doesn't ask for the weather.",
      weatherNoCity:
        "Set your city in “Diary” — the weather is looked up for it alone, never your exact location.",
      weatherNow: (city: string, sky: Weather["kind"], temp: number) =>
        `${city}: ${EN_SKY[sky] ?? sky}, ${Math.round(temp)}°C — from Open-Meteo, every half hour.`,
      weatherAsking: "Checking the weather… Offline, the mix simply does without it.",
      checkTitle: "Check if it helps",
      checkName: "Check if context helps",
      checkOff:
        "A week with context, a week without — and an honest comparison of how much you play to the end.",
      checking: (result: string | null) =>
        `One week the mix uses context, the next it doesn't. ${result ?? ""}`,
    },
    check: {
      few: (on: number, off: number, need: number) =>
        `Not enough plays yet: ${countIn("en", on)} with context, ${countIn("en", off)} without; it needs at least ${need} each.`,
      same: (on: number, off: number) =>
        `No difference: you play ${on}% to the end with context and ${off}% without. Context doesn't help — that's how it is.`,
      better: (on: number, off: number) =>
        `With context you play more to the end: ${on}% vs ${off}%.`,
      worse: (on: number, off: number) =>
        `Without context you play more to the end: ${off}% vs ${on}%. You can turn it off.`,
    },
    badge: {
      learning: (plays: number, of: number) => `Learning: ${plays} of ${of}`,
      unreadable: "Diary unreadable — by the rules",
      rules: "Default rules",
      learningHint: (of: number) =>
        `The mix learns from your diary: after ${of} plays, what it has learned outweighs the rules`,
      rulesHint:
        "The mix hasn't learned anything about you yet and plays by the rules: a like, then two tracks from stations",
    },
    slider: { familiar: "Familiar", new: "New", name: "Familiar or new" },
    said: {
      notThis: (title: string) => `“${title}” — won't suggest it again, and less like it`,
      notThisShort: "Not this — removed",
      undo: "Undo",
      anew: "The mix starts anew, with the new settings",
      anewShort: "Mix started anew",
      alreadyMore: (title: string) => `Already looking for more like “${title}”`,
      more: (title: string) => `Next: more like “${title}”`,
      moreShort: "More like this",
    },
  },
});
