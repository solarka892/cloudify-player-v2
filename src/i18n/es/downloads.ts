import type { Words } from "@/i18n";
import { common } from "@/i18n/es/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const tracksEs = common.tracks;

export const downloads: Words["downloads"] = {
  reasons: {
    goPlus:
      "Go+ no se puede descargar: sin suscripción son 30 segundos, y con ella el archivo sobreviviría a la suscripción",
    encrypted: "SoundCloud solo da esta pista cifrada, así que no se puede guardar",
    network: "Se perdió la conexión: la descarga continúa sola cuando vuelva",
    notAvailable: "SoundCloud no ofrece esta pista aquí",
    refused: "SoundCloud no dejó descargar esta pista",
    notFound: "La pista ya no está en SoundCloud",
    rateLimited: "SoundCloud te pide que esperes: inténtalo un poco más tarde",
    expired: "La sesión caducó: inicia sesión de nuevo y la descarga continúa",
    storage: "No se pudo escribir el archivo: quizá el disco está lleno",
    decode: "SoundCloud envió el sonido en un formato desconocido",
    failed: "La descarga falló",
  },
  says: {
    alreadySaved: "Ya está descargada",
    alreadyComing: "Ya se está descargando",
    allSaved: "Todo ya está descargado",
    allSavedOrComing: "Todo ya está descargado o en camino",
    refusedOne: (title: string, why: string) => `«${title}» — ${why}`,
    savingOne: (title: string) => `Descargando «${title}»`,
    saving: (n: number, what?: string) => `Descargando ${tracksEs(n)}${what ? ` ${what}` : ""}`,
    refused: (n: number) =>
      `${tracksEs(n)} ${enPlural(n, ["no se puede descargar", "no se pueden descargar"])} (Go+ o bloqueadas)`,
    deletedOne: (title: string) => `Eliminada de las descargas: «${title}»`,
    deleted: (n: number) => `Eliminadas de las descargas: ${tracksEs(n)}`,
    deletedShort: "Eliminada de las descargas",
  },
  failed: {
    save: "No se pudo descargar",
    pause: "La descarga no se pausó",
    resume: "La descarga no se reanudó",
    pauseAll: "Las descargas no se pausaron",
    resumeAll: "Las descargas no se reanudaron",
    cancel: "La descarga no se canceló",
    delete: "Las copias descargadas no se eliminaron",
    open: "Las descargas no se abrieron",
  },
  folderClosed: "la carpeta de descargas no se abrió.",
  notSaved: {
    title: (n: number) => (n > 1 ? `${tracksEs(n)} no se descargaron` : "Una pista no se descargó"),
    text: (title: string, why: string) =>
      `«${title}»: ${why}. El motivo de cada pista está en «Descargas».`,
    short: "No se descargó",
  },
  never: {
    local: "Este es un archivo tuyo: ya está en este equipo",
    goPlus: "Go+ no se puede descargar",
    unplayable: "Esta pista no suena aquí, así que no se puede descargar",
  },
  button: {
    none: "Descargar: sonará sin internet",
    queued: "Esperando su turno: pulsa para pausar",
    running: (percent: number) => `Descargando · ${percent}%: pulsa para pausar`,
    paused: (percent: number) => `En pausa · ${percent}%: pulsa para continuar`,
    retry: (why: string) => `${why}. Pulsa para reintentar`,
    saved: "Descargada: suena sin internet. Pulsa para eliminar la copia",
  },
  list: {
    loading: "La lista aún se está cargando",
    nothing: "Aquí no hay nada que descargar: solo Go+ o pistas que no suenan aquí",
    all: "Todo descargado: suena sin internet. Pulsa para eliminar las copias",
    some: (have: number, of: number) =>
      `Descargadas ${countIn("es", have)} de ${countIn("es", of)}: descargar el resto`,
    cancel: (left: number) =>
      `Cancelar la descarga: faltan ${countIn("es", left)}. Lo descargado se queda`,
  },
  view: {
    running: (percent: number) => `Descargando · ${percent}%`,
    queued: "En espera",
    paused: (percent: number) => `En pausa · ${percent}%`,
    cancel: "Cancelar descarga",
    cancelOne: (title: string) => `Cancelar descarga: ${title}`,
    shuffleFound: "Resultados en aleatorio",
    shuffle: "Descargas en aleatorio",
    find: "Buscar en descargas",
    going: "Descargando",
    pauseAll: "Pausar todo",
    resumeAll: "Reanudar todo",
    more: (n: number) => `y ${countIn("es", n)} más en la cola`,
    saved: "Descargadas",
    found: (n: number) => `${countIn("es", n)} ${enPlural(n, ["encontrada", "encontradas"])}`,
    savedCount: (n: number, size: string) => `${tracksEs(n)} · ${size} · solo en este equipo`,
    deleteAll: "Eliminar todas las copias",
    empty:
      "Lo que descargues estará aquí: pulsa ↓ en una pista o «Descargar» en una lista y sonará sin internet.",
    wall: "Descargas",
  },
};
