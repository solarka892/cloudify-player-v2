import type { Words } from "@/i18n";
import { common } from "@/i18n/es/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

/** `1.5` → `1,5`: the decimals the way Spanish writes them. */
const tenth = (value: number) => value.toFixed(1).replace(".", ",");

export const local: Words["local"] = {
  ownFile: "Mi archivo",
  title: "Mis archivos",
  lead: "Música de este equipo. No se sube a ningún sitio: suena como cualquier otra pista.",
  shuffle: "Mis archivos en aleatorio",
  find: "Buscar en mis archivos",
  addFiles: "Añadir archivos…",
  addFolder: "Añadir carpeta…",
  hint: "o arrastra archivos a la ventana · mp3, m4a, flac, wav, ogg",
  drop: "Suelta y la música aparecerá aquí",
  empty:
    "Aquí va la música de este equipo: añade archivos o una carpeta, o simplemente arrástralos a la ventana. Suenan como cualquier otra pista y no se suben a ningún sitio.",
  copy: {
    label: "Guardar una copia en Cloudify",
    on: "El archivo se copia a la carpeta de la app y sigue sonando aunque el original se mueva o se borre",
    off: "Cloudify solo recuerda dónde está el archivo: si se mueve, deja de sonar",
  },
  room: (count: number, copies: number, size: string) =>
    copies > 0
      ? `${common.tracks(count)} · ${countIn("es", copies)} ${enPlural(copies, ["copia", "copias"])} en Cloudify — ${size}`
      : common.tracks(count),
  view: {
    label: "Mostrar como",
    all: "Todo",
    liked: "Me gusta",
    albums: "Álbumes",
    artists: "Artistas",
  },
  noLiked:
    "Aún no hay archivos propios con me gusta: pulsa el corazón en el reproductor; el me gusta se guarda en Cloudify.",
  noAlbum: "Sin álbum",
  dialog: { folder: "Carpeta de música", files: "Música de este equipo", filter: "Música" },
  added: (added: number, already: number, unreadable: number, uncopied = 0) => {
    const parts = [
      added > 0 ? `Añadidas ${common.tracks(added)}` : null,
      already > 0
        ? `${countIn("es", already)} ${enPlural(already, ["ya estaba", "ya estaban"])} aquí`
        : null,
      unreadable > 0
        ? `${countIn("es", unreadable)} no se ${enPlural(unreadable, ["pudo", "pudieron"])} leer como música`
        : null,
      uncopied > 0
        ? `${countIn("es", uncopied)} no se ${enPlural(uncopied, ["pudo", "pudieron"])} copiar: se recuerda dónde están`
        : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(" · ") : "No hay música en lo que elegiste";
  },
  failed: "Los archivos no se añadieron: la carpeta de la app no se abrió",
  edit: {
    menu: "Editar…",
    title: "Editar pista",
    fields: {
      title: "Título",
      artist: "Artista",
      album: "Álbum",
      year: "Año",
      genre: "Género",
    },
    yearBad: "Un año tiene cuatro dígitos",
    cover: "Portada",
    noCover: "Sin portada",
    chooseCover: "Elegir una imagen…",
    fromFile: "Del archivo",
    removeCover: "Quitar",
    coverDialog: "Portada de la pista",
    coverFilter: "Imágenes",
    coverWill: {
      image: "Imagen nueva",
      cropped: "Imagen nueva, recortada",
      fromFile: "Tomará la portada del propio archivo",
      remove: "Sin portada",
    },
    cropCover: "Recortar",
    crop: {
      title: "Recortar la portada",
      hint: "Arrastra la imagen y usa la rueda para acercar o alejar",
      zoom: "Zoom",
      zoomAt: (zoom: number) => `${tenth(zoom)}×`,
      turn: "Girar",
      flip: "Voltear",
      reset: "Empezar de nuevo",
      apply: "Listo",
      cancel: "Volver",
      unreadable: "No se pudo abrir esta imagen",
      failed: "No se pudo crear la imagen",
    },
    sound: {
      title: "Sonido",
      hint: "Solo cambia cómo suena la pista en Cloudify: el archivo se queda como está",
      loading: "Dibujando la forma de onda…",
      noWave: "No se pudo dibujar la forma de onda: puedes escribir los tiempos",
      start: "Inicio",
      end: "Final",
      timeHint: "Minutos:segundos, como 1:05.3",
      badTime: "Escribe el tiempo así: 1:05.3",
      listenStart: "Escuchar el inicio",
      listenEnd: "Escuchar el final",
      stop: "Detener",
      plays: (length: string) => `Suena ${length}`,
      fadeIn: "Entrada gradual",
      fadeOut: "Salida gradual",
      off: "desactivado",
      seconds: (seconds: number) => (seconds === 0 ? "desactivado" : `${tenth(seconds)} s`),
      gain: "Volumen",
      quieter: "Más bajo",
      louder: "Más alto",
      db: (db: number) =>
        db === 0 ? "como en el archivo" : `${db > 0 ? "+" : "−"}${tenth(Math.abs(db))} dB`,
      normalize: "Normalizar",
      normalizeHint: "El momento más fuerte llega casi al límite, sin distorsión",
      measuring: "Midiendo el volumen…",
      reset: "Como en el archivo",
    },
    writeTags: "Escribir también en el archivo",
    writeHint: "Solo en la copia de Cloudify: tu original no cambia",
    notWritable: (format: string) =>
      `Aún no se puede escribir en ${format.toUpperCase()}: los cambios se guardan en Cloudify`,
    remembered:
      "Este es tu propio archivo, no una copia: los cambios se guardan solo en Cloudify y el archivo no cambia",
    copiedFrom: (path: string) => `Copia en Cloudify · de ${path}`,
    lies: (path: string) => `Está aquí: ${path}`,
    missing: "El archivo ya no está",
    save: "Guardar",
    cancel: "Cancelar",
    saved: (title: string, written: boolean) =>
      written ? `«${title}» guardada, también en el archivo` : `«${title}» guardada`,
    noCoverInFile: "El propio archivo no tiene portada: la pista se queda sin ella",
    badPicture: "Esa imagen no sirve: debe ser un JPG o PNG de hasta 20 MB",
    failed: "No se guardó: la carpeta de la app no se abrió",
    unreadable: "No se pudo abrir este archivo",
  },
};
