import type { PartOfDay, PlaySource, StatsPeriod } from "@/api/types";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const de = (n: number) => countIn("de", n);

const deDays = (n: number) => `${de(n)} ${enPlural(n, ["Tag", "Tage"])}`;

const deEntries = (n: number) => `${de(n)} ${enPlural(n, ["Eintrag", "Einträge"])}`;

/** «in the last week»: a period and the one before it. */
const deBefore = {
  week: "in der letzten Woche",
  month: "im letzten Monat",
  year: "im letzten Jahr",
};

/** «all of the last week», for a sentence where it is the object. */
const deWholeBefore = {
  week: "die ganze letzte Woche",
  month: "den ganzen letzten Monat",
  year: "das ganze letzte Jahr",
};

/** Where a play came from, by the kind of source; `title` is the playlist, query, artist… */
const sources = (words: Record<PlaySource["kind"], (title: string | null) => string>) => words;

/** A period with one before it to compare against. */
type Compared = Exclude<StatsPeriod, "all">;

/** Where the music came from, by the kind of source, as a short name. */
const kinds = (words: Record<PlaySource["kind"], string>) => words;

export const diary: Words["diary"] = {
  title: "Tagebuch",
  lead: "Was in Cloudify gespielt wurde, nach Tag und Tageszeit, und wie jeder Titel endete. Klicke auf eine Zeile, um von dort abzuspielen.",
  onlyHere: "Nur auf diesem Computer",
  find: "Im Tagebuch suchen",
  notFound: (find: string) =>
    `Nichts im Tagebuch passt zu „${find}“. Die Suche schaut auf Titelnamen und Künstler.`,
  empty: {
    title: "Hier ist noch nichts",
    text: "Das Tagebuch schreibt sich ab dem ersten Ton von selbst: Jede Zeile ist die Uhrzeit, der Titel, woher er kam und wie er endete. Nacht, Morgen, Nachmittag und Abend sortieren sich von allein. Alles bleibt auf diesem Computer.",
    start: "Den Mix abspielen",
  },

  today: "Heute",
  yesterday: "Gestern",
  weekdays: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"],
  date: (day: number, month: number, year: number | null) =>
    `${day}. ${
      [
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
      ][month]
    }${year === null ? "" : ` ${year}`}`,
  partName: (part: PartOfDay, day: number): string =>
    part === "night"
      ? `Nacht zum ${day}.`
      : { morning: "Morgen", day: "Nachmittag", evening: "Abend" }[part],
  partTitle: (part: PartOfDay, day: number, date: string): string =>
    part === "night"
      ? `Nacht zum ${day}.`
      : `${{ morning: "Morgen", day: "Nachmittag", evening: "Abend" }[part]} am ${date}`,
  ofMusic: (heard: string) => `${heard} Musik`,
  underMinute: "unter einer Minute",
  lightLength: (hours: number, minutes: number) => `${hours} Std. ${minutes} Min.`,
  daylight: (length: string) => `${length} Tageslicht`,
  sky: { light: "Tageslicht", dusk: "Dämmerung", dark: "dunkel" },
  playAgain: (part: string) => `Nochmal abspielen: ${part}`,
  playAgainHint: "Nochmal abspielen, der Reihe nach",
  moreTracks: (n: number) => `${de(n)} ${enPlural(n, ["weiterer Titel", "weitere Titel"])}`,

  ending: {
    playing: (at: string) => `läuft · ${at}`,
    paused: (at: string) => `pausiert · ${at}`,
    finished: "bis zum Ende gehört",
    skipped: (at: string) => `übersprungen bei ${at}`,
    rejected: (at: string) => `„nicht den“ bei ${at}`,
    stopped: (at: string) => `gestoppt bei ${at}`,
  },
  again: "und noch einmal gespielt",
  liked: "geliked",
  more: "mehr davon verlangt",
  added: "von dir hinzugefügt",
  source: sources({
    selection: () => "aus dem Mix",
    likes: () => "aus Likes",
    playlist: (title) => (title ? `„${title}“` : "aus einer Playlist"),
    history: () => "aus dem Verlauf",
    reposts: () => "aus Reposts",
    artist: (title) => (title ? `beliebt · ${title}` : "beliebte Titel des Künstlers"),
    station: (title) => (title ? `Radio · ${title}` : "Radio"),
    search: (title) => (title ? `Suche „${title}“` : "aus der Suche"),
    resume: () => "von letztem Mal",
    diary: (title) => (title ? `aus dem Tagebuch · ${title}` : "aus dem Tagebuch"),
    feed: () => "aus dem Feed",
    notifications: () => "aus den Benachrichtigungen",
    messages: (title) => (title ? `aus einem Chat mit ${title}` : "aus Nachrichten"),
    downloads: () => "aus Downloads",
    files: () => "aus deinen Dateien",
    other: () => "",
  }),
  row: {
    pause: (title: string) => `Pause: ${title}`,
    resume: (title: string) => `Abspielen: ${title}`,
    playFrom: (title: string) => `Ab hier abspielen: ${title}`,
    forget: (title: string) => `Aus dem Tagebuch entfernen: ${title}`,
    forgetHint: "Aus dem Tagebuch entfernen",
  },

  stats: {
    views: "Was das Tagebuch zeigt",
    days: "Tage",
    stats: "Statistik",
    periodsLabel: "Zeitraum",
    periods: { week: "Woche", month: "Monat", year: "Jahr", all: "Gesamt" },
    heardIn: {
      week: "Musik diese Woche",
      month: "Musik diesen Monat",
      year: "Musik dieses Jahr",
      all: "Musik im Tagebuch, insgesamt",
    },
    more: (diff: string, period: Compared) =>
      `${diff} mehr als ${deBefore[period]} zur selben Zeit`,
    less: (diff: string, period: Compared) =>
      `${diff} weniger als ${deBefore[period]} zur selben Zeit`,
    same: (period: Compared) => `Etwa so viel wie ${deBefore[period]} zur selben Zeit`,
    noneBefore: (period: Compared) => `Keine Musik ${deBefore[period]} zur selben Zeit`,
    noCompare: (period: Compared) =>
      `Noch nichts zum Vergleichen: Das Tagebuch deckt nicht ${deWholeBefore[period]} ab`,
    kept: (days: number) => `${deDays(days)} im Tagebuch`,
    plays: (n: number) => enPlural(n, ["Wiedergabe", "Wiedergaben"]),
    different: (n: number) =>
      `${de(n)} ${enPlural(n, ["verschiedener Titel", "verschiedene Titel"])}`,
    daysOf: (days: number, span: number) => `${de(days)} von ${de(span)}`,
    daysWord: (span: number) => `${enPlural(span, ["Tag", "Tage"])} mit Musik`,
    inRow: (n: number) => `${enPlural(n, ["Tag", "Tage"])} in Folge mit Musik`,
    record: (n: number) => `Rekord: ${deDays(n)}`,
    isRecord: "der Rekord des Tagebuchs",

    endings: "Wie die Titel endeten",
    finishedShare: (percent: number) => `Bis zum Ende gehört: ${percent} %`,
    ending: {
      finished: "bis zum Ende",
      skipped: "übersprungen",
      other: "gestoppt oder läuft noch",
    },
    percent: (n: number) => `${n} %`,

    artists: "Künstler",
    artistFacts: (plays: string, heard: string) => `${plays} · ${heard}`,
    tracks: "Titel",
    trackFacts: (times: string, heard: string) => `${times} · ${heard}`,
    topQueue: (period: StatsPeriod) =>
      `am häufigsten gespielt ${{ week: "in dieser Woche", month: "in diesem Monat", year: "in diesem Jahr", all: "aller Zeiten" }[period]}`,

    when: "Wann du hörst",
    mostWhen: (part: PartOfDay, weekday: number, period: StatsPeriod) =>
      `Am meisten ${{ night: "nachts", morning: "morgens", day: "nachmittags", evening: "abends" }[part]}, ${
        period === "week"
          ? `am ${["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"][weekday]}`
          : `${["montags", "dienstags", "mittwochs", "donnerstags", "freitags", "samstags", "sonntags"][weekday]}`
      }`,
    byHour: "Nach Stunde",
    byWeekday: "Nach Wochentag",
    parts: { night: "Nacht", morning: "Morgen", day: "Nachmittag", evening: "Abend" },
    weekdaysShort: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
    hourBar: (hour: number, heard: string) =>
      `${String(hour).padStart(2, "0")}:00–${String((hour + 1) % 24).padStart(2, "0")}:00 – ${heard}`,
    dayBar: (day: string, heard: string) => `${day} – ${heard}`,
    nothing: "nichts",
    byStart: "Ein Titel zählt in der Stunde, in der er begonnen hat.",

    sources: "Woher die Musik kam",
    kind: kinds({
      selection: "Der Mix",
      likes: "Likes",
      playlist: "Playlists",
      history: "Verlauf",
      reposts: "Reposts",
      artist: "Beliebte Titel der Künstler",
      station: "Radio",
      search: "Suche",
      resume: "Von letztem Mal",
      diary: "Das Tagebuch",
      feed: "Feed",
      notifications: "Benachrichtigungen",
      messages: "Nachrichten",
      downloads: "Downloads",
      files: "Deine Dateien",
      other: "Anderes",
    }),

    empty: {
      title: "Noch nicht viel gehört",
      text: (period: StatsPeriod) =>
        `${
          {
            week: "Diese Woche steht noch nichts im Tagebuch.",
            month: "Diesen Monat steht noch nichts im Tagebuch.",
            year: "Dieses Jahr steht noch nichts im Tagebuch.",
            all: "Das Tagebuch ist bisher leer.",
          }[period]
        } Die Statistik zählt nur das, was hier geschrieben steht – spiel etwas Musik, dann erscheinen die Stunden, Künstler und Titel.`,
      all: "Gesamt anzeigen",
    },
  },

  keepFor: (days: number | null) =>
    days === null ? "für immer" : days === 365 ? "ein Jahr" : deDays(days),
  keepOption: (days: number | null) =>
    days === null ? "Für immer" : days === 365 ? "Ein Jahr" : deDays(days),
  keepChip: (how: string) => `Aufbewahren: ${how}`,
  keepLabel: (how: string | null) =>
    how === null
      ? "Wie lange das Tagebuch aufbewahrt wird"
      : `Aufbewahren: ${how} – wie lange das Tagebuch aufbewahrt wird`,
  keepPanel: "Wie lange das Tagebuch aufbewahrt wird",
  keepTitle: "Wie lange aufbewahren",
  keepText:
    "Das Tagebuch bleibt auf diesem Computer und wird nirgends hingeschickt. Alles, was älter ist als die gewählte Zeit, wird von selbst gelöscht.",
  keepList: "Aufbewahren für",
  records: deEntries,
  eraseAll: "Das Tagebuch löschen",
  eraseAsk: (n: number) =>
    `Damit werden ${deEntries(n)} gelöscht. Das lässt sich nicht rückgängig machen.`,
  erase: "Löschen",
  dontErase: "Lieber nicht",

  light: (place: string | null) => `Hell und dunkel: ${place ?? "keine Stadt gewählt"}`,
  lightLabel: (place: string | null) =>
    `Hell und dunkel: ${place ?? "keine Stadt gewählt"}. Wo du bist`,
  zoneNote: "nach Zeitzone",
  where: "Wo du bist",
  whereText:
    "Die Stadt dient dazu, offline auszurechnen, wann es hell und wann es dunkel ist. Eine Stadt reicht – eine genaue Adresse ist nicht nötig.",
  city: "Stadt",
  findCity: "Eine Stadt suchen",
  byZone: "Nach Zeitzone",
  noCity: "Diese Stadt steht nicht in der Liste – wähle die nächste größere.",
  cityNote:
    "Die Stadt wirkt sich auf neue Einträge aus; bereits geschriebene bleiben, wie sie waren.",

  erasedOld: (n: number) => `${de(n)} ${enPlural(n, ["alter Eintrag", "alte Einträge"])} gelöscht`,
  keptForever: "Das Tagebuch wird für immer aufbewahrt",
  nothingOld: "Nichts ist so alt: Alles bleibt",
  keepFailed: {
    title: "Die Aufbewahrungszeit hat sich nicht geändert",
    text: "Das Tagebuch behält Einträge wie bisher.",
  },
  cityChosen: (city: string) =>
    `Hell und dunkel richten sich jetzt nach ${city}. Was schon geschrieben ist, bleibt, wie es war`,
  zoneAgain: "Hell und dunkel richten sich wieder nach der Zeitzone",
  cityFailed: {
    title: "Die Stadt hat sich nicht geändert",
    text: "Hell und dunkel werden wie bisher berechnet.",
  },
  erased: "Tagebuch gelöscht. Neue Wiedergaben werden trotzdem aufgeschrieben",
  eraseFailed: { title: "Das Tagebuch wurde nicht gelöscht", text: "Die Einträge sind noch da." },
  forgotten: (title: string) => `Aus dem Tagebuch entfernt: ${title}`,
  undo: "Rückgängig",
  forgetFailed: {
    title: "Der Eintrag wurde nicht entfernt",
    text: (title: string) => `„${title}“ ist noch im Tagebuch.`,
  },
  writeFailed: {
    title: "Das Tagebuch zeichnet nicht auf",
    text: "Wiedergaben werden gerade nicht gespeichert, aber die Musik spielt wie gewohnt.",
  },
  gone: "Dieser Titel lässt sich hier nicht mehr abspielen",
};
