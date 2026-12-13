import type { Weather } from "@/api/weather";
import type { Activity, Part } from "@/features/selection/context";
import type { Seed } from "@/features/selection/engine";
import type { MoodId } from "@/features/selection/moods";
import type { Words } from "@/i18n";
import { common } from "@/i18n/de/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

/** A no-break space: «7 von 11» is never split across lines or cut in the middle. */
const NB = " ";

const DE_MONTHS = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

const deTimes = (n: number) => `${n}${NB}Mal`;

const deOf = (n: number, of: number) => `${n}${NB}von${NB}${of}`;

const deTitles = (titles: readonly string[]) => titles.map((title) => `„${title}“`).join(", ");

/** «Jeder dritte Titel»: the balance only ever lands on these. */
const DE_ORDINAL: Readonly<Record<number, string>> = {
  2: "zweite",
  3: "dritte",
  4: "vierte",
  5: "fünfte",
  6: "sechste",
  7: "siebte",
  8: "achte",
  9: "neunte",
  10: "zehnte",
  12: "zwölfte",
};

function deEvery(n: number): string {
  return DE_ORDINAL[n] ?? `${n}.`;
}

const DE_ACTIVITY: Readonly<Record<Activity, string>> = {
  work: "gleichmäßig und leicht zum Nachdenken",
  reading: "leiser und weicher",
  running: "nur 150–190 Schläge pro Minute, schwungvoll",
  road: "etwas lebhafter als sonst",
  sleep: "nur leise und langsam",
};

const DE_PARTS: Readonly<Record<Part, { name: string; when: string }>> = {
  0: { name: "Nacht", when: "nachts" },
  1: { name: "Morgen", when: "morgens" },
  2: { name: "Nachmittag", when: "nachmittags" },
  3: { name: "Abend", when: "abends" },
};

const DE_SKY: Readonly<Record<string, string>> = {
  clear: "klar",
  clouds: "bewölkt",
  rain: "Regen",
  snow: "Schnee",
  fog: "Nebel",
  storm: "Gewitter",
};

/** How strongly a mood slider leans: «etwas», plain, «viel». */
type Degree = "slight" | "plain" | "much";

