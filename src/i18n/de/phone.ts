import { common } from "@/i18n/de/common";
import { countIn } from "@/i18n/numbers";
import type { PhoneWords } from "@/i18n/phone";
import { enPlural } from "@/i18n/plural";

export const phone: PhoneWords = {
  session: {
    pitch:
      "Deine Likes, deine Playlists und ein Mix aus dem, was du hörst – in einer eigenen App, ohne Werbung.",
  },
  ui: {
    errors: {
      storage: "Die Tagebuch-Datei auf diesem Gerät lässt sich nicht öffnen oder beschreiben.",
    },
  },
  problems: {
    details: { storage: "Nicht die Schuld von SoundCloud: eine Datei auf diesem Gerät" },
    wholeApp: {
      text: "In Cloudify ist etwas komplett abgestürzt. Starte die App neu: Du bleibst angemeldet, und die Musik läuft genau dort weiter, wo sie war.",
      restart: "Neu starten",
    },
  },
  storage: {
    local: (total: string | null) =>
      `All das bleibt auf diesem Gerät und geht nur in deine Cloud, wenn Sync an ist${total ? ` · insgesamt ${total}` : ""}.`,
  },
  sync: {
    disconnectAsk:
      "Trennen? Alles auf diesem Gerät bleibt, wie es ist, ebenso der Cloud-Ordner. Verbinde dich später wieder, um weiterzumachen.",
    disconnected: "Sync ist aus – alles auf diesem Gerät bleibt erhalten",
    settingsHint:
      "Design, Sprache, Klang und Equalizer, die Auswahl, echte Namen und der Rest dieser Seite. Jedes Gerät behält seine eigene Lautstärke.",
    laterHint:
      "Eine Liste pro Konto; wird sie auf einem Gerät geändert, gilt das auch auf den anderen.",
    filesHint:
      "Dateien, von denen Cloudify eine Kopie behält: das Audio, das Cover, Titel und andere Änderungen, wie sie klingen. Dateien, die an ihrem Ort bleiben, bleiben auf diesem Gerät.",
    diaryHint:
      "Jedes Gerät ergänzt seine eigene Datei, die anderen übernehmen sie, ohne eine Wiedergabe doppelt zu zählen. Auf einem gelöscht, auf allen gelöscht.",
    privacy:
      "Deine SoundCloud-Anmeldung und dein KI-Schlüssel gehen nie in die Cloud – sie liegen nur im sicheren Speicher dieses Geräts.",
    devices: "Geräte",
    others: "Andere Geräte",
    thisDevice: "Dieses Gerät",
    noOthers:
      "Noch keine anderen Geräte – verbinde Cloudify auf einem anderen mit derselben Cloud.",
    reload: "Einstellungen kamen von einem anderen Gerät",
  },
  settings: {
    lead: "Wie Cloudify aussieht, klingt und was es behält. Alles ändert sich sofort und wird auf diesem Gerät gespeichert.",
    sections: { app: "App" },
    look: {
      motionHint:
        "Fenster erscheinen, ohne hereinzufliegen, Cover gleiten nicht, das Licht steht still. „System“ folgt der eigenen Einstellung des Handys.",
      motionSystemOn: "Das Handy selbst bittet gerade um weniger Bewegung.",
    },
    storage: {
      here: "Auf diesem Gerät",
      whereToText:
        "Nur zu SoundCloud, zu LRCLIB für Songtexte und – wenn du sie selbst einschaltest – zu Open-Meteo für das Wetter und zu iTunes, Deezer und MusicBrainz für die Originale von Re-Uploads. Die App hat keinen eigenen Server; nichts wird an den Entwickler gesendet. Ist Sync an, gehen Einstellungen, deine Dateien und das Tagebuch auch in die Cloud, die du gewählt hast. Last.fm — nur, wenn du es selbst verbunden hast. Über deinen eigenen Proxy nur für einen nach Land gesperrten Titel und nur, wenn du ihn angegeben und eingeschaltet hast.",
    },
  },
  downloads: {
    never: { local: "Das ist deine eigene Datei: Sie ist schon auf diesem Gerät" },
    view: {
      savedCount: (n: number, size: string) =>
        `${common.tracks(n)} · ${size} · nur auf diesem Gerät`,
    },
  },
  library: {
    menu: {
      removedOwn: (title: string) =>
        `„${title}“ aus „Meine Dateien“ entfernt – die Datei selbst bleibt unberührt`,
    },
  },
  later: {
    notSaved: "„Später hören“ wurde nicht gespeichert: Auf diesem Gerät ist kein Platz dafür",
    empty:
      "Titel, die du beiseitelegst, erscheinen hier: „…“ bei einem beliebigen Titel → Später hören. Die Liste wird auf diesem Gerät gespeichert – und in deiner Cloud, wenn Sync an ist.",
  },
  local: {
    lead: "Musik von diesem Gerät. Wird nirgends hochgeladen – spielt wie jeder andere Titel.",
    hint: "mp3, m4a, flac, wav, ogg",
    empty:
      "Musik von diesem Gerät kommt hierher: Tippe auf „Dateien hinzufügen …“ und wähle deine Songs. Sie spielen wie jeder andere Titel und werden nirgends hochgeladen.",
  },
  playlists: {
    ownFiles: {
      notSaved:
        "Eigene Dateien in der Playlist wurden nicht gespeichert: Auf diesem Gerät ist kein Platz",
      onlyHere: "Eigene Dateien in einer Playlist erscheinen nur in Cloudify auf diesem Gerät",
    },
  },
  diary: {
    onlyHere: "Nur auf diesem Gerät",
    empty: {
      text: "Das Tagebuch schreibt sich ab dem ersten Ton von selbst: Jede Zeile ist die Uhrzeit, der Titel, woher er kam und wie er endete. Nacht, Morgen, Nachmittag und Abend sortieren sich von allein. Alles bleibt auf diesem Gerät.",
    },
    keepText:
      "Das Tagebuch bleibt auf diesem Gerät und wird nirgends hingeschickt. Alles, was älter ist als die gewählte Zeit, wird von selbst gelöscht.",
  },
  track: {
    original: { hint: "Die eigene Datei des Künstlers, unverändert – in deinen Downloads-Ordner" },
  },
  ai: {
    settings: {
      kept: (n: number) =>
        `${countIn("de", n)} KI-${enPlural(n, ["Antwort", "Antworten"])} auf diesem Gerät gespeichert.`,
    },
    reasons: { storage: "Auf dieses Gerät ließ sich nicht schreiben." },
  },
  connect: {
    lastfm: {
      keysSaved:
        "Schlüssel und Secret liegen im sicheren Speicher des Systems. In die App kommen sie nie zurück.",
    },
    proxy: {
      addressSaved: (shown: string) =>
        `Gespeichert: ${shown}. Benutzername und Passwort, falls vorhanden, liegen im sicheren Speicher und kommen nie in die App zurück.`,
    },
  },
};
