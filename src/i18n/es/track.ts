import type { Words } from "@/i18n";
import { enPlural } from "@/i18n/plural";

/** "1,2 M reproducciones", "34 K me gusta", "1 comentario". */
const esCounted =
  (forms: readonly [string, string]) =>
  (n: number, shown: string): string =>
    `${shown} ${n >= 1000 ? forms[1] : enPlural(n, forms)}`;

export const track: Words["track"] = {
  stats: {
    plays: esCounted(["reproducción", "reproducciones"]),
    likes: esCounted(["me gusta", "me gusta"]),
    reposts: esCounted(["republicación", "republicaciones"]),
    comments: esCounted(["comentario", "comentarios"]),
  },
  onSoundCloud: "Una pista en SoundCloud",
  uploadedAs: (title: string) => `Subida como «${title}»`,
  shownAsUploaded: "Se muestra como se subió",
  foundOriginal: (artist: string, title: string, album: string | null) =>
    `Original: ${artist} — ${title}${album ? ` · ${album}` : ""}`,
  originalFrom: (source: string) => `de ${source}`,
  originalCover: "Portada del original",
  ownCover: "Portada de la subida",
  showUploaded: "mostrar como se subió",
  showReal: "mostrar el nombre real",
  play: "Reproducir",
  pause: "Pausa",
  like: "Me gusta",
  unlike: "Quitar me gusta",
  repost: "Republicar",
  unrepost: "Quitar republicación",
  radio: "Radio de la pista",
  copyLink: "Copiar enlace",
  original: {
    button: "Descargar el original",
    hint: "El archivo del propio artista, tal cual, en tu carpeta de Descargas",
    saving: (title: string) => `Descargando el original de «${title}»…`,
    saved: (name: string) => `El original está en Descargas: ${name}`,
    show: "Mostrar",
    failed: (title: string, why: string) => `El original de «${title}» no se descargó: ${why}`,
  },
  linkCopied: "Enlace de la pista copiado",
  linkFailed: "No se pudo copiar el enlace",
  station: (title: string) => `«${title}» y similares`,
  cantPlay: (title: string, why: string | null) =>
    `«${title}» no suena aquí${why ? `: ${why}` : ""}`,
  wave: "Forma de onda",
  about: "Sobre la pista",
  showAll: "Mostrar todo",
  showLess: "Mostrar menos",
  tags: "Etiquetas",
  related: "Pistas relacionadas",
  relatedName: "Pistas relacionadas",
  noRelated: "SoundCloud no encontró nada parecido.",
  relatedTo: (title: string) => `Parecidas a «${title}»`,
  inPlaylists: "En listas",
  playlistsName: "Listas",
  playlistsWith: (title: string) => `Listas con «${title}»`,
  likedBy: "Les gustó a",
  likersName: "A quién le gustó",
  whoLiked: (title: string) => `A quién le gustó «${title}»`,
  repostedBy: "Republicada por",
  repostersName: "Quién republicó",
  whoReposted: (title: string) => `Quién republicó «${title}»`,

  comments: "Comentarios",
  noComments: "Aún no hay comentarios.",
  someone: "Alguien",
  openPerson: (name: string) => `Abrir ${name}`,
  playFrom: (at: string) => `Reproducir desde ${at}`,
  at: (at: string) => `en ${at}`,
  waveComments: "Comentarios en la forma de onda",
  waveComment: (name: string, at: string, text: string) => `${name} en ${at}: ${text}`,
  playFromWave: "Reproducir desde un punto de la forma de onda",

  write: {
    label: "Tu comentario",
    placeholder: "Escribe un comentario…",
    send: "Enviar",
    hint: "Intro para enviar, Shift + Intro para una línea nueva",
    timedOn: (at: string) =>
      `El comentario irá en ${at} de la forma de onda. Pulsa para dejarlo sin momento`,
    timedOff: (at: string) => `Poner el comentario en ${at} de la forma de onda`,
    left: (n: number) =>
      `${enPlural(n, ["queda", "quedan"])} ${n} ${enPlural(n, ["carácter", "caracteres"])}`,
    over: (n: number) => `${n} ${enPlural(n, ["carácter", "caracteres"])} de más para SoundCloud`,
    sending: "Enviando…",
  },
  remove: "Eliminar",
  removeOne: "Eliminar el comentario",
  removed: "Comentario eliminado",
  undo: "Deshacer",
  failed: {
    post: {
      title: "El comentario no se envió",
      what: (title: string) =>
        `Tu comentario en «${title}» no apareció; el texto sigue en el campo.`,
    },
    remove: {
      title: "El comentario no se eliminó",
      what: (title: string) => `Tu comentario en «${title}» sigue donde estaba.`,
    },
  },
};
