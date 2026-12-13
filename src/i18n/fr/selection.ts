import type { Weather } from "@/api/weather";
import type { Activity, Part } from "@/features/selection/context";
import type { Seed } from "@/features/selection/engine";
import type { MoodId } from "@/features/selection/moods";
import type { Words } from "@/i18n";
import { common } from "@/i18n/fr/common";
import { countIn } from "@/i18n/numbers";
import { frPlural } from "@/i18n/plural";

/** A no-break space: «7 sur 11» is never split across lines or cut in the middle. */
const NB = " ";

const FR_MONTHS = [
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
];

const frTimes = (n: number) => `${n}${NB}fois`;

const frOf = (n: number, of: number) => `${n}${NB}sur${NB}${of}`;

const frTitles = (titles: readonly string[]) => titles.map((title) => `« ${title} »`).join(", ");

const frDay = (day: number) => (day === 1 ? "1er" : String(day));

const FR_ACTIVITY: Readonly<Record<Activity, string>> = {
  work: "régulier et facile pour se concentrer",
  reading: "plus calme et plus doux",
  running: "seulement 150–190 battements par minute, entraînant",
  road: "un peu plus vif que d’habitude",
  sleep: "seulement du calme et du lent",
};

const FR_PARTS: Readonly<Record<Part, string>> = {
  0: "la nuit",
  1: "le matin",
  2: "l’après-midi",
  3: "le soir",
};

const FR_SKY: Readonly<Record<string, string>> = {
  clear: "dégagé",
  clouds: "nuageux",
  rain: "pluie",
  snow: "neige",
  fog: "brouillard",
  storm: "orage",
};

/** How strongly a mood slider leans: a bit, plain, much. */
type Degree = "slight" | "plain" | "much";

