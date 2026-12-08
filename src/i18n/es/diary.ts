import type { PartOfDay, PlaySource, StatsPeriod } from "@/api/types";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const es = (n: number) => countIn("es", n);

const esDays = (n: number) => `${es(n)} ${enPlural(n, ["día", "días"])}`;

const esEntries = (n: number) => `${es(n)} ${enPlural(n, ["entrada", "entradas"])}`;

const esBefore = { week: "la semana pasada", month: "el mes pasado", year: "el año pasado" };

/** Where a play came from, by the kind of source; `title` is the playlist, query, artist… */
const sources = (words: Record<PlaySource["kind"], (title: string | null) => string>) => words;

/** A period with one before it to compare against. */
type Compared = Exclude<StatsPeriod, "all">;

/** Where the music came from, by the kind of source, as a short name. */
const kinds = (words: Record<PlaySource["kind"], string>) => words;

export const diary: Words["diary"] = {
  title: "Diario",
  lead: "Lo que sonó en Cloudify, por día y momento del día, y cómo terminó cada pista. Haz clic en una línea para reproducir desde ahí.",
  onlyHere: "Solo en este equipo",
  find: "Buscar en el diario",
  notFound: (find: string) =>
    `Nada en el diario coincide con «${find}». La búsqueda mira los títulos de las pistas y los artistas.`,
  empty: {
    title: "Aún no hay nada",
    text: "El diario se escribe solo desde el primer sonido: cada línea es la hora, la pista, de dónde venía y cómo terminó. La madrugada, la mañana, la tarde y la noche se ordenan solas. Todo se queda solo en este equipo.",
    start: "Reproducir la mezcla",
  },

  today: "Hoy",
  yesterday: "Ayer",
  weekdays: ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"],
  date: (day: number, month: number, year: number | null) =>
    `${day} de ${
      [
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
      ][month]
    }${year === null ? "" : ` de ${year}`}`,
  partName: (part: PartOfDay, day: number): string =>
    part === "night"
      ? `Madrugada del ${day}`
      : { morning: "Mañana", day: "Tarde", evening: "Noche" }[part],
  partTitle: (part: PartOfDay, day: number, date: string): string =>
    part === "night"
      ? `madrugada del ${day}`
      : `${{ morning: "mañana", day: "tarde", evening: "noche" }[part]} del ${date}`,
  ofMusic: (heard: string) => `${heard} de música`,
  underMinute: "menos de un minuto",
  lightLength: (hours: number, minutes: number) => `${hours} h ${minutes} min`,
  daylight: (length: string) => `${length} de luz`,
  sky: { light: "luz de día", dusk: "crepúsculo", dark: "oscuridad" },
  playAgain: (part: string) => `Reproducir otra vez: ${part}`,
  playAgainHint: "Reproducir otra vez, en orden",
  moreTracks: (n: number) => `${es(n)} ${enPlural(n, ["pista", "pistas"])} más`,

  ending: {
    playing: (at: string) => `reproduciendo · ${at}`,
    paused: (at: string) => `en pausa · ${at}`,
    finished: "oída hasta el final",
    skipped: (at: string) => `saltada en ${at}`,
    rejected: (at: string) => `«esta no» en ${at}`,
    stopped: (at: string) => `detenida en ${at}`,
  },
  again: "y la volviste a reproducir",
  liked: "me gusta",
  more: "pediste más como esta",
  added: "la añadiste",
  source: sources({
    selection: () => "de la mezcla",
    likes: () => "de me gusta",
    playlist: (title) => (title ? `«${title}»` : "de una lista"),
    history: () => "del historial",
    reposts: () => "de republicaciones",
    artist: (title) => (title ? `populares · ${title}` : "lo más popular del artista"),
    station: (title) => (title ? `radio · ${title}` : "radio"),
    search: (title) => (title ? `búsqueda «${title}»` : "de la búsqueda"),
    resume: () => "de la última vez",
    diary: (title) => (title ? `del diario · ${title}` : "del diario"),
    feed: () => "de las novedades",
    notifications: () => "de las notificaciones",
    messages: (title) => (title ? `de un chat con ${title}` : "de los mensajes"),
    downloads: () => "de las descargas",
    files: () => "de tus archivos",
    other: () => "",
  }),
  row: {
    pause: (title: string) => `Pausa: ${title}`,
    resume: (title: string) => `Reproducir: ${title}`,
    playFrom: (title: string) => `Reproducir desde aquí: ${title}`,
    forget: (title: string) => `Quitar del diario: ${title}`,
    forgetHint: "Quitar del diario",
  },

  stats: {
    views: "Qué muestra el diario",
    days: "Días",
    stats: "Estadísticas",
    periodsLabel: "Periodo",
    periods: { week: "Semana", month: "Mes", year: "Año", all: "Todo" },
    heardIn: {
      week: "de música esta semana",
      month: "de música este mes",
      year: "de música este año",
      all: "de música en el diario, de todos los tiempos",
    },
    more: (diff: string, period: Compared) => `${diff} más que ${esBefore[period]} a estas alturas`,
    less: (diff: string, period: Compared) =>
      `${diff} menos que ${esBefore[period]} a estas alturas`,
    same: (period: Compared) => `Más o menos lo mismo que ${esBefore[period]} a estas alturas`,
    noneBefore: (period: Compared) => `No hubo música ${esBefore[period]}, a estas alturas`,
    noCompare: (period: Compared) =>
      `Aún no hay con qué comparar: el diario no abarca por completo ${esBefore[period]}`,
    kept: (days: number) => `${esDays(days)} en el diario`,
    plays: (n: number) => enPlural(n, ["reproducción", "reproducciones"]),
    different: (n: number) => `${es(n)} ${enPlural(n, ["pista distinta", "pistas distintas"])}`,
    daysOf: (days: number, span: number) => `${es(days)} de ${es(span)}`,
    daysWord: (span: number) => `${enPlural(span, ["día", "días"])} con música`,
    inRow: (n: number) => `${enPlural(n, ["día seguido", "días seguidos"])} con música`,
    record: (n: number) => `récord: ${esDays(n)}`,
    isRecord: "el récord del diario",

    endings: "Cómo terminaron las pistas",
    finishedShare: (percent: number) => `Oídas hasta el final: ${percent}%`,
    ending: {
      finished: "hasta el final",
      skipped: "saltadas",
      other: "detenidas o aún sonando",
    },
    percent: (n: number) => `${n}%`,

    artists: "Artistas",
    artistFacts: (plays: string, heard: string) => `${plays} · ${heard}`,
    tracks: "Pistas",
    trackFacts: (times: string, heard: string) => `${times} · ${heard}`,
    topQueue: (period: StatsPeriod) =>
      `lo más escuchado ${{ week: "esta semana", month: "este mes", year: "este año", all: "de todos los tiempos" }[period]}`,

    when: "Cuándo escuchas",
    mostWhen: (part: PartOfDay, weekday: number, period: StatsPeriod) =>
      `Sobre todo ${{ night: "de madrugada", morning: "por la mañana", day: "por la tarde", evening: "por la noche" }[part]}, ${
        period === "week"
          ? `el ${["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"][weekday]}`
          : `los ${["lunes", "martes", "miércoles", "jueves", "viernes", "sábados", "domingos"][weekday]}`
      }`,
    byHour: "Por hora",
    byWeekday: "Por día de la semana",
    parts: { night: "madrugada", morning: "mañana", day: "tarde", evening: "noche" },
    weekdaysShort: ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"],
    hourBar: (hour: number, heard: string) =>
      `${String(hour).padStart(2, "0")}:00–${String((hour + 1) % 24).padStart(2, "0")}:00 — ${heard}`,
    dayBar: (day: string, heard: string) => `${day} — ${heard}`,
    nothing: "nada",
    byStart: "Una pista cuenta en la hora en que empezó.",

    sources: "De dónde vino la música",
    kind: kinds({
      selection: "La mezcla",
      likes: "Me gusta",
      playlist: "Listas",
      history: "Historial",
      reposts: "Republicaciones",
      artist: "Lo popular de los artistas",
      station: "Radio",
      search: "Búsqueda",
      resume: "De la última vez",
      diary: "El diario",
      feed: "Novedades",
      notifications: "Notificaciones",
      messages: "Mensajes",
      downloads: "Descargas",
      files: "Tus archivos",
      other: "Otros",
    }),

    empty: {
      title: "Aún se escucha poco",
      text: (period: StatsPeriod) =>
        `${
          {
            week: "Aún no hay nada en el diario esta semana.",
            month: "Aún no hay nada en el diario este mes.",
            year: "Aún no hay nada en el diario este año.",
            all: "El diario está vacío por ahora.",
          }[period]
        } Las estadísticas se cuentan solo con lo que está escrito aquí: reproduce música y aparecerán las horas, los artistas y las pistas.`,
      all: "Mostrar todo el tiempo",
    },
  },

  keepFor: (days: number | null) =>
    days === null ? "para siempre" : days === 365 ? "un año" : esDays(days),
  keepOption: (days: number | null) =>
    days === null ? "Para siempre" : days === 365 ? "Un año" : esDays(days),
  keepChip: (how: string) => `Guardar ${how}`,
  keepLabel: (how: string | null) =>
    how === null
      ? "Cuánto tiempo guardar el diario"
      : `Guardar ${how}: cuánto tiempo guardar el diario`,
  keepPanel: "Cuánto tiempo guardar el diario",
  keepTitle: "Cuánto tiempo guardar",
  keepText:
    "El diario se queda en este equipo y nunca se envía a ningún sitio. Lo que sea más antiguo que el tiempo elegido se borra solo.",
  keepList: "Guardar durante",
  records: esEntries,
  eraseAll: "Borrar el diario",
  eraseAsk: (n: number) => `Esto borra ${esEntries(n)}. No se puede deshacer.`,
  erase: "Borrar",
  dontErase: "Mejor no",

  light: (place: string | null) => `Luz y oscuridad: ${place ?? "sin ciudad elegida"}`,
  lightLabel: (place: string | null) =>
    `Luz y oscuridad: ${place ?? "sin ciudad elegida"}. Dónde estás`,
  zoneNote: "por zona horaria",
  where: "Dónde estás",
  whereText:
    "La ciudad sirve para calcular cuándo hay luz y cuándo oscuridad, sin conexión. Basta con la ciudad: no hace falta una dirección exacta.",
  city: "Ciudad",
  findCity: "Buscar una ciudad",
  byZone: "Por zona horaria",
  noCity: "Esa ciudad no está en la lista: elige la gran ciudad más cercana.",
  cityNote: "La ciudad afecta a las entradas nuevas; las ya escritas se quedan como estaban.",

  erasedOld: (n: number) =>
    `Se ${enPlural(n, ["borró", "borraron"])} ${es(n)} ${enPlural(n, ["entrada antigua", "entradas antiguas"])}`,
  keptForever: "El diario se guarda para siempre",
  nothingOld: "Nada es tan antiguo: todo se queda",
  keepFailed: {
    title: "El tiempo de guardado no cambió",
    text: "El diario guarda las entradas como antes.",
  },
  cityChosen: (city: string) =>
    `La luz y la oscuridad ahora siguen a ${city}. Lo ya escrito se queda como estaba`,
  zoneAgain: "La luz y la oscuridad vuelven a seguir la zona horaria",
  cityFailed: {
    title: "La ciudad no cambió",
    text: "La luz y la oscuridad se calculan como antes.",
  },
  erased: "Diario borrado. Las reproducciones nuevas se seguirán anotando",
  eraseFailed: { title: "El diario no se borró", text: "Las entradas siguen ahí." },
  forgotten: (title: string) => `Quitada del diario: ${title}`,
  undo: "Deshacer",
  forgetFailed: {
    title: "La entrada no se quitó",
    text: (title: string) => `«${title}» sigue en el diario.`,
  },
  writeFailed: {
    title: "El diario no está anotando",
    text: "Ahora mismo las reproducciones no se guardan, pero la música suena como siempre.",
  },
  gone: "Esta pista ya no suena aquí",
};
