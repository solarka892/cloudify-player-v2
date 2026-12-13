import type { Words } from "@/i18n";
import { common } from "@/i18n/de/common";
import { countIn } from "@/i18n/numbers";

const tracksDe = common.tracks;

export const downloads: Words["downloads"] = {
  reasons: {
    goPlus:
      "Go+ lässt sich nicht herunterladen: Ohne Abo sind es 30 Sekunden, und mit Abo würde die Datei das Abo überdauern",
    encrypted:
      "SoundCloud gibt diesen Titel nur verschlüsselt heraus, deshalb lässt er sich nicht speichern",
    network: "Verbindung verloren: Der Download geht von selbst weiter, sobald sie wieder da ist",
    notAvailable: "SoundCloud gibt diesen Titel hier nicht heraus",
    refused: "SoundCloud hat den Download dieses Titels nicht erlaubt",
    notFound: "Der Titel ist nicht mehr auf SoundCloud",
    rateLimited: "SoundCloud bittet zu warten: Versuche es etwas später noch einmal",
    expired: "Die Anmeldung ist abgelaufen: Melde dich neu an, dann geht der Download weiter",
    storage: "Die Datei konnte nicht geschrieben werden: Vielleicht ist die Festplatte voll",
    decode: "SoundCloud hat den Klang in einem unbekannten Format geschickt",
    failed: "Der Download ist fehlgeschlagen",
  },
  says: {
    alreadySaved: "Schon heruntergeladen",
    alreadyComing: "Wird schon heruntergeladen",
    allSaved: "Alles ist schon heruntergeladen",
    allSavedOrComing: "Alles ist schon heruntergeladen oder unterwegs",
    refusedOne: (title: string, why: string) => `„${title}“ – ${why}`,
    savingOne: (title: string) => `„${title}“ wird heruntergeladen`,
    saving: (n: number, what?: string) => `Herunterladen: ${tracksDe(n)}${what ? ` ${what}` : ""}`,
    refused: (n: number) => `${tracksDe(n)} lassen sich nicht herunterladen (Go+ oder gesperrt)`,
    deletedOne: (title: string) => `Aus den Downloads gelöscht: „${title}“`,
    deleted: (n: number) => `Aus den Downloads gelöscht: ${tracksDe(n)}`,
    deletedShort: "Aus den Downloads gelöscht",
  },
  failed: {
    save: "Download nicht möglich",
    pause: "Der Download wurde nicht pausiert",
    resume: "Der Download wurde nicht fortgesetzt",
    pauseAll: "Die Downloads wurden nicht pausiert",
    resumeAll: "Die Downloads wurden nicht fortgesetzt",
    cancel: "Der Download wurde nicht abgebrochen",
    delete: "Die heruntergeladenen Kopien wurden nicht gelöscht",
    open: "Die Downloads haben sich nicht geöffnet",
  },
  folderClosed: "der Download-Ordner hat sich nicht geöffnet.",
  notSaved: {
    title: (n: number) =>
      n > 1
        ? `${tracksDe(n)} wurden nicht heruntergeladen`
        : "Ein Titel wurde nicht heruntergeladen",
    text: (title: string, why: string) =>
      `„${title}“: ${why}. Den Grund für jeden Titel findest du unter „Downloads“.`,
    short: "Nicht heruntergeladen",
  },
  never: {
    local: "Das ist deine eigene Datei: Sie ist schon auf diesem Computer",
    goPlus: "Go+ lässt sich nicht herunterladen",
    unplayable: "Dieser Titel lässt sich hier nicht abspielen, deshalb auch nicht herunterladen",
  },
  button: {
    none: "Herunterladen: Er spielt dann auch ohne Internet",
    queued: "Wartet, bis er dran ist: Drücken zum Pausieren",
    running: (percent: number) => `Wird heruntergeladen · ${percent} %: Drücken zum Pausieren`,
    paused: (percent: number) => `Pausiert · ${percent} %: Drücken zum Fortsetzen`,
    retry: (why: string) => `${why}. Drücken, um es noch einmal zu versuchen`,
    saved: "Heruntergeladen: spielt ohne Internet. Drücken, um die Kopie zu löschen",
  },
  list: {
    loading: "Die Liste wird noch geladen",
    nothing:
      "Hier gibt es nichts herunterzuladen: nur Go+ oder Titel, die sich hier nicht abspielen lassen",
    all: "Alles heruntergeladen: spielt ohne Internet. Drücken, um die Kopien zu löschen",
    some: (have: number, of: number) =>
      `${countIn("de", have)} von ${countIn("de", of)} heruntergeladen: den Rest herunterladen`,
    cancel: (left: number) =>
      `Download abbrechen: ${countIn("de", left)} noch nicht geladen. Was schon da ist, bleibt`,
  },
  view: {
    running: (percent: number) => `Wird heruntergeladen · ${percent} %`,
    queued: "Wartet",
    paused: (percent: number) => `Pausiert · ${percent} %`,
    cancel: "Download abbrechen",
    cancelOne: (title: string) => `Download abbrechen: ${title}`,
    shuffleFound: "Ergebnisse mischen",
    shuffle: "Downloads mischen",
    find: "In Downloads suchen",
    going: "Wird heruntergeladen",
    pauseAll: "Alle pausieren",
    resumeAll: "Alle fortsetzen",
    more: (n: number) => `und ${countIn("de", n)} weitere in der Warteschlange`,
    saved: "Heruntergeladen",
    found: (n: number) => `${countIn("de", n)} gefunden`,
    savedCount: (n: number, size: string) => `${tracksDe(n)} · ${size} · nur auf diesem Computer`,
    deleteAll: "Alle Kopien löschen",
    empty:
      "Was du herunterlädst, erscheint hier: Drücke ↓ bei einem Titel oder „Herunterladen“ bei einer Playlist, dann spielt es ohne Internet.",
    wall: "Downloads",
  },
};
