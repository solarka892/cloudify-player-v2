import type { Words } from "@/i18n";
import { common } from "@/i18n/es/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const es = (n: number) => countIn("es", n);

const esTracks = common.tracks;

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

export const library: Words["library"] = {
  sections: {
    all: "Biblioteca",
    likes: "Me gusta",
    playlists: "Listas",
    albums: "Álbumes",
    reposts: "Republicaciones",
    followings: "Siguiendo",
    stations: "Emisoras",
    history: "Historial",
    downloads: "Descargas",
    files: "Mis archivos",
    later: "Más tarde",
  },
  chips: { label: "Secciones de la biblioteca", all: "Todo" },
  parts: { artist: "Página del artista", track: "Página de la pista" },
  stage: {
    toStart: "Al principio de la lista",
    toEnd: "Al final de la lista",
    toEndLoading: (done: number, total: number) =>
      `Al final de la lista — ${es(done)} de ${es(total)} cargadas`,
    found: (shown: number, total: number) => `${es(shown)} de ${es(total)}`,
    clear: "Borrar",
    noMatch: (query: string) =>
      `No se encontró nada para «${query}». Prueba con parte de una palabra.`,
  },
  sort: {
    label: "Orden",
    options: {
      added: "Como se añadieron",
      oldest: "Las más antiguas primero",
      title: "Por título",
      artist: "Por artista",
      duration: "Por duración",
      size: "Por número de pistas",
      name: "Por nombre",
    },
  },
  shuffle: {
    all: (count: number | null) => (count ? `Aleatorio de las ${es(count)}` : "Aleatorio de todo"),
    found: "Resultados en aleatorio",
  },
  wall: {
    found: (n: number) => `${es(n)} ${enPlural(n, ["encontrada", "encontradas"])}`,
    loaded: (done: number, total: number) => `${es(done)} de ${es(total)} cargadas`,
  },
  tiles: {
    open: (title: string) => `Abrir «${title}»`,
    play: (title: string) => `Reproducir «${title}»`,
    radio: (name: string) => `Iniciar la radio de ${name}`,
  },
  tile: {
    play: (title: string, playing: boolean, badge: string | null) =>
      `${playing ? "Pausa" : "Reproducir"}: ${title}${badge ? `, ${badge}` : ""}`,
    preview: "Go+ · 30 s",
    like: "Me gusta",
    unlike: "Quitar me gusta",
    likeTrack: (title: string) => `Me gusta: ${title}`,
    unlikeTrack: (title: string) => `Quitar me gusta: ${title}`,
    more: "Más",
    moreFor: (title: string) => `Más: ${title}`,
    uploadedAs: (shown: string, uploaded: string) => `${shown} · subida como «${uploaded}»`,
  },
  handle: {
    label: (list: string) => `${list} por fecha`,
    month: (month: number, year: number) => `${ES_MONTHS[month]} ${year}`,
  },
  menu: {
    label: (title: string) => `Acciones para ${title}`,
    playNext: "Reproducir a continuación",
    removeOwn: "Quitar de Mis archivos",
    removedOwn: (title: string) =>
      `«${title}» se quitó de Mis archivos; tu archivo no se ha tocado`,
    openTrack: "Abrir pista",
    addToPlaylist: "Añadir a una lista…",
    deleteDownload: "Eliminar descarga",
    pauseRunning: (percent: number) => `Pausar · ${percent}% descargado`,
    pauseQueued: "Pausar · en cola",
    resume: "Reanudar descarga",
    again: "Descargar de nuevo",
    download: "Descargar",
    cancel: "Cancelar descarga",
    asUploaded: "Como se subió",
    realName: "Nombre real",
    radio: "Radio de la pista",
    fromTrack: "Mezcla desde esta pista",
    fromTrackWait: "La mezcla aún se está preparando: inténtalo en un momento",
    toArtist: "Ir al artista",
    copied: "Enlace de la pista copiado",
  },
  copyLink: "Copiar enlace",
  copyFailed: "No se pudo copiar el enlace",
  nothingToPlay: "Aquí no hay nada que reproducir: ninguna de estas pistas suena en esta app",
  failed: {
    trackRadio: {
      title: "La radio de la pista no empezó",
      what: (title: string) => `La radio de «${title}» no se cargó.`,
    },
    artistRadio: {
      title: "La radio del artista no empezó",
      what: (name: string) => `La radio de ${name} no se cargó.`,
    },
    playlist: {
      title: "La lista no empezó",
      what: (title: string) => `«${title}» no se cargó.`,
    },
  },
  playlistsAndAlbums: "Listas y álbumes",
  overview: {
    find: "Buscar en tu biblioteca",
    foundPlaylists: "Listas encontradas",
    foundPeople: "Personas que sigues encontradas",
    foundLikes: "Me gusta encontrados",
    latestLikes: "Últimos me gusta",
    latestReposts: "Últimas republicaciones",
    saved: "Pistas descargadas",
  },
  likes: {
    find: "Buscar en me gusta",
    empty: "Aún no hay me gusta. Dale al corazón de una pista en SoundCloud y aparecerá aquí.",
    cleanup: (n: number) => `Limpieza de me gusta: ${esTracks(n)} que casi siempre saltas`,
    removed: (title: string) => `Quitada de me gusta: ${title}`,
    removedMany: (n: number) => `${esTracks(n)} quitadas de me gusta`,
    undo: "Deshacer",
    added: (title: string) => `Añadida a me gusta: ${title}`,
  },
  playlists: {
    find: "Buscar una lista",
    empty: "Aún no hay listas, ni tuyas ni con me gusta. Crea la primera con el botón de arriba.",
  },
  albums: {
    find: "Buscar un álbum",
    empty: "Aún no hay álbumes. Dale me gusta a un álbum en SoundCloud y aparecerá aquí.",
  },
  reposts: {
    shuffle: "Republicaciones en aleatorio",
    find: "Buscar en republicaciones",
    empty: "Aún no hay republicaciones. Republica una pista en SoundCloud y aparecerá aquí.",
    tracks: "Pistas",
    tracksLabel: "Republicaciones: pistas",
    playlistsLabel: "Republicaciones: listas",
  },
  followings: {
    find: "Buscar a alguien que sigues",
    empty: "Aún no sigues a nadie.",
  },
  stations: {
    find: "Buscar una emisora",
    title: "Radio de tus artistas",
    gathering: "Reuniendo emisoras de tus me gusta…",
    empty:
      "Las emisoras aparecen cuando tus me gusta tienen al menos dos pistas del mismo artista.",
    line: (n: number) => `${esTracks(n)} en tus me gusta`,
  },
  history: {
    shuffle: "Historial en aleatorio",
    find: "Buscar en el historial",
    title: "Reproducido hace poco",
    empty: "El historial está vacío: SoundCloud aún no recuerda lo que has reproducido.",
  },
  playlist: {
    album: "Álbum",
    playlist: "Lista",
    play: "Reproducir",
    shuffle: "Aleatorio",
    from: (title: string) => `de «${title}»`,
    like: "Añadir a la biblioteca",
    unlike: "Quitar de la biblioteca",
    repost: "Republicar",
    unrepost: "Quitar republicación",
    albumLinkCopied: "Enlace del álbum copiado",
    playlistLinkCopied: "Enlace de la lista copiado",
    findInAlbum: "Buscar en el álbum",
    findInPlaylist: "Buscar en la lista",
    empty: (title: string) => `«${title}» aún no tiene pistas que SoundCloud comparta.`,
  },
  cleanup: {
    title: "Limpieza de me gusta",
    lead: "Lo que te gustó pero casi siempre saltas, según tu diario. De una en una: oye un fragmento y decide. Flechas ← → o desliza la tarjeta.",
    nothing:
      "No hay nada que limpiar: los me gusta que reproduces, los oyes hasta el final. Cuando empieces a dejar alguno en sus primeros segundos, aparecerá aquí.",
    place: (at: number, of: number) => `${es(at)} de ${es(of)}`,
    remove: "Quitar",
    keep: "Conservar",
    skip: "Decidir luego",
    removeTitle: "Quitar de me gusta (←)",
    keepTitle: "Conservar en me gusta (→)",
    skipTitle: "No decidir ahora (↓)",
    undo: "Deshacer",
    undoTitle: "Recuperar la última tarjeta (⌘Z)",
    undoTitleOther: "Recuperar la última tarjeta (Ctrl+Z)",
    undoRelike:
      "El me gusta ya se quitó en SoundCloud: «Deshacer» lo vuelve a dar, y pasa al principio",
    piece: {
      play: "Oír un fragmento (espacio)",
      pause: "Pausa (espacio)",
      again: "Otra vez (espacio)",
      loading: "Cargando el fragmento",
      failed: "El fragmento no suena",
    },
    honest:
      "«Quitar» retira el me gusta en SoundCloud a los 7 segundos; hasta entonces puedes deshacerlo.",
    done: {
      title: "Listo",
      line: (removed: number, kept: number, skipped: number) =>
        [
          removed > 0 || kept === 0 ? `quitadas ${es(removed)}` : null,
          kept > 0 ? `conservadas ${es(kept)}` : null,
          skipped > 0 ? `${es(skipped)} para luego` : null,
        ]
          .filter(Boolean)
          .join(", "),
      stayed: (n: number) =>
        `${esTracks(n)} se ${enPlural(n, ["quedó", "quedaron"])} en tus me gusta: SoundCloud se negó (mira «Qué falla») o pulsaste «Deshacer».`,
      rest: "Las que conservaste no te las ofreceré durante otros tres meses.",
      back: "Volver a me gusta",
    },
    why: (plays: number, early: number, rejected: number) =>
      [
        early > 0 ? `saltada a los pocos segundos ${common.times(early)} de ${plays}` : null,
        rejected === 1 ? "pulsaste «Esta no»" : null,
        rejected > 1 ? `«Esta no» ${common.times(rejected)}` : null,
        "nunca se oyó hasta el final",
      ]
        .filter(Boolean)
        .join(", "),
  },
};
