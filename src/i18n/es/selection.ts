import type { Weather } from "@/api/weather";
import type { Activity, Part } from "@/features/selection/context";
import type { Seed } from "@/features/selection/engine";
import type { MoodId } from "@/features/selection/moods";
import type { Words } from "@/i18n";
import { common } from "@/i18n/es/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

/** A no-break space: «7 de 11» is never split across lines or cut in the middle. */
const NB = " ";

const ES_MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const esTimes = (n: number) => `${n}${NB}${enPlural(n, ["vez", "veces"])}`;

const esOf = (n: number, of: number) => `${n}${NB}de${NB}${of}`;

const esTitles = (titles: readonly string[]) => titles.map((title) => `«${title}»`).join(", ");

const ES_ACTIVITY: Readonly<Record<Activity, string>> = {
  work: "constante y fácil para pensar",
  reading: "más tranquila y suave",
  running: "solo de 150 a 190 pulsaciones por minuto, animada",
  road: "un poco más animada de lo habitual",
  sleep: "solo tranquila y lenta",
};

const ES_PARTS: Readonly<Record<Part, { name: string; when: string }>> = {
  0: { name: "de madrugada", when: "de madrugada" },
  1: { name: "de mañana", when: "por las mañanas" },
  2: { name: "de tarde", when: "por las tardes" },
  3: { name: "de noche", when: "por las noches" },
};

const ES_SKY: Readonly<Record<string, string>> = {
  clear: "despejado",
  clouds: "nublado",
  rain: "lluvia",
  snow: "nieve",
  fog: "niebla",
  storm: "tormenta",
};

/** How strongly a mood slider leans: a bit, plain, much. */
type Degree = "slight" | "plain" | "much";

