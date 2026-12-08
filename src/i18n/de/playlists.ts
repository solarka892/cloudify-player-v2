import type { Words } from "@/i18n";

export const playlists: Words["playlists"] = {
  form: {
    name: "Name",
    nameLabel: "Name der Playlist",
    who: "Wer die Playlist sieht",
    everyone: "Alle",
    onlyMe: "Nur ich",
    create: "Erstellen",
    createAndAdd: "Erstellen und hinzufügen",
  },
  newPlaylist: {
    title: "Neue Playlist",
    text: "Sie erscheint in deinem SoundCloud-Profil und hier.",
    withTrack: (title: string) => `Mit „${title}“ darin.`,
  },
  addTo: {
    title: "Zur Playlist hinzufügen",
    newOne: "Neue Playlist …",
    find: "Playlist suchen",
    loading: "Deine Playlists werden geladen …",
    none: "Du hast noch keine Playlists – erstelle die erste.",
  },
  rename: { title: "Umbenennen", save: "Speichern" },
  remove: {
    title: "Playlist löschen",
    ask: (title: string) => `„${title}“ löschen?`,
    text: "Sie ist dann hier und auf SoundCloud weg, und du kannst sie nicht zurückholen. Die Titel selbst bleiben, wo sie sind.",
    confirm: "Löschen",
  },
  tracks: {
    remove: "Aus der Playlist entfernen",
    removeOne: (title: string) => `„${title}“ aus der Playlist entfernen`,
    removed: (track: string, playlist: string) => `„${track}“ aus „${playlist}“ entfernt`,
    removedShort: (track: string) => `„${track}“ entfernt`,
    undo: "Rückgängig",
    arrange: "Reihenfolge ändern",
    arranged: "Fertig",
    list: (title: string) => `Titel von „${title}“ in Reihenfolge`,
    drag: "Zum Verschieben ziehen",
    hint: "Ziehe einen Titel am Griff links, oder wähle ihn aus und drücke Alt + ↑ / ↓. Die Reihenfolge wird von selbst auf SoundCloud gespeichert.",
  },
  ownFiles: {
    notSaved:
      "Eigene Dateien in der Playlist wurden nicht gespeichert: Auf diesem Computer ist kein Platz",
    onlyHere: "Eigene Dateien in einer Playlist erscheinen nur in Cloudify auf diesem Computer",
  },
  done: {
    made: (title: string) => `Playlist „${title}“ ist fertig`,
    madeWith: (title: string, track: string) =>
      `Playlist „${title}“ ist fertig, mit „${track}“ darin`,
    added: (track: string, playlist: string) => `„${track}“ zu „${playlist}“ hinzugefügt`,
    already: (track: string, playlist: string) => `„${track}“ ist schon in „${playlist}“`,
    renamed: (title: string) => `Sie heißt jetzt „${title}“`,
    deleted: (title: string) => `„${title}“ gelöscht`,
  },
  failed: {
    create: {
      title: "Playlist wurde nicht erstellt",
      what: (title: string) => `„${title}“ ist nicht entstanden.`,
    },
    add: {
      title: "Titel wurde nicht hinzugefügt",
      what: (track: string, playlist: string) => `„${track}“ ist nicht in „${playlist}“ gelandet.`,
    },
    rename: {
      title: "Der Name hat sich nicht geändert",
      what: (title: string) => `„${title}“ ist geblieben, wie sie war.`,
    },
    remove: {
      title: "Playlist wurde nicht gelöscht",
      what: (title: string) => `„${title}“ ist noch da.`,
    },
    takeOut: {
      title: "Titel wurde nicht entfernt",
      what: (track: string, playlist: string) => `„${track}“ ist weiterhin in „${playlist}“.`,
    },
    order: {
      title: "Reihenfolge wurde nicht gespeichert",
      what: (title: string) => `„${title}“ hat ihre alte Reihenfolge behalten.`,
    },
  },
};
