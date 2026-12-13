import type { Words } from "@/i18n";
import { enPlural } from "@/i18n/plural";

export const sync: Words["sync"] = {
  title: "Sync",
  where: "Über welche Cloud",
  whereLead:
    "Cloudify meldet sich nie bei einer Cloud an und fragt nie nach Passwörtern: Es legt seine Dateien in einen Ordner, den die App der Cloud ohnehin synchronisiert, und diese App bringt sie auf deine anderen Computer.",
  phoneLead:
    "Das Handy meldet sich bei deinem Google Drive an und hält den Ordner „Cloudify“ in „Meine Ablage“ abgeglichen. Wähle am Computer unter Sync Google Drive – dann sieht das Handy dasselbe.",
  phoneFolder: "der Ordner „Cloudify“ in „Meine Ablage“",
  directName: "Google Drive ohne App",
  directHint:
    "Cloudify geht selbst in dein Google Drive, wie das Handy – die Google-Drive-App ist nicht nötig. Dafür brauchst du einen eigenen Google-Schlüssel: Schalte auf console.cloud.google.com die Google Drive API ein, lege einen OAuth-Client vom Typ „Desktop-App“ an und trage dich als Testnutzer ein. Füge hier seine ID und sein Secret ein – sie landen im Schlüsselbund des Systems.",
  directReady:
    "Der Schlüssel ist gespeichert. „Verbinden“ öffnet Google im Browser – erlaube den Zugriff, dann wird der Ordner „Cloudify“ in „Meine Ablage“ synchronisiert.",
  clientId: "Client-ID",
  clientSecret: "Client-Secret",
  saveClient: "Speichern",
  forgetClient: "Schlüssel vergessen",
  waitingBrowser: "Warte auf den Browser …",
  directFolder: "der Ordner „Cloudify“ in „Meine Ablage“",
  connect: "Verbinden",
  connecting: "Verbinde …",
  notInstalled: (name: string) =>
    `Auf diesem Computer nicht installiert. Installiere die App ${name} und melde dich an – die Cloud erscheint dann hier.`,
  otherFolder: "Anderer Ordner …",
  otherFolderHint:
    "Jeder Ordner, den etwas synchron hält: Nextcloud, Syncthing, ein Netzlaufwerk. Darin entsteht ein Ordner „Cloudify“.",
  pickTitle: "Ein Ordner, den eine Cloud synchron hält",
  connectedTo: (name: string) => `Verbunden: ${name}`,
  ownFolder: "eigener Ordner",
  syncedAgo: (ago: string) => `Synchronisiert ${ago}`,
  never: "Noch nicht synchronisiert",
  running: "Synchronisiere …",
  progress: (part: string, done: number, total: number) =>
    total > 1 ? `Synchronisiere ${part}: ${done} von ${total}` : `Synchronisiere ${part}`,
  unreachable:
    "Der Ordner ist nicht da – die Cloud wurde abgemeldet oder das Laufwerk ist abgesteckt. Alles geht weiter, sobald er wieder da ist.",
  waiting: (count: number) =>
    `${count} ${enPlural(count, ["Datei", "Dateien"])} noch nicht von der Cloud heruntergeladen – sie folgen`,
  now: "Jetzt synchronisieren",
  show: "Ordner zeigen",
  disconnect: "Trennen",
  disconnectAsk:
    "Trennen? Alles auf diesem Computer bleibt, wie es ist, ebenso der Cloud-Ordner. Verbinde dich später wieder, um weiterzumachen.",
  dontDisconnect: "Weiter synchronisieren",
  disconnected: "Sync ist aus – alles auf diesem Computer bleibt erhalten",
  connected: (name: string) => `Verbunden: ${name}. Synchronisiere …`,
  what: "Was synchronisiert wird",
  parts: {
    folder: "Ordner",
    settings: "Einstellungen",
    later: "Später hören",
    files: "meine Dateien",
    diary: "Tagebuch",
  },
  settingsRow: "Einstellungen",
  settingsHint:
    "Design, Sprache, Klang und Equalizer, die Auswahl, echte Namen und der Rest dieser Seite. Jeder Computer behält seine eigene Lautstärke.",
  laterRow: "Später hören",
  laterHint:
    "Eine Liste pro Konto; wird sie auf einem Computer geändert, gilt das auch auf den anderen.",
  filesRow: "Meine Dateien",
  filesHint:
    "Dateien, von denen Cloudify eine Kopie behält: das Audio, das Cover, Titel und andere Änderungen, wie sie klingen. Dateien, die an ihrem Ort bleiben, bleiben auf diesem Computer.",
  diaryRow: "Tagebuch",
  diaryHint:
    "Jeder Computer ergänzt seine eigene Datei, die anderen übernehmen sie, ohne eine Wiedergabe doppelt zu zählen. Auf einem gelöscht, auf allen gelöscht.",
  privacyTitle: "Was nie weggeht",
  privacy:
    "Deine SoundCloud-Anmeldung und dein KI-Schlüssel gehen nie in die Cloud – sie liegen nur im Schlüsselbund dieses Computers.",
  devices: "Computer",
  others: "Andere Computer",
  thisDevice: "Dieser Computer",
  otherDevice: (ago: string) => `Synchronisiert ${ago}`,
  noOthers:
    "Noch keine anderen Computer – verbinde Cloudify auf einem anderen mit demselben Ordner.",
  reload: "Einstellungen kamen von einem anderen Computer",
  reloadNow: "Anwenden",
  problem: {
    title: "Sync hat nicht geklappt",
    short: "Sync",
    text: (parts: string, why: string) => `Nicht synchronisiert: ${parts}. ${why}`,
    connect: "Der Ordner konnte nicht verbunden werden",
  },
};
