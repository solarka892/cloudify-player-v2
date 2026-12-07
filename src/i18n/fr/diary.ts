import type { PartOfDay, PlaySource, StatsPeriod } from "@/api/types";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { frPlural } from "@/i18n/plural";

const fr = (n: number) => countIn("fr", n);

const frDays = (n: number) => `${fr(n)} ${frPlural(n, ["jour", "jours"])}`;

const frEntries = (n: number) => `${fr(n)} ${frPlural(n, ["entrée", "entrées"])}`;

const frBefore = {
  week: "la semaine dernière",
  month: "le mois dernier",
  year: "l’année dernière",
};

/** Where a play came from, by the kind of source; `title` is the playlist, query, artist… */
const sources = (words: Record<PlaySource["kind"], (title: string | null) => string>) => words;

/** A period with one before it to compare against. */
type Compared = Exclude<StatsPeriod, "all">;

/** Where the music came from, by the kind of source, as a short name. */
const kinds = (words: Record<PlaySource["kind"], string>) => words;

/** 1 → "1er", 2 → "2", 23 → "23". */
const ordinal = (n: number) => (n === 1 ? "1er" : String(n));

export const diary: Words["diary"] = {
  title: "Journal",
  lead: "Ce qui a été joué dans Cloudify, par jour et par moment de la journée, et comment chaque titre s’est terminé. Clique sur une ligne pour écouter à partir de là.",
  onlyHere: "Uniquement sur cet ordinateur",
  find: "Chercher dans le journal",
  notFound: (find: string) =>
    `Rien dans le journal ne correspond à « ${find} ». La recherche porte sur les titres et les artistes.`,
  empty: {
    title: "Rien ici pour l’instant",
    text: "Le journal s’écrit tout seul dès le premier son : chaque ligne indique l’heure, le titre, d’où il venait et comment il s’est terminé. La nuit, le matin, l’après-midi et le soir se rangent tout seuls. Tout reste sur cet ordinateur.",
    start: "Lancer le mix",
  },

  today: "Aujourd’hui",
  yesterday: "Hier",
  weekdays: ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"],
  date: (day: number, month: number, year: number | null) =>
    `${ordinal(day)} ${
      [
        "janvier",
        "février",
        "mars",
        "avril",
        "mai",
        "juin",
        "juillet",
        "août",
        "septembre",
        "octobre",
        "novembre",
        "décembre",
      ][month]
    }${year === null ? "" : ` ${year}`}`,
  partName: (part: PartOfDay, day: number): string =>
    part === "night"
      ? `Nuit vers le ${ordinal(day)}`
      : { morning: "Matin", day: "Après-midi", evening: "Soir" }[part],
  partTitle: (part: PartOfDay, day: number, date: string): string =>
    part === "night"
      ? `nuit vers le ${ordinal(day)}`
      : `${{ morning: "matin", day: "après-midi", evening: "soir" }[part]} du ${date}`,
  ofMusic: (heard: string) => `${heard} de musique`,
  underMinute: "moins d’une minute",
  lightLength: (hours: number, minutes: number) => `${hours} h ${minutes} min`,
  daylight: (length: string) => `${length} de jour`,
  sky: { light: "jour", dusk: "crépuscule", dark: "nuit" },
  playAgain: (part: string) => `Réécouter : ${part}`,
  playAgainHint: "Réécouter, dans l’ordre",
  moreTracks: (n: number) => `${fr(n)} ${frPlural(n, ["titre", "titres"])} de plus`,

  ending: {
    playing: (at: string) => `en lecture · ${at}`,
    paused: (at: string) => `en pause · ${at}`,
    finished: "écouté jusqu’au bout",
    skipped: (at: string) => `passé à ${at}`,
    rejected: (at: string) => `« pas celui-ci » à ${at}`,
    stopped: (at: string) => `arrêté à ${at}`,
  },
  again: "puis réécouté",
  liked: "aimé",
  more: "plus comme ça demandé",
  added: "ajouté par toi",
  source: sources({
    selection: () => "depuis le mix",
    likes: () => "depuis les J’aime",
    playlist: (title) => (title ? `« ${title} »` : "depuis une playlist"),
    history: () => "depuis l’historique",
    reposts: () => "depuis les reposts",
    artist: (title) => (title ? `populaires · ${title}` : "titres populaires de l’artiste"),
    station: (title) => (title ? `radio · ${title}` : "radio"),
    search: (title) => (title ? `recherche « ${title} »` : "depuis la recherche"),
    resume: () => "depuis la dernière fois",
    diary: (title) => (title ? `depuis le journal · ${title}` : "depuis le journal"),
    feed: () => "depuis le fil",
    notifications: () => "depuis les notifications",
    messages: (title) => (title ? `depuis une discussion avec ${title}` : "depuis les messages"),
    downloads: () => "depuis les téléchargements",
    files: () => "depuis tes fichiers",
    other: () => "",
  }),
  row: {
    pause: (title: string) => `Pause : ${title}`,
    resume: (title: string) => `Lecture : ${title}`,
    playFrom: (title: string) => `Écouter à partir d’ici : ${title}`,
    forget: (title: string) => `Retirer du journal : ${title}`,
    forgetHint: "Retirer du journal",
  },

  stats: {
    views: "Ce que montre le journal",
    days: "Jours",
    stats: "Statistiques",
    periodsLabel: "Période",
    periods: { week: "Semaine", month: "Mois", year: "Année", all: "Depuis toujours" },
    heardIn: {
      week: "de musique cette semaine",
      month: "de musique ce mois-ci",
      year: "de musique cette année",
      all: "de musique dans le journal, depuis toujours",
    },
    more: (diff: string, period: Compared) =>
      `${diff} de plus que ${frBefore[period]} à la même date`,
    less: (diff: string, period: Compared) =>
      `${diff} de moins que ${frBefore[period]} à la même date`,
    same: (period: Compared) => `À peu près autant que ${frBefore[period]} à la même date`,
    noneBefore: (period: Compared) => `Pas de musique ${frBefore[period]} à la même date`,
    noCompare: (period: Compared) =>
      `Rien à comparer pour l’instant : le journal ne remonte pas assez loin pour ${frBefore[period]}`,
    kept: (days: number) => `${frDays(days)} dans le journal`,
    plays: (n: number) => frPlural(n, ["écoute", "écoutes"]),
    different: (n: number) => `${fr(n)} ${frPlural(n, ["titre différent", "titres différents"])}`,
    daysOf: (days: number, span: number) => `${fr(days)} sur ${fr(span)}`,
    daysWord: (span: number) => `${frPlural(span, ["jour", "jours"])} avec de la musique`,
    inRow: (n: number) => `${frPlural(n, ["jour", "jours"])} d’affilée avec de la musique`,
    record: (n: number) => `record : ${frDays(n)}`,
    isRecord: "le record du journal",

    endings: "Comment les titres se sont terminés",
    finishedShare: (percent: number) => `Écoutés jusqu’au bout : ${percent} %`,
    ending: {
      finished: "jusqu’au bout",
      skipped: "passés",
      other: "arrêtés ou encore en lecture",
    },
    percent: (n: number) => `${n} %`,

    artists: "Artistes",
    artistFacts: (plays: string, heard: string) => `${plays} · ${heard}`,
    tracks: "Titres",
    trackFacts: (times: string, heard: string) => `${times} · ${heard}`,
    topQueue: (period: StatsPeriod) =>
      `les plus écoutés ${{ week: "cette semaine", month: "ce mois-ci", year: "cette année", all: "de tous les temps" }[period]}`,

    when: "Quand tu écoutes",
    mostWhen: (part: PartOfDay, weekday: number, period: StatsPeriod) =>
      `Surtout ${{ night: "la nuit", morning: "le matin", day: "l’après-midi", evening: "le soir" }[part]}, ${
        period === "week"
          ? ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"][weekday]
          : `le ${["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"][weekday]}`
      }`,
    byHour: "Par heure",
    byWeekday: "Par jour de la semaine",
    parts: { night: "nuit", morning: "matin", day: "après-midi", evening: "soir" },
    weekdaysShort: ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"],
    hourBar: (hour: number, heard: string) =>
      `${String(hour).padStart(2, "0")} h–${String((hour + 1) % 24).padStart(2, "0")} h — ${heard}`,
    dayBar: (day: string, heard: string) => `${day} — ${heard}`,
    nothing: "rien",
    byStart: "Un titre compte dans l’heure où il a démarré.",

    sources: "D’où venait la musique",
    kind: kinds({
      selection: "Le mix",
      likes: "J’aime",
      playlist: "Playlists",
      history: "Historique",
      reposts: "Reposts",
      artist: "Titres populaires des artistes",
      station: "Radio",
      search: "Recherche",
      resume: "De la dernière fois",
      diary: "Le journal",
      feed: "Fil",
      notifications: "Notifications",
      messages: "Messages",
      downloads: "Téléchargements",
      files: "Tes fichiers",
      other: "Autre",
    }),

    empty: {
      title: "Pas encore beaucoup d’écoute",
      text: (period: StatsPeriod) =>
        `${
          {
            week: "Rien dans le journal cette semaine pour l’instant.",
            month: "Rien dans le journal ce mois-ci pour l’instant.",
            year: "Rien dans le journal cette année pour l’instant.",
            all: "Le journal est vide pour l’instant.",
          }[period]
        } Les statistiques ne sont calculées que d’après ce qui est écrit ici — écoute de la musique et les heures, les artistes et les titres apparaîtront.`,
      all: "Afficher depuis toujours",
    },
  },

  keepFor: (days: number | null) =>
    days === null ? "pour toujours" : days === 365 ? "un an" : frDays(days),
  keepOption: (days: number | null) =>
    days === null ? "Pour toujours" : days === 365 ? "Un an" : frDays(days),
  keepChip: (how: string) => `Garder ${how}`,
  keepLabel: (how: string | null) =>
    how === null
      ? "Combien de temps garder le journal"
      : `Garder ${how} : combien de temps garder le journal`,
  keepPanel: "Combien de temps garder le journal",
  keepTitle: "Combien de temps garder",
  keepText:
    "Le journal reste sur cet ordinateur et n’est jamais envoyé nulle part. Tout ce qui est plus ancien que la durée choisie est effacé automatiquement.",
  keepList: "Garder pendant",
  records: frEntries,
  eraseAll: "Effacer le journal",
  eraseAsk: (n: number) => `Cela efface ${frEntries(n)}. Impossible d’annuler.`,
  erase: "Effacer",
  dontErase: "Laisser tomber",

  light: (place: string | null) => `Jour et nuit : ${place ?? "aucune ville choisie"}`,
  lightLabel: (place: string | null) =>
    `Jour et nuit : ${place ?? "aucune ville choisie"}. Où tu te trouves`,
  zoneNote: "d’après le fuseau horaire",
  where: "Où tu te trouves",
  whereText:
    "La ville sert à calculer quand il fait jour et quand il fait nuit, hors ligne. Une ville suffit — pas besoin d’adresse exacte.",
  city: "Ville",
  findCity: "Chercher une ville",
  byZone: "D’après le fuseau horaire",
  noCity: "Cette ville n’est pas dans la liste — choisis la grande ville la plus proche.",
  cityNote:
    "La ville joue sur les nouvelles entrées ; celles déjà écrites restent comme elles étaient.",

  erasedOld: (n: number) =>
    `${fr(n)} ${frPlural(n, ["ancienne entrée effacée", "anciennes entrées effacées"])}`,
  keptForever: "Le journal est gardé pour toujours",
  nothingOld: "Rien n’est aussi ancien : tout reste",
  keepFailed: {
    title: "La durée de conservation n’a pas changé",
    text: "Le journal garde les entrées comme avant.",
  },
  cityChosen: (city: string) =>
    `Le jour et la nuit suivent maintenant ${city}. Ce qui est déjà écrit reste comme avant`,
  zoneAgain: "Le jour et la nuit suivent de nouveau le fuseau horaire",
  cityFailed: {
    title: "La ville n’a pas changé",
    text: "Le jour et la nuit sont calculés comme avant.",
  },
  erased: "Journal effacé. Les nouvelles écoutes seront quand même enregistrées",
  eraseFailed: { title: "Le journal n’a pas été effacé", text: "Les entrées sont toujours là." },
  forgotten: (title: string) => `Retiré du journal : ${title}`,
  undo: "Annuler",
  forgetFailed: {
    title: "L’entrée n’a pas été retirée",
    text: (title: string) => `« ${title} » est toujours dans le journal.`,
  },
  writeFailed: {
    title: "Le journal n’enregistre pas",
    text: "Les écoutes ne sont pas enregistrées pour le moment, mais la musique se joue comme d’habitude.",
  },
  gone: "Ce titre ne se lit plus ici",
};