export const selection: Words["selection"] = {
  moods: {
    usual: "Comme d’habitude",
    fav: "Favoris",
    new: "À découvrir",
    up: "Plus vif",
    calm: "Plus calme",
  },
  moodLine: (mood: MoodId, likes: number | null) =>
    ({
      usual: `Sans fin, à partir de tes ${likes ? `${countIn("fr", likes)} ` : ""}J’aime et de ce que tu écoutes. Les titres passés ne reviendront pas.`,
      fav: "Uniquement tes J’aime, mélangés.",
      new: "Dans le style de ce que tu écoutes — par des artistes absents de tes J’aime.",
      up: "Plus rapide et plus fort : pour la route, la salle de sport ou le ménage.",
      calm: "Plus doux et plus lent : pour la nuit ou pour se concentrer.",
    })[mood],
  when: {
    today: {
      0: "tôt ce matin",
      1: "ce matin",
      2: "cet après-midi",
      3: "ce soir",
    },
    yesterday: {
      0: "tôt hier matin",
      1: "hier matin",
      2: "hier après-midi",
      3: "hier soir",
    },
    twoDaysAgo: "avant-hier",
    onWeekday: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
    onDate: (day: number, month: number, year: number | null) =>
      `le ${frDay(day)} ${FR_MONTHS[month]}${year === null ? "" : ` ${year}`}`,
    inMonth: (month: number, year: number | null) =>
      `en ${FR_MONTHS[month]}${year === null ? "" : ` ${year}`}`,
  },
  why: {
    grownFrom: (title: string, reason: Seed["reason"], related: boolean, when: string | null) => {
      switch (reason) {
        case "finished":
          return when === null
            ? `Similaire à « ${title} » — tu l’as écouté jusqu’au bout`
            : `Similaire à « ${title} » — tu l’as écouté jusqu’au bout ${when}`;
        case "more":
          return `Similaire à « ${title} » — tu as demandé plus de titres comme lui`;
        case "from":
          return `Proche de « ${title} » — ton mix est parti de ce titre`;
        case "played":
          return related
            ? `Similaire à « ${title} » — le dernier que tu as écouté`
            : `De la radio « ${title} » — le dernier que tu as écouté`;
        case "liked":
          return related
            ? `Similaire à « ${title} » — ton dernier J’aime`
            : `De la radio « ${title} » — ton dernier J’aime`;
      }
    },
    more: (title: string) => `Tu as demandé plus de titres comme « ${title} »`,
    from: (title: string) => `Proche de « ${title} », le titre d’où part ton mix`,
    likedNow: (title: string) => `Tu viens d’aimer « ${title} » — même artiste`,
    winter: (times: number) =>
      times > 1
        ? `L’hiver dernier, tu l’as écouté ${frTimes(times)}`
        : "Tu l’as écouté l’hiver dernier",
    yearAgo: (times: number) =>
      times > 1
        ? `Cette semaine il y a un an, tu l’as écouté ${frTimes(times)}`
        : "Tu l’as écouté cette semaine il y a un an",
    history: (when: string | null) =>
      when === null ? "Depuis ton historique" : `Depuis ton historique : écouté ${when}`,
    liked: "Depuis tes J’aime",
    finished: (times: number, of: number) =>
      times === of
        ? of === 1
          ? "tu l’as écouté jusqu’au bout"
          : `écouté jusqu’au bout les${NB}${of}${NB}fois`
        : `écouté jusqu’au bout ${times}${NB}fois${NB}sur${NB}${of}`,
    again: (times: number) => `mis en boucle ${frTimes(times)}`,
    missed: (when: string) => `tu ne l’as pas écouté depuis un moment — la dernière fois ${when}`,
    artist: (name: string, finished: number, plays: number) =>
      `${name} : tu en écoutes ${frOf(finished, plays)} jusqu’au bout`,
    stranger: "un artiste nouveau pour toi",
    soundsLike: (title: string) => `ressemble à « ${title} », que tu écoutes jusqu’au bout`,
    sound: (bpm: number | null) =>
      bpm
        ? `ressemble à ce que tu écoutes jusqu’au bout (${Math.round(bpm)}${NB}BPM)`
        : "ressemble à ce que tu écoutes jusqu’au bout",
    rules: "selon les règles pour l’instant — je ne connais pas encore tes goûts",
  },
  mix: {
    familiarOnly: "Uniquement du connu : J’aime, historique et journal",
    newOnly: "Uniquement du nouveau : radios et titres similaires",
    even: "Moitié connu, moitié nouveau",
    everyNew: (n: number) => `Un titre sur ${n} est nouveau`,
    everyFamiliar: (n: number) => `Un titre sur ${n} est connu, les autres sont nouveaux`,
  },
  sourceNames: {
    likes: "J’aime",
    history: "Historique",
    winter: "L’hiver dernier",
    yearAgo: "Cette semaine il y a un an",
    stations: "Radios",
    related: "Titres similaires",
  },
  source: {
    likes: (n: number) => `${common.tracks(n)} · les titres écoutés récemment passent en dernier`,
    likesEmpty: "Vide : aime quelques titres sur SoundCloud",
    history: (n: number) =>
      `${common.tracks(n)} de ton historique SoundCloud et de ton journal que tu écoutes jusqu’au bout`,
    historyLater:
      "Vide : l’historique SoundCloud arrive dès que le journal apprend lesquels de ses titres tu écoutes jusqu’au bout",
    historyEmpty:
      "Vide : l’historique SoundCloud n’a rien à ajouter pour l’instant en plus des J’aime et des écoutes récentes",
    stations: (titles: readonly string[], reason: "finished" | "played" | "liked") =>
      reason === "finished"
        ? `D’après ${frTitles(titles)} — ${titles.length > 1 ? "tu les as écoutés" : "tu l’as écouté"} jusqu’au bout récemment`
        : reason === "played"
          ? `D’après ${frTitles(titles)} — le dernier que tu as écouté`
          : `D’après ${frTitles(titles)} — ton dernier J’aime`,
    stationsEmpty: "Vide : rien pour démarrer — ni historique ni J’aime",
    related: (titles: readonly string[]) => `Proche de ${frTitles(titles)}`,
    relatedEmpty: "Vide : ils apparaîtront dès que tu auras écouté un premier titre jusqu’au bout",
    winter: (n: number) => `${common.tracks(n)} que tu as écoutés jusqu’au bout l’hiver dernier`,
    yearAgo: (n: number) => `${common.tracks(n)} de la même semaine il y a un an`,
    winterLater: (when: string) =>
      `Vide : arrive ${when} — après ton premier hiver avec le journal`,
    yearAgoLater: (when: string) => `Vide : arrive ${when}, quand le journal aura un an`,
    winterEmpty: "Vide : tu n’as rien écouté jusqu’au bout ici l’hiver dernier",
    yearAgoEmpty: "Vide : tu n’as rien écouté jusqu’au bout ici cette semaine il y a un an",
  },
  desk: {
    empty: "Vide pour l’instant",
    title: "Régler le mix",
    closeHint: "Fermer (Esc)",
    balance: "Connu et nouveau",
    noNew:
      "Rien de nouveau pour l’instant : les radios n’ont pas encore répondu ou n’ont trouvé que ce que tu as déjà entendu — des titres connus sont joués en attendant.",
    next: "À suivre dans le mix",
    isNew: "nouveau",
    isFamiliar: "connu",
    familiarKey: "connu : J’aime, historique, journal",
    newKey: "nouveau : radios et similaires",
    moreLike: (title: string) => `Plus comme « ${title} »`,
    lessLike: (title: string) => `Moins comme « ${title} »`,
    takeBackMore: (title: string) => `Retirer : plus comme « ${title} »`,
    fromLike: (title: string) => `Mix à partir de « ${title} »`,
    takeBackFrom: (title: string) => `Retirer : mix à partir de « ${title} »`,
    takeBackLess: (title: string) => `Retirer : moins comme « ${title} »`,
    sources: "Composé à partir de",
    howOften: (source: string) => `Fréquence : ${source}`,
    weights: { 0.5: "moins", 1: "comme d’habitude", 2: "plus" },
    known: "Ce que le mix sait de toi",
    unreadable:
      "Le journal est illisible pour l’instant, donc le mix suit les règles : un J’aime, puis deux titres de radios.",
    rules: {
      before: "Rien pour l’instant : le journal est vide. Le mix suit les règles — ",
      strong: "un J’aime, puis deux titres de radios",
      after: ".",
    },
    rulesNext: (plays: number) =>
      `Chaque titre que tu écoutes jusqu’au bout, passes ou signales par « pas celui-ci » va dans le journal — et le mix commence à apprendre. Après ${plays} écoutes, ce qu’il a appris pèse plus que les règles.`,
    learning: {
      before: "Apprentissage : ",
      strong: (plays: number, of: number) => `${plays} sur ${of}`,
      after: " écoutes — les règles gardent encore la main pour l’instant.",
    },
    learned: {
      before: "Appris à partir de ",
      strong: (plays: number) => countIn("fr", plays),
      after: (plays: number) => ` ${frPlural(plays, ["écoute", "écoutes"])} du journal.`,
    },
    heardOut: "Tu écoutes jusqu’au bout",
    left: "Tu abandonnes dans les premières secondes",
    heardOutOf: (n: number, of: number) => `${n} sur ${of} jusqu’au bout`,
    leftOf: (n: number, of: number) => `${n} sur ${of} abandonnés`,
    rejected: (n: number) =>
      `« Pas celui-ci » — ${common.tracks(n)} : le mix ne ${frPlural(n, ["le proposera", "les proposera"])} plus.`,
    hearing: (n: number) => `Écoute activée : le mix a déjà entendu ${common.tracks(n)}`,
  },
  /** «Сбросить подборку» at the foot of «Настроить подборку». */
  startOver: {
    button: "Réinitialiser le mix",
    hint: "Oublier ce qu’il a appris et réapprendre",
    /** When it began to learn again. */
    since: (at: number) =>
      `Réapprend depuis le ${new Date(at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`,
    ask: "Le mix oubliera tout ce qu’il a appris : ce que tu as écouté jusqu’au bout et passé jusqu’ici, tes clics, les curseurs et les réglages de ce panneau. Le journal reste entier — le mix recommence simplement à apprendre de lui, à partir de maintenant. Pour confirmer, tape cloudify.",
    typeLabel: (word: string) => `Tape ${word}`,
    yes: "Réinitialiser",
    no: "Annuler",
    done: "Mix réinitialisé : il réapprend à partir de maintenant",
    undo: "Annuler",
    bringBack: "Récupérer ce qu’il a appris",
    broughtBack: "Le mix se souvient de nouveau de tout le journal",
  },
  moment: {
    mood: "Ambiance du moment",
    hardName: "Plus calme ou plus intense",
    darkName: "Plus clair ou plus sombre",
    calmer: "Plus calme",
    harder: "Plus intense",
    lighter: "Plus clair",
    darker: "Plus sombre",
    shifts: {
      calmer: "plus calme",
      harder: "plus intense",
      lighter: "plus clair",
      darker: "plus sombre",
    },
    usual: "comme d’habitude",
    degree: (shift: string, degree: Degree) =>
      degree === "slight" ? `un peu ${shift}` : degree === "much" ? `beaucoup ${shift}` : shift,
    moodHint:
      "Bouge-les et le mix suit le son lui-même : l’énergie et la luminosité. Les curseurs reviennent d’eux-mêmes à la normale en une heure environ.",
    moodNow: (hard: string, dark: string, back: number | null) =>
      `En ce moment : ${hard}, ${dark}${back === null ? "" : ` · retour à la normale dans environ ${back} min`}`,
    doing: "Ce que tu fais",
    activities: {
      work: "Travail",
      reading: "Lecture",
      running: "Course",
      road: "En route",
      sleep: "Endormissement",
    },
    activityNote: (activity: Activity, strict: boolean) =>
      `${FR_ACTIVITY[activity]}${
        strict
          ? ". Strict : seulement les titres dont l’app a déjà mesuré le tempo et le volume"
          : ""
      }. L’app ne devine jamais — appuie de nouveau pour retirer.`,
    noActivity:
      "Dis ce que tu fais — le mix s’adapte et retient ce que tu écoutes jusqu’au bout pendant ce temps.",
    partNow: (part: Part, plays: number) =>
      `C’est ${FR_PARTS[part]} : le mix penche vers ce que tu écoutes jusqu’au bout ${FR_PARTS[part]}${
        plays > 0
          ? ` (${countIn("fr", plays)} ${frPlural(plays, ["écoute", "écoutes"])} de ce genre dans le journal)`
          : " — dès que de telles écoutes apparaîtront dans le journal"
      }.`,
    weatherAndCheck: "Météo et vérification",
    weather: "Météo",
    weatherOff: "Désactivée : l’app ne demande pas la météo.",
    weatherNoCity:
      "Indique ta ville dans « Journal » — la météo est demandée pour elle seule, jamais pour ta position exacte.",
    weatherNow: (city: string, sky: Weather["kind"], temp: number) =>
      `${city} : ${FR_SKY[sky] ?? sky}, ${Math.round(temp)} °C — d’Open-Meteo, toutes les demi-heures.`,
    weatherAsking: "Vérification de la météo… Hors ligne, le mix s’en passe simplement.",
    checkTitle: "Vérifier si ça aide",
    checkName: "Vérifier si le contexte aide",
    checkOff:
      "Une semaine avec le contexte, une semaine sans — et une comparaison honnête de ce que tu écoutes jusqu’au bout.",
    checking: (result: string | null) =>
      `Une semaine le mix utilise le contexte, la suivante non. ${result ?? ""}`,
  },
  check: {
    few: (on: number, off: number, need: number) =>
      `Pas encore assez d’écoutes : ${countIn("fr", on)} avec le contexte, ${countIn("fr", off)} sans ; il en faut au moins ${need} de chaque.`,
    same: (on: number, off: number) =>
      `Aucune différence : tu écoutes ${on} % jusqu’au bout avec le contexte et ${off} % sans. Le contexte n’aide pas — c’est comme ça.`,
    better: (on: number, off: number) =>
      `Avec le contexte, tu écoutes plus jusqu’au bout : ${on} % contre ${off} %.`,
    worse: (on: number, off: number) =>
      `Sans le contexte, tu écoutes plus jusqu’au bout : ${off} % contre ${on} %. Tu peux le désactiver.`,
  },
  badge: {
    learning: (plays: number, of: number) => `Apprentissage : ${plays} sur ${of}`,
    unreadable: "Journal illisible — selon les règles",
    rules: "Règles par défaut",
    learningHint: (of: number) =>
      `Le mix apprend de ton journal : après ${of} écoutes, ce qu’il a appris pèse plus que les règles`,
    rulesHint:
      "Le mix n’a encore rien appris sur toi et suit les règles : un J’aime, puis deux titres de radios",
  },
  slider: { familiar: "Connu", new: "Nouveau", name: "Connu ou nouveau" },
  said: {
    notThis: (title: string) =>
      `« ${title} » — je ne le proposerai plus, et moins de titres comme lui`,
    notThisShort: "Pas celui-ci — retiré",
    undo: "Annuler",
    anew: "La vague repart avec les nouveaux réglages",
    anewShort: "Vague relancée",
    alreadyMore: (title: string) => `Je cherche déjà plus de titres comme « ${title} »`,
    more: (title: string) => `Ensuite : plus comme « ${title} »`,
    moreShort: "Plus comme ça",
  },
};
