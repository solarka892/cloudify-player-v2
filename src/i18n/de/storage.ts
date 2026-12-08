import type { Words } from "@/i18n";
import { common } from "@/i18n/de/common";
import { countIn } from "@/i18n/numbers";

export const storage: Words["storage"] = {
  local: (total: string | null) =>
    `All das bleibt auf diesem Computer und geht nur in deinen Cloud-Ordner, wenn Sync an ist${total ? ` · insgesamt ${total}` : ""}.`,
  unreadable: "Der Speicher hat sich nicht geöffnet – die App konnte ihren Ordner nicht lesen.",
  erase: "Löschen",
  eraseFailed: "Löschen nicht möglich: Der Ordner der App hat sich nicht geöffnet",
  downloads: {
    name: "Heruntergeladene Titel",
    some: (count: number, size: string) => `${common.tracks(count)} · ${size}`,
    none: "Noch nichts heruntergeladen",
    deleteAll: "Alle löschen",
  },
  files: {
    name: "Meine Dateien",
    some: (count: number, copies: number, size: string) =>
      copies > 0
        ? `${common.tracks(count)} · bei ${countIn("de", copies)} gibt es eine Kopie in Cloudify – ${size}`
        : `${common.tracks(count)} · die Dateien selbst bleiben, wo sie waren`,
    none: "Noch keine eigenen Dateien",
  },
  mirror: {
    name: "Offline-Bibliothek",
    some: (size: string) =>
      `Likes, Playlists und Gefolgte – ${size}; wird aktuell gehalten, wenn du online bist`,
    none: "Wird gespeichert, sobald die Bibliothek vollständig geladen ist",
    erased: "Gespeicherte Bibliothek gelöscht – sie wird wieder geladen, wenn du online bist",
  },
  sounds: {
    name: "Wie die Titel klingen",
    some: (count: number) => `Gemessen: ${common.tracks(count)}: Lautstärke, Tempo, Energie`,
    none: "Noch nichts gemessen",
    erased: "Messungen gelöscht – Titel werden beim Abspielen erneut gemessen",
  },
  lyrics: {
    name: "Songtexte",
    some: (found: number, asked: number) =>
      `${countIn("de", found)} von ${countIn("de", asked)} gesuchten gefunden`,
    none: "Noch nichts gesucht",
    erased: "Songtexte gelöscht – sie werden beim Öffnen wieder gesucht",
  },
  diary: {
    name: "Tagebuch",
    some: (plays: number) =>
      `${common.plays(plays)} · wie lange es aufbewahrt wird und das Löschen – gleich darunter`,
    unreadable: "Das Tagebuch lässt sich nicht lesen",
  },
  folder: {
    name: "App-Ordner",
    show: "Anzeigen",
  },
};
