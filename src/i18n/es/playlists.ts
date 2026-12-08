import type { Words } from "@/i18n";

export const playlists: Words["playlists"] = {
  form: {
    name: "Nombre",
    nameLabel: "Nombre de la lista",
    who: "Quién ve la lista",
    everyone: "Todos",
    onlyMe: "Solo yo",
    create: "Crear",
    createAndAdd: "Crear y añadir",
  },
  newPlaylist: {
    title: "Lista nueva",
    text: "Aparecerá en tu perfil de SoundCloud y aquí.",
    withTrack: (title: string) => `Con «${title}» dentro.`,
  },
  addTo: {
    title: "Añadir a una lista",
    newOne: "Lista nueva…",
    find: "Buscar una lista",
    loading: "Cargando tus listas…",
    none: "Aún no tienes listas: crea la primera.",
  },
  rename: { title: "Cambiar nombre", save: "Guardar" },
  remove: {
    title: "Eliminar lista",
    ask: (title: string) => `¿Eliminar «${title}»?`,
    text: "Desaparecerá aquí y en SoundCloud, y no podrás recuperarla. Las pistas se quedan donde están.",
    confirm: "Eliminar",
  },
  tracks: {
    remove: "Quitar de la lista",
    removeOne: (title: string) => `Quitar «${title}» de la lista`,
    removed: (track: string, playlist: string) => `«${track}» se quitó de «${playlist}»`,
    removedShort: (track: string) => `«${track}» se quitó`,
    undo: "Deshacer",
    arrange: "Cambiar el orden",
    arranged: "Listo",
    list: (title: string) => `Pistas de «${title}» en orden`,
    drag: "Arrastra para mover",
    hint: "Arrastra una pista por el tirador de la izquierda, o selecciónala y pulsa Alt + ↑ / ↓. El orden se guarda solo en SoundCloud.",
  },
  ownFiles: {
    notSaved: "Los archivos propios de la lista no se guardaron: no hay espacio en este equipo",
    onlyHere: "Los archivos propios de una lista solo se ven en Cloudify, en este equipo",
  },
  done: {
    made: (title: string) => `La lista «${title}» está lista`,
    madeWith: (title: string, track: string) =>
      `La lista «${title}» está lista, con «${track}» dentro`,
    added: (track: string, playlist: string) => `«${track}» se añadió a «${playlist}»`,
    already: (track: string, playlist: string) => `«${track}» ya está en «${playlist}»`,
    renamed: (title: string) => `Ahora se llama «${title}»`,
    deleted: (title: string) => `«${title}» eliminada`,
  },
  failed: {
    create: {
      title: "La lista no se creó",
      what: (title: string) => `«${title}» no apareció.`,
    },
    add: {
      title: "La pista no se añadió",
      what: (track: string, playlist: string) => `«${track}» no llegó a «${playlist}».`,
    },
    rename: {
      title: "El nombre no cambió",
      what: (title: string) => `«${title}» se quedó como estaba.`,
    },
    remove: {
      title: "La lista no se eliminó",
      what: (title: string) => `«${title}» sigue ahí.`,
    },
    takeOut: {
      title: "La pista no se quitó",
      what: (track: string, playlist: string) => `«${track}» sigue en «${playlist}».`,
    },
    order: {
      title: "El orden no se guardó",
      what: (title: string) => `«${title}» conservó su orden anterior.`,
    },
  },
};
