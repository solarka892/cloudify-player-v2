import type { Words } from "@/i18n";
import { common } from "@/i18n/es/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const people = (n: number) => `${countIn("es", n)} ${enPlural(n, ["persona", "personas"])}`;

const playlists = (n: number) => `${countIn("es", n)} ${enPlural(n, ["lista", "listas"])}`;

export const search: Words["search"] = {
  back: "Búsqueda",
  categories: {
    all: "Todo",
    tracks: "Pistas",
    users: "Personas",
    playlists: "Listas",
    albums: "Álbumes",
  },
  /** The top bar's field and the list under it. */
  field: {
    label: "Buscar",
    placeholder: "Canción, artista, playlist",
    clear: "Borrar",
    recent: "Recientes",
    forget: "Olvidar",
    suggestions: "Sugerencias",
    recentSearches: "Búsquedas recientes",
    go: (query: string) => `Buscar «${query}»`,
    openLink: "Abrir el enlace",
  },
  show: "Qué mostrar",
  searching: "Buscando en SoundCloud…",
  found: (tracks: number | null, users: number | null, sets: number | null) => {
    const parts = [
      tracks ? common.tracks(tracks) : null,
      users ? people(users) : null,
      sets ? playlists(sets) : null,
    ].filter((part) => part !== null);
    const last = parts.pop();
    if (last === undefined) return "No se encontró nada en SoundCloud.";
    const list = parts.length === 0 ? last : `${parts.join(", ")} y ${last}`;
    return `Encontrado en SoundCloud: ${list}.`;
  },
  playTracks: "Reproducir pistas",
  artist: "Artista",
  verified: "verificado",
  open: (name: string) => `Abrir ${name}`,
  artistRadio: "Radio del artista",
  playTop: "Reproducir lo más popular",
  topFailed: "Lo más popular no empezó",
  topFailedWhy: (name: string) => `Lo más popular de ${name} no se cargó.`,
  nothing: (query: string) =>
    `No hay nada en SoundCloud para «${query}». Revisa la ortografía o prueba algo más corto.`,
  bestTracks: "Mejores pistas",
  foundCount: (n: number) => `${countIn("es", n)} ${enPlural(n, ["encontrada", "encontradas"])}`,
  noneFiltered: "Nada coincide con estos filtros. Quita alguno a la izquierda.",
  noneFilteredAbove: "Nada coincide con estos filtros. Quita alguno arriba.",
  noTracks: (query: string) => `No hay pistas para «${query}».`,
  noPeople: "No hay personas con ese nombre.",
  noAlbums: "No se encontraron álbumes.",
  noPlaylists: "No se encontraron listas.",
  filters: {
    label: "Filtros de pistas",
    toggle: "Filtros",
    genre: "Género",
    anyGenre: "Cualquiera",
    genresFailed: "Los géneros no se cargaron.",
    length: "Duración",
    anyLength: "Cualquiera",
    lengths: {
      short: "menos de 2 min",
      medium: "2–10 min",
      long: "10–30 min",
      epic: "más de 30 min",
    },
    added: "Cuándo se añadió",
    anyTime: "En cualquier momento",
    within: {
      "last-hour": "última hora",
      "last-day": "último día",
      "last-week": "última semana",
      "last-month": "último mes",
      "last-year": "último año",
    },
    license: "Licencia",
    anyLicense: "Cualquiera",
    licenses: {
      "to-share": "Se puede compartir",
      "to-use-commercially": "Apta para proyectos de pago",
      "to-modify-commercially": "Se puede remezclar en proyectos de pago",
    },
    goPlusOnly: "Solo Go+",
    reset: "Borrar filtros",
  },
  rows: {
    play: (pause: boolean, title: string, badge: string | null) =>
      `${pause ? "Pausa" : "Reproducir"}: ${title}${badge ? `, ${badge}` : ""}`,
    uploadedAs: (title: string, uploaded: string) => `${title} · subida como «${uploaded}»`,
    like: "Me gusta",
    unlike: "Quitar me gusta",
    likeOne: (title: string) => `Me gusta: ${title}`,
    unlikeOne: (title: string) => `Quitar me gusta: ${title}`,
    more: "Más",
    moreOf: (title: string) => `Más: ${title}`,
    head: {
      track: "Pista",
      genre: "Género",
      plays: "Reproducciones",
      added: "Añadida",
      length: "Duración",
    },
  },
};