export const selection: Words["selection"] = {
  moods: {
    usual: "Wie üblich",
    fav: "Favoriten",
    new: "Neu für dich",
    up: "Lebhafter",
    calm: "Ruhiger",
  },
  moodLine: (mood: MoodId, likes: number | null) =>
    ({
      usual: `Endlos, aus deinen ${likes ? `${countIn("de", likes)} ` : ""}Likes und dem, was du hörst. Übersprungene Titel kommen nicht wieder.`,
      fav: "Nur deine Likes, gemischt.",
      new: "Ähnlich wie das, was du hörst – von Künstlern, die nicht in deinen Likes sind.",
      up: "Schneller und lauter: für unterwegs, das Fitnessstudio oder zum Aufräumen.",
      calm: "Leiser und langsamer: für die Nacht oder zum Konzentrieren.",
    })[mood],
  when: {
    today: {
      0: "heute früh",
      1: "heute Morgen",
      2: "heute Nachmittag",
      3: "heute Abend",
    },
    yesterday: {
      0: "gestern früh",
      1: "gestern Morgen",
      2: "gestern Nachmittag",
      3: "gestern Abend",
    },
    twoDaysAgo: "vorgestern",
    onWeekday: [
      "am Sonntag",
      "am Montag",
      "am Dienstag",
      "am Mittwoch",
      "am Donnerstag",
      "am Freitag",
      "am Samstag",
    ],
    onDate: (day: number, month: number, year: number | null) =>
      `am ${day}. ${DE_MONTHS[month]}${year === null ? "" : ` ${year}`}`,
    inMonth: (month: number, year: number | null) =>
      `im ${DE_MONTHS[month]}${year === null ? "" : ` ${year}`}`,
  },
  why: {
    grownFrom: (title: string, reason: Seed["reason"], related: boolean, when: string | null) => {
      switch (reason) {
        case "finished":
          return when === null
            ? `Ähnlich wie „${title}“ – du hast ihn bis zum Ende gehört`
            : `Ähnlich wie „${title}“ – du hast ihn ${when} bis zum Ende gehört`;
        case "more":
          return `Ähnlich wie „${title}“ – du wolltest mehr davon`;
        case "from":
          return `Ähnlich wie „${title}“ – dein Mix hat damit begonnen`;
        case "played":
          return related
            ? `Ähnlich wie „${title}“ – der Letzte, den du gespielt hast`
            : `Vom Sender „${title}“ – der Letzte, den du gespielt hast`;
        case "liked":
          return related
            ? `Ähnlich wie „${title}“ – dein neuester Like`
            : `Vom Sender „${title}“ – dein neuester Like`;
      }
    },
    more: (title: string) => `Du wolltest mehr wie „${title}“`,
    from: (title: string) => `Nah an „${title}“, mit dem dein Mix begann`,
    likedNow: (title: string) => `Du hast gerade „${title}“ geliked – derselbe Künstler`,
    winter: (times: number) =>
      times > 1
        ? `Letzten Winter hast du ihn ${deTimes(times)} gespielt`
        : "Letzten Winter hast du ihn gespielt",
    yearAgo: (times: number) =>
      times > 1
        ? `In dieser Woche vor einem Jahr hast du ihn ${deTimes(times)} gespielt`
        : "In dieser Woche vor einem Jahr hast du ihn gespielt",
    history: (when: string | null) =>
      when === null ? "Aus deinem Verlauf" : `Aus deinem Verlauf: gespielt ${when}`,
    liked: "Aus deinen Likes",
    finished: (times: number, of: number) =>
      times === of
        ? of === 1
          ? "du hast ihn bis zum Ende gehört"
          : `alle${NB}${of}${NB}Mal bis zum Ende gehört`
        : `${deOf(times, of)} Mal bis zum Ende gehört`,
    again: (times: number) => `${deTimes(times)} auf Wiederholung gestellt`,
    missed: (when: string) => `schon länger nicht gehört – zuletzt ${when}`,
    artist: (name: string, finished: number, plays: number) =>
      `${name}: Du hörst ${deOf(finished, plays)} bis zum Ende`,
    stranger: "ein neuer Künstler für dich",
    soundsLike: (title: string) => `klingt wie „${title}“, den du bis zum Ende hörst`,
    sound: (bpm: number | null) =>
      bpm
        ? `klingt wie das, was du bis zum Ende hörst (${Math.round(bpm)}${NB}BPM)`
        : "klingt wie das, was du bis zum Ende hörst",
    rules: "vorerst nach Regeln – ich kenne deinen Geschmack noch nicht",
  },
  mix: {
    familiarOnly: "Nur Bekanntes: Likes, Verlauf und Tagebuch",
    newOnly: "Nur Neues: Sender und ähnliche Titel",
    even: "Halb bekannt, halb neu",
    everyNew: (n: number) => `Jeder ${deEvery(n)} Titel ist neu`,
    everyFamiliar: (n: number) => `Jeder ${deEvery(n)} Titel ist bekannt, der Rest ist neu`,
  },
  sourceNames: {
    likes: "Likes",
    history: "Verlauf",
    winter: "Letzter Winter",
    yearAgo: "Diese Woche vor einem Jahr",
    stations: "Sender",
    related: "Ähnliche Titel",
  },
  source: {
    likes: (n: number) => `${common.tracks(n)} · zuletzt gespielte kommen ans Ende`,
    likesEmpty: "Leer: Like ein paar Titel auf SoundCloud",
    history: (n: number) =>
      `${common.tracks(n)} aus deinem SoundCloud-Verlauf und Tagebuch, die du bis zum Ende hörst`,
    historyLater:
      "Leer: Der SoundCloud-Verlauf kommt, sobald das Tagebuch lernt, welche seiner Titel du bis zum Ende hörst",
    historyEmpty:
      "Leer: Der SoundCloud-Verlauf hat gerade nichts hinzuzufügen, außer Likes und zuletzt Gespieltem",
    stations: (titles: readonly string[], reason: "finished" | "played" | "liked") =>
      reason === "finished"
        ? `Basiert auf ${deTitles(titles)} – ${titles.length > 1 ? "sie" : "ihn"} hast du kürzlich bis zum Ende gehört`
        : reason === "played"
          ? `Basiert auf ${deTitles(titles)} – zuletzt gespielt`
          : `Basiert auf ${deTitles(titles)} – dein neuester Like`,
    stationsEmpty: "Leer: nichts, womit man anfangen könnte – kein Verlauf und keine Likes",
    related: (titles: readonly string[]) => `Ähnlich wie ${deTitles(titles)}`,
    relatedEmpty: "Leer: Sie erscheinen, sobald du den ersten Titel bis zum Ende hörst",
    winter: (n: number) => `${common.tracks(n)}, die du letzten Winter bis zum Ende gehört hast`,
    yearAgo: (n: number) => `${common.tracks(n)} aus derselben Woche vor einem Jahr`,
    winterLater: (when: string) =>
      `Leer: kommt ${when} – nach deinem ersten Winter mit dem Tagebuch`,
    yearAgoLater: (when: string) => `Leer: kommt ${when}, wenn das Tagebuch ein Jahr alt wird`,
    winterEmpty: "Leer: Letzten Winter hast du hier nichts bis zum Ende gehört",
    yearAgoEmpty: "Leer: In dieser Woche vor einem Jahr hast du hier nichts bis zum Ende gehört",
  },
  desk: {
    empty: "Noch leer",
    title: "Mix abstimmen",
    closeHint: "Schließen (Esc)",
    balance: "Bekanntes und Neues",
    noNew:
      "Gerade nichts Neues: Die Sender haben noch nicht geantwortet oder nur gefunden, was du schon gehört hast – solange spielen bekannte Titel.",
    next: "Als Nächstes im Mix",
    isNew: "neu",
    isFamiliar: "bekannt",
    familiarKey: "bekannt: Likes, Verlauf, Tagebuch",
    newKey: "neu: Sender und Ähnliches",
    moreLike: (title: string) => `Mehr wie „${title}“`,
    lessLike: (title: string) => `Weniger wie „${title}“`,
    takeBackMore: (title: string) => `Entfernen: mehr wie „${title}“`,
    fromLike: (title: string) => `Mix aus „${title}“`,
    takeBackFrom: (title: string) => `Entfernen: Mix aus „${title}“`,
    takeBackLess: (title: string) => `Entfernen: weniger wie „${title}“`,
    sources: "Zusammengestellt aus",
    howOften: (source: string) => `Wie oft: ${source}`,
    weights: { 0.5: "seltener", 1: "wie üblich", 2: "häufiger" },
    known: "Was der Mix über dich weiß",
    unreadable:
      "Das Tagebuch lässt sich gerade nicht lesen, deshalb spielt der Mix nach den Regeln: ein Like, dann zwei Titel von Sendern.",
    rules: {
      before: "Noch nichts: Das Tagebuch ist leer. Der Mix spielt nach den Regeln – ",
      strong: "ein Like, dann zwei Titel von Sendern",
      after: ".",
    },
    rulesNext: (plays: number) =>
      `Jeder Titel, den du bis zum Ende hörst, überspringst oder „nicht den“ nennst, kommt ins Tagebuch – und der Mix beginnt zu lernen. Nach ${plays} Wiedergaben zählt das Gelernte mehr als die Regeln.`,
    learning: {
      before: "Ich lerne: ",
      strong: (plays: number, of: number) => `${plays} von ${of}`,
      after: " Wiedergaben – vorerst führen noch die Regeln.",
    },
    learned: {
      before: "Gelernt aus ",
      strong: (plays: number) => countIn("de", plays),
      after: (plays: number) => ` ${enPlural(plays, ["Wiedergabe", "Wiedergaben"])} im Tagebuch.`,
    },
    heardOut: "Du hörst bis zum Ende",
    left: "Du brichst in den ersten Sekunden ab",
    heardOutOf: (n: number, of: number) => `${n} von ${of} bis zum Ende`,
    leftOf: (n: number, of: number) => `${n} von ${of} abgebrochen`,
    rejected: (n: number) =>
      `„Nicht den“ – ${common.tracks(n)}: Der Mix schlägt sie nicht wieder vor.`,
    hearing: (n: number) => `Hören ist an: Der Mix hat ${common.tracks(n)} gehört`,
  },
  /** «Сбросить подборку» at the foot of «Настроить подборку». */
  startOver: {
    button: "Mix zurücksetzen",
    hint: "Vergessen, was er gelernt hat, und neu lernen",
    /** When it began to learn again. */
    since: (at: number) =>
      `Lernt neu seit ${new Date(at).toLocaleDateString("de-DE", { day: "numeric", month: "long" })}`,
    ask: "Der Mix vergisst alles, was er gelernt hat: was du bis jetzt zu Ende gehört und übersprungen hast, deine Klicks, die Regler und die Einstellungen dieses Bereichs. Das Tagebuch bleibt ganz – der Mix lernt nur ab jetzt neu daraus. Zum Bestätigen tippe cloudify.",
    typeLabel: (word: string) => `Tippe ${word}`,
    yes: "Zurücksetzen",
    no: "Abbrechen",
    done: "Mix zurückgesetzt: er lernt ab jetzt neu",
    undo: "Rückgängig",
    bringBack: "Gelerntes zurückholen",
    broughtBack: "Der Mix kennt wieder das ganze Tagebuch",
  },
  moment: {
    mood: "Stimmung gerade jetzt",
    hardName: "Ruhiger oder härter",
    darkName: "Heller oder dunkler",
    calmer: "Ruhiger",
    harder: "Härter",
    lighter: "Heller",
    darker: "Dunkler",
    shifts: { calmer: "ruhiger", harder: "härter", lighter: "heller", darker: "dunkler" },
    usual: "wie üblich",
    degree: (shift: string, degree: Degree) =>
      degree === "slight" ? `etwas ${shift}` : degree === "much" ? `viel ${shift}` : shift,
    moodHint:
      "Verschiebe sie, und der Mix folgt dem Klang selbst: Energie und Helligkeit. Die Regler gleiten innerhalb etwa einer Stunde zurück auf „wie üblich“.",
    moodNow: (hard: string, dark: string, back: number | null) =>
      `Gerade jetzt: ${hard}, ${dark}${back === null ? "" : ` · in etwa ${back} Min. wieder wie üblich`}`,
    doing: "Was du gerade tust",
    activities: {
      work: "Arbeiten",
      reading: "Lesen",
      running: "Laufen",
      road: "Unterwegs",
      sleep: "Einschlafen",
    },
    activityNote: (activity: Activity, strict: boolean) =>
      `${DE_ACTIVITY[activity]}${
        strict ? ". Streng: nur Titel, deren Tempo und Lautstärke die App schon gemessen hat" : ""
      }. Die App rät nie von selbst – drücke noch einmal, um es aufzuheben.`,
    noActivity:
      "Sag, was du gerade tust – der Mix passt sich an und merkt sich, was du dabei bis zum Ende hörst.",
    partNow: (part: Part, plays: number) =>
      `Es ist jetzt ${DE_PARTS[part].name}: Der Mix neigt zu dem, was du ${DE_PARTS[part].when} bis zum Ende hörst${
        plays > 0
          ? ` (${countIn("de", plays)} solche ${enPlural(plays, ["Wiedergabe", "Wiedergaben"])} im Tagebuch)`
          : " – sobald solche Wiedergaben im Tagebuch auftauchen"
      }.`,
    weatherAndCheck: "Wetter und Prüfung",
    weather: "Wetter",
    weatherOff: "Aus: Die App fragt nicht nach dem Wetter.",
    weatherNoCity:
      "Lege deine Stadt unter „Tagebuch“ fest – das Wetter wird nur für sie abgefragt, nie für deinen genauen Standort.",
    weatherNow: (city: string, sky: Weather["kind"], temp: number) =>
      `${city}: ${DE_SKY[sky] ?? sky}, ${Math.round(temp)} °C – von Open-Meteo, alle halbe Stunde.`,
    weatherAsking: "Das Wetter wird abgefragt … Offline kommt der Mix einfach ohne aus.",
    checkTitle: "Prüfen, ob es hilft",
    checkName: "Prüfen, ob der Kontext hilft",
    checkOff:
      "Eine Woche mit Kontext, eine Woche ohne – und ein ehrlicher Vergleich, wie viel du bis zum Ende hörst.",
    checking: (result: string | null) =>
      `Eine Woche nutzt der Mix den Kontext, die nächste nicht. ${result ?? ""}`,
  },
  check: {
    few: (on: number, off: number, need: number) =>
      `Noch nicht genug Wiedergaben: ${countIn("de", on)} mit Kontext, ${countIn("de", off)} ohne; es braucht mindestens ${need} von jeder.`,
    same: (on: number, off: number) =>
      `Kein Unterschied: Mit Kontext hörst du ${on} % bis zum Ende, ohne ${off} %. Der Kontext hilft nicht – so ist es eben.`,
    better: (on: number, off: number) =>
      `Mit Kontext hörst du mehr bis zum Ende: ${on} % gegenüber ${off} %.`,
    worse: (on: number, off: number) =>
      `Ohne Kontext hörst du mehr bis zum Ende: ${off} % gegenüber ${on} %. Du kannst ihn ausschalten.`,
  },
  badge: {
    learning: (plays: number, of: number) => `Ich lerne: ${plays} von ${of}`,
    unreadable: "Tagebuch nicht lesbar – nach Regeln",
    rules: "Standardregeln",
    learningHint: (of: number) =>
      `Der Mix lernt aus deinem Tagebuch: Nach ${of} Wiedergaben zählt das Gelernte mehr als die Regeln`,
    rulesHint:
      "Der Mix hat noch nichts über dich gelernt und spielt nach den Regeln: ein Like, dann zwei Titel von Sendern",
  },
  slider: { familiar: "Bekannt", new: "Neu", name: "Bekannt oder neu" },
  said: {
    notThis: (title: string) => `„${title}“ – wird nicht mehr vorgeschlagen, und weniger davon`,
    notThisShort: "Nicht den – entfernt",
    undo: "Rückgängig",
    anew: "Die Welle beginnt neu – mit den neuen Einstellungen",
    anewShort: "Welle neu gestartet",
    alreadyMore: (title: string) => `Ich suche schon mehr wie „${title}“`,
    more: (title: string) => `Als Nächstes: mehr wie „${title}“`,
    moreShort: "Mehr davon",
  },
};
