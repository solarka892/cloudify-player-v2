import type { Words } from "@/i18n";
import { common } from "@/i18n/es/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

export const storage: Words["storage"] = {
  local: (total: string | null) =>
    `Todo esto se queda en este equipo y no va a ningún sitio salvo a tu carpeta en la nube, si la sincronización está activada${total ? ` · ${total} en total` : ""}.`,
  unreadable: "El almacenamiento no se abrió: la app no pudo leer su carpeta.",
  erase: "Borrar",
  eraseFailed: "No se pudo borrar: la carpeta de la app no se abrió",
  downloads: {
    name: "Pistas descargadas",
    some: (count: number, size: string) => `${common.tracks(count)} · ${size}`,
    none: "Aún no hay descargas",
    deleteAll: "Borrar todo",
  },
  files: {
    name: "Mis archivos",
    some: (count: number, copies: number, size: string) =>
      copies > 0
        ? `${common.tracks(count)} · ${countIn("es", copies)} ${enPlural(copies, ["tiene", "tienen"])} copia en Cloudify — ${size}`
        : `${common.tracks(count)} · los archivos se quedan donde estaban`,
    none: "Aún no hay archivos propios",
  },
  mirror: {
    name: "Biblioteca sin conexión",
    some: (size: string) =>
      `Me gusta, listas y seguidos — ${size}; se mantiene al día cuando hay conexión`,
    none: "Se guarda cuando la biblioteca termina de cargar",
    erased: "Biblioteca guardada borrada: se cargará de nuevo cuando tengas conexión",
  },
  sounds: {
    name: "Cómo suenan las pistas",
    some: (count: number) => `${common.tracks(count)} medidas: volumen, tempo, energía`,
    none: "Aún no se ha medido nada",
    erased: "Mediciones borradas: las pistas se medirán de nuevo al reproducirse",
  },
  lyrics: {
    name: "Letras",
    some: (found: number, asked: number) =>
      `Se encontraron ${countIn("es", found)} de ${countIn("es", asked)} buscadas`,
    none: "Aún no se ha buscado ninguna",
    erased: "Letras borradas: se volverán a buscar cuando las abras",
  },
  diary: {
    name: "Diario",
    some: (plays: number) =>
      `${common.plays(plays)} · cuánto tiempo guardarlo y cómo borrarlo, justo debajo`,
    unreadable: "No se puede leer el diario",
  },
  folder: {
    name: "Carpeta de la app",
    show: "Mostrar",
  },
};
