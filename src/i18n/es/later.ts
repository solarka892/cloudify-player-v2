import type { Words } from "@/i18n";

export const later: Words["later"] = {
  add: "Escuchar más tarde",
  remove: "Quitar de Escuchar más tarde",
  added: (title: string) => `«${title}» está en Escuchar más tarde`,
  already: (title: string) => `«${title}» ya está en Escuchar más tarde`,
  removed: (title: string) => `«${title}» se quitó de Escuchar más tarde`,
  undo: "Deshacer",
  notSaved: "No se guardó Escuchar más tarde: no hay espacio en este equipo",
  shuffle: "Aleatorio de Más tarde",
  find: "Buscar en Escuchar más tarde",
  title: "Escuchar más tarde",
  empty:
    "Las pistas que apartes aparecen aquí: «…» en cualquier pista → Escuchar más tarde. La lista se guarda en este equipo, y en tu nube si la sincronización está activada.",
};