export const selection: Words["selection"] = {
  moods: {
    usual: "Como siempre",
    fav: "Favoritas",
    new: "Nuevas para ti",
    up: "Más animada",
    calm: "Más tranquila",
  },
  moodLine: (mood: MoodId, likes: number | null) =>
    ({
      usual: `Sin fin, de tus ${likes ? `${countIn("es", likes)} ` : ""}me gusta y de lo que escuchas. Las pistas que saltas no vuelven.`,
      fav: "Solo tus me gusta, en aleatorio.",
      new: "Parecidas a lo que escuchas, pero de artistas que no están en tus me gusta.",
      up: "Más rápida y fuerte: para la carretera, el gimnasio o para limpiar.",
      calm: "Más tranquila y lenta: para la noche o para concentrarte.",
    })[mood],
  when: {
    today: {
      0: "esta madrugada",
      1: "esta mañana",
      2: "esta tarde",
      3: "esta noche",
    },
    yesterday: {
      0: "ayer de madrugada",
      1: "ayer por la mañana",
      2: "ayer por la tarde",
      3: "ayer por la noche",
    },
    twoDaysAgo: "anteayer",
    onWeekday: [
      "el domingo",
      "el lunes",
      "el martes",
      "el miércoles",
      "el jueves",
      "el viernes",
      "el sábado",
    ],
    onDate: (day: number, month: number, year: number | null) =>
      `el ${day} de ${ES_MONTHS[month]}${year === null ? "" : ` de ${year}`}`,
    inMonth: (month: number, year: number | null) =>
      `en ${ES_MONTHS[month]}${year === null ? "" : ` de ${year}`}`,
  },
  why: {
    grownFrom: (title: string, reason: Seed["reason"], related: boolean, when: string | null) => {
      switch (reason) {
        case "finished":
          return when === null
            ? `Parecida a «${title}»: la oíste hasta el final`
            : `Parecida a «${title}»: la oíste hasta el final ${when}`;
        case "more":
          return `Parecida a «${title}»: pediste más como ella`;
        case "from":
          return `Parecido a «${title}» — tu mezcla empezó con él`;
        case "played":
          return related
            ? `Parecida a «${title}»: la última que reproduciste`
            : `De la emisora de «${title}»: la última que reproduciste`;
        case "liked":
          return related
            ? `Parecida a «${title}»: tu último me gusta`
            : `De la emisora de «${title}»: tu último me gusta`;
      }
    },
    more: (title: string) => `Pediste más como «${title}»`,
    from: (title: string) => `Cerca de «${title}», con el que empezó la mezcla`,
    likedNow: (title: string) => `Acabas de dar me gusta a «${title}»: mismo artista`,
    winter: (times: number) =>
      times > 1
        ? `El invierno pasado la reprodujiste ${esTimes(times)}`
        : "La reprodujiste el invierno pasado",
    yearAgo: (times: number) =>
      times > 1
        ? `Esta semana, hace un año, la reprodujiste ${esTimes(times)}`
        : "La reprodujiste esta semana, hace un año",
    history: (when: string | null) =>
      when === null ? "De tu historial" : `De tu historial: reproducida ${when}`,
    liked: "De tus me gusta",
    finished: (times: number, of: number) =>
      times === of
        ? of === 1
          ? "la oíste hasta el final"
          : `oída hasta el final las ${of}${NB}veces`
        : `oída hasta el final ${esOf(times, of)} veces`,
    again: (times: number) => `la pusiste en repetición ${esTimes(times)}`,
    missed: (when: string) => `hace tiempo que no la oyes: la última vez ${when}`,
    artist: (name: string, finished: number, plays: number) =>
      `${name}: oyes hasta el final ${esOf(finished, plays)}`,
    stranger: "un artista nuevo para ti",
    soundsLike: (title: string) => `suena como «${title}», que oyes hasta el final`,
    sound: (bpm: number | null) =>
      bpm
        ? `suena como lo que oyes hasta el final (${Math.round(bpm)}${NB}BPM)`
        : "suena como lo que oyes hasta el final",
    rules: "por reglas, por ahora: aún no conozco tus gustos",
  },
  mix: {
    familiarOnly: "Solo conocidas: me gusta, historial y diario",
    newOnly: "Solo nuevas: emisoras y pistas parecidas",
    even: "Mitad conocidas, mitad nuevas",
    everyNew: (n: number) => `Una de cada ${n} pistas es nueva`,
    everyFamiliar: (n: number) => `Una de cada ${n} pistas es conocida; las demás, nuevas`,
  },
  sourceNames: {
    likes: "Me gusta",
    history: "Historial",
    winter: "El invierno pasado",
    yearAgo: "Esta semana, hace un año",
    stations: "Emisoras",
    related: "Pistas parecidas",
  },
  source: {
    likes: (n: number) => `${common.tracks(n)} · las reproducidas hace poco van al final`,
    likesEmpty: "Vacío: dale me gusta a un par de pistas en SoundCloud",
    history: (n: number) =>
      `${common.tracks(n)} de tu historial de SoundCloud y del diario que oyes hasta el final`,
    historyLater:
      "Vacío: el historial de SoundCloud llega cuando el diario aprende cuáles de sus pistas oyes hasta el final",
    historyEmpty:
      "Vacío: el historial de SoundCloud ahora mismo no aporta nada más allá de los me gusta y lo reproducido hace poco",
    stations: (titles: readonly string[], reason: "finished" | "played" | "liked") =>
      reason === "finished"
        ? `A partir de ${esTitles(titles)}: ${titles.length > 1 ? "las" : "la"} oíste hasta el final hace poco`
        : reason === "played"
          ? `A partir de ${esTitles(titles)}: la última que reproduciste`
          : `A partir de ${esTitles(titles)}: tu último me gusta`,
    stationsEmpty: "Vacío: no hay de dónde partir, ni historial ni me gusta",
    related: (titles: readonly string[]) => `Cercanas a ${esTitles(titles)}`,
    relatedEmpty: "Vacío: aparecerán cuando oigas hasta el final tu primera pista",
    winter: (n: number) => `${common.tracks(n)} que oíste hasta el final el invierno pasado`,
    yearAgo: (n: number) => `${common.tracks(n)} de la misma semana de hace un año`,
    winterLater: (when: string) =>
      `Vacío: llega ${when}, después de tu primer invierno con el diario`,
    yearAgoLater: (when: string) => `Vacío: llega ${when}, cuando el diario cumpla un año`,
    winterEmpty: "Vacío: el invierno pasado no oíste nada hasta el final por aquí",
    yearAgoEmpty: "Vacío: esta semana, hace un año, no oíste nada hasta el final por aquí",
  },
  desk: {
    empty: "Vacío por ahora",
    title: "Ajustar la mezcla",
    closeHint: "Cerrar (Esc)",
    balance: "Conocidas y nuevas",
    noNew:
      "Ahora mismo no hay nada nuevo: las emisoras aún no han respondido o solo encontraron lo que ya oíste; mientras tanto suenan pistas conocidas.",
    next: "A continuación en la mezcla",
    isNew: "nueva",
    isFamiliar: "conocida",
    familiarKey: "conocidas: me gusta, historial, diario",
    newKey: "nuevas: emisoras y parecidas",
    moreLike: (title: string) => `Más como «${title}»`,
    lessLike: (title: string) => `Menos como «${title}»`,
    takeBackMore: (title: string) => `Quitar: más como «${title}»`,
    fromLike: (title: string) => `Mezcla desde «${title}»`,
    takeBackFrom: (title: string) => `Quitar: mezcla desde «${title}»`,
    takeBackLess: (title: string) => `Quitar: menos como «${title}»`,
    sources: "Se arma con",
    howOften: (source: string) => `Con qué frecuencia: ${source}`,
    weights: { 0.5: "menos", 1: "como siempre", 2: "más" },
    known: "Lo que la mezcla sabe de ti",
    unreadable:
      "Ahora mismo no se puede leer el diario, así que la mezcla va por reglas: un me gusta y luego dos pistas de emisoras.",
    rules: {
      before: "Aún nada: el diario está vacío. La mezcla va por reglas: ",
      strong: "un me gusta y luego dos pistas de emisoras",
      after: ".",
    },
    rulesNext: (plays: number) =>
      `Cada pista que oyes hasta el final, saltas o marcas como «esta no» va al diario, y la mezcla empieza a aprender. Tras ${plays} reproducciones, lo aprendido pesa más que las reglas.`,
    learning: {
      before: "Aprendiendo: ",
      strong: (plays: number, of: number) => `${plays} de ${of}`,
      after: " reproducciones; por ahora siguen mandando las reglas.",
    },
    learned: {
      before: "Aprendido de ",
      strong: (plays: number) => countIn("es", plays),
      after: (plays: number) =>
        ` ${enPlural(plays, ["reproducción", "reproducciones"])} del diario.`,
    },
    heardOut: "Oyes hasta el final",
    left: "Dejas en los primeros segundos",
    heardOutOf: (n: number, of: number) => `${n} de ${of} hasta el final`,
    leftOf: (n: number, of: number) => `${n} de ${of} dejadas`,
    rejected: (n: number) =>
      `«Esta no»: ${common.tracks(n)}; la mezcla no volverá a ${enPlural(n, ["ofrecerla", "ofrecerlas"])}.`,
    hearing: (n: number) => `Oído activado: la mezcla ya escuchó ${common.tracks(n)}`,
  },
  /** «Сбросить подборку» at the foot of «Настроить подборку». */
  startOver: {
    button: "Reiniciar la mezcla",
    hint: "Olvidar lo que aprendió y aprender de nuevo",
    /** When it began to learn again. */
    since: (at: number) =>
      `Aprende de nuevo desde el ${new Date(at).toLocaleDateString("es-ES", { day: "numeric", month: "long" })}`,
    ask: "La mezcla olvidará todo lo que aprendió: lo que escuchaste entero y saltaste hasta ahora, tus pulsaciones, los controles y los ajustes de este panel. El diario queda entero: la mezcla solo vuelve a aprender de él desde este momento. Para confirmar, escribe cloudify.",
    typeLabel: (word: string) => `Escribe ${word}`,
    yes: "Reiniciar",
    no: "Cancelar",
    done: "Mezcla reiniciada: aprende de nuevo desde ahora",
    undo: "Deshacer",
    bringBack: "Recuperar lo aprendido",
    broughtBack: "La mezcla vuelve a recordar todo el diario",
  },
  moment: {
    mood: "Ánimo del momento",
    hardName: "Más tranquila o más dura",
    darkName: "Más ligera o más oscura",
    calmer: "Más tranquila",
    harder: "Más dura",
    lighter: "Más ligera",
    darker: "Más oscura",
    shifts: {
      calmer: "más tranquila",
      harder: "más dura",
      lighter: "más ligera",
      darker: "más oscura",
    },
    usual: "como siempre",
    degree: (shift: string, degree: Degree) =>
      degree === "slight" ? `un poco ${shift}` : degree === "much" ? `mucho ${shift}` : shift,
    moodHint:
      "Muévelos y la mezcla sigue el propio sonido: energía y brillo. Los controles vuelven solos a lo habitual en una hora o así.",
    moodNow: (hard: string, dark: string, back: number | null) =>
      `Ahora: ${hard}, ${dark}${back === null ? "" : ` · vuelve a lo habitual en unos ${back} min`}`,
    doing: "Qué estás haciendo",
    activities: {
      work: "Trabajo",
      reading: "Lectura",
      running: "Correr",
      road: "De viaje",
      sleep: "Para dormir",
    },
    activityNote: (activity: Activity, strict: boolean) =>
      `${ES_ACTIVITY[activity]}${
        strict ? ". Estricto: solo pistas cuyo tempo y volumen la app ya midió" : ""
      }. La app nunca adivina: pulsa otra vez para quitarlo.`,
    noActivity:
      "Di qué estás haciendo: la mezcla se ajusta y recuerda lo que oyes hasta el final mientras tanto.",
    partNow: (part: Part, plays: number) =>
      `Ahora es ${ES_PARTS[part].name}: la mezcla se inclina hacia lo que oyes hasta el final ${ES_PARTS[part].when}${
        plays > 0
          ? ` (${countIn("es", plays)} ${enPlural(plays, ["reproducción", "reproducciones"])} así en el diario)`
          : " — en cuanto aparezcan reproducciones así en el diario"
      }.`,
    weatherAndCheck: "Clima y comprobación",
    weather: "Clima",
    weatherOff: "Desactivado: la app no consulta el clima.",
    weatherNoCity:
      "Indica tu ciudad en «Diario»: el clima se consulta solo para ella, nunca para tu ubicación exacta.",
    weatherNow: (city: string, sky: Weather["kind"], temp: number) =>
      `${city}: ${ES_SKY[sky] ?? sky}, ${Math.round(temp)} °C — de Open-Meteo, cada media hora.`,
    weatherAsking: "Consultando el clima… Sin conexión, la mezcla simplemente prescinde de él.",
    checkTitle: "Comprobar si ayuda",
    checkName: "Comprobar si el contexto ayuda",
    checkOff:
      "Una semana con contexto, una semana sin él, y una comparación honesta de cuánto oyes hasta el final.",
    checking: (result: string | null) =>
      `Una semana la mezcla usa el contexto y la siguiente no. ${result ?? ""}`,
  },
  check: {
    few: (on: number, off: number, need: number) =>
      `Aún hay pocas reproducciones: ${countIn("es", on)} con contexto, ${countIn("es", off)} sin él; hacen falta al menos ${need} de cada.`,
    same: (on: number, off: number) =>
      `Sin diferencia: oyes hasta el final un ${on}% con contexto y un ${off}% sin él. El contexto no ayuda: así es.`,
    better: (on: number, off: number) =>
      `Con contexto oyes más hasta el final: ${on}% frente a ${off}%.`,
    worse: (on: number, off: number) =>
      `Sin contexto oyes más hasta el final: ${off}% frente a ${on}%. Puedes desactivarlo.`,
  },
  badge: {
    learning: (plays: number, of: number) => `Aprendiendo: ${plays} de ${of}`,
    unreadable: "Diario ilegible: por reglas",
    rules: "Reglas por defecto",
    learningHint: (of: number) =>
      `La mezcla aprende de tu diario: tras ${of} reproducciones, lo aprendido pesa más que las reglas`,
    rulesHint:
      "La mezcla aún no ha aprendido nada de ti y va por reglas: un me gusta y luego dos pistas de emisoras",
  },
  slider: { familiar: "Conocidas", new: "Nuevas", name: "Conocidas o nuevas" },
  said: {
    notThis: (title: string) => `«${title}»: no se volverá a sugerir, y menos como ella`,
    notThisShort: "Esta no: quitada",
    undo: "Deshacer",
    anew: "La ola empieza de nuevo con los nuevos ajustes",
    anewShort: "Ola de nuevo",
    alreadyMore: (title: string) => `Ya se buscan más como «${title}»`,
    more: (title: string) => `Siguiente: más como «${title}»`,
    moreShort: "Más como esta",
  },
};
