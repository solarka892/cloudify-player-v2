import type { Words } from "@/i18n";
import { common } from "@/i18n/de/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

export const local: Words["local"] = {
  ownFile: "Meine Datei",
  title: "Meine Dateien",
  lead: "Musik von diesem Computer. Wird nirgends hochgeladen – spielt wie jeder andere Titel.",
  shuffle: "Meine Dateien mischen",
  find: "In meinen Dateien suchen",
  addFiles: "Dateien hinzufügen …",
  addFolder: "Ordner hinzufügen …",
  hint: "oder ziehe Dateien ins Fenster · mp3, m4a, flac, wav, ogg",
  drop: "Loslassen, dann erscheint die Musik hier",
  empty:
    "Musik von diesem Computer kommt hierher: Füge Dateien oder einen Ordner hinzu oder ziehe sie einfach ins Fenster. Sie spielen wie jeder andere Titel und werden nirgends hochgeladen.",
  copy: {
    label: "Eine Kopie in Cloudify behalten",
    on: "Die Datei wird in den Ordner der App kopiert und spielt weiter, auch wenn das Original verschoben oder gelöscht wird",
    off: "Cloudify merkt sich nur, wo die Datei liegt: Wird sie verschoben, spielt sie nicht mehr",
  },
  room: (count: number, copies: number, size: string) =>
    copies > 0
      ? `${common.tracks(count)} · ${countIn("de", copies)} ${enPlural(copies, ["Kopie", "Kopien"])} in Cloudify – ${size}`
      : common.tracks(count),
  view: {
    label: "Anzeigen als",
    all: "Alle",
    liked: "Geliked",
    albums: "Alben",
    artists: "Künstler",
  },
  noLiked:
    "Noch keine gelikten eigenen Dateien: Drücke im Player auf das Herz – der Like wird in Cloudify gespeichert.",
  noAlbum: "Kein Album",
  dialog: { folder: "Musikordner", files: "Musik von diesem Computer", filter: "Musik" },
  added: (added: number, already: number, unreadable: number, uncopied = 0) => {
    const parts = [
      added > 0 ? `${common.tracks(added)} hinzugefügt` : null,
      already > 0
        ? `${countIn("de", already)} ${enPlural(already, ["war", "waren"])} schon da`
        : null,
      unreadable > 0
        ? `${countIn("de", unreadable)} ließ${unreadable === 1 ? "" : "en"} sich nicht als Musik lesen`
        : null,
      uncopied > 0
        ? `${countIn("de", uncopied)} ließ${uncopied === 1 ? "" : "en"} sich nicht kopieren – der Ort wurde gemerkt`
        : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(" · ") : "Keine Musik in dem, was du gewählt hast";
  },
  failed: "Die Dateien wurden nicht hinzugefügt: Der Ordner der App hat sich nicht geöffnet",
  edit: {
    menu: "Bearbeiten …",
    title: "Titel bearbeiten",
    fields: {
      title: "Titel",
      artist: "Künstler",
      album: "Album",
      year: "Jahr",
      genre: "Genre",
    },
    yearBad: "Ein Jahr hat vier Ziffern",
    cover: "Cover",
    noCover: "Kein Cover",
    chooseCover: "Ein Bild wählen …",
    fromFile: "Aus der Datei",
    removeCover: "Entfernen",
    coverDialog: "Cover für den Titel",
    coverFilter: "Bilder",
    coverWill: {
      image: "Neues Bild",
      cropped: "Neues Bild, zugeschnitten",
      fromFile: "Nimmt das Cover aus der Datei selbst",
      remove: "Kein Cover",
    },
    cropCover: "Zuschneiden",
    crop: {
      title: "Das Cover zuschneiden",
      hint: "Ziehe das Bild, scrolle zum Vergrößern oder Verkleinern",
      zoom: "Zoom",
      zoomAt: (zoom: number) => `${zoom.toFixed(1).replace(".", ",")}×`,
      turn: "Drehen",
      flip: "Spiegeln",
      reset: "Von vorn",
      apply: "Fertig",
      cancel: "Zurück",
      unreadable: "Dieses Bild ließ sich nicht öffnen",
      failed: "Das Bild konnte nicht erstellt werden",
    },
    sound: {
      title: "Klang",
      hint: "Es ändert sich nur, wie der Titel in Cloudify spielt – die Datei selbst bleibt, wie sie ist",
      loading: "Die Wellenform wird gezeichnet …",
      noWave: "Die Wellenform ließ sich nicht zeichnen – du kannst die Zeiten eintippen",
      start: "Anfang",
      end: "Ende",
      timeHint: "Minuten:Sekunden, zum Beispiel 1:05.3",
      badTime: "Schreibe die Zeit so: 1:05.3",
      listenStart: "Den Anfang anhören",
      listenEnd: "Das Ende anhören",
      stop: "Stopp",
      plays: (length: string) => `Spielt ${length}`,
      fadeIn: "Einblenden",
      fadeOut: "Ausblenden",
      off: "aus",
      seconds: (seconds: number) =>
        seconds === 0 ? "aus" : `${seconds.toFixed(1).replace(".", ",")} s`,
      gain: "Lautstärke",
      quieter: "Leiser",
      louder: "Lauter",
      db: (db: number) =>
        db === 0
          ? "wie in der Datei"
          : `${db > 0 ? "+" : "−"}${Math.abs(db).toFixed(1).replace(".", ",")} dB`,
      normalize: "Normalisieren",
      normalizeHint: "Der lauteste Moment geht fast bis an die Grenze, ohne Verzerrung",
      measuring: "Lautstärke wird gemessen …",
      reset: "Wie in der Datei",
    },
    writeTags: "Auch in die Datei schreiben",
    writeHint: "Nur in die Kopie von Cloudify – dein Original wird nicht verändert",
    notWritable: (format: string) =>
      `In ${format.toUpperCase()} lässt sich noch nicht schreiben – die Änderungen bleiben in Cloudify`,
    remembered:
      "Das ist deine eigene Datei, keine Kopie: Die Änderungen bleiben nur in Cloudify, und die Datei wird nicht verändert",
    copiedFrom: (path: string) => `Kopie in Cloudify · von ${path}`,
    lies: (path: string) => `Liegt hier: ${path}`,
    missing: "Die Datei ist nicht mehr da",
    save: "Speichern",
    cancel: "Abbrechen",
    saved: (title: string, written: boolean) =>
      written ? `„${title}“ gespeichert – auch in der Datei` : `„${title}“ gespeichert`,
    noCoverInFile: "Die Datei selbst hat kein Cover – der Titel bleibt ohne",
    badPicture: "Dieses Bild geht nicht: Es muss ein JPG oder PNG bis 20 MB sein",
    failed: "Nicht gespeichert: Der Ordner der App hat sich nicht geöffnet",
    unreadable: "Diese Datei ließ sich nicht öffnen",
  },
};
