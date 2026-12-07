import type { Words } from "@/i18n";
import { enPlural } from "@/i18n/plural";

/** "1,2 Mio. Wiedergaben", "34 Tsd. Likes", "1 Kommentar". */
const deCounted =
  (forms: readonly [string, string]) =>
  (n: number, shown: string): string =>
    `${shown} ${n >= 1000 ? forms[1] : enPlural(n, forms)}`;

export const track: Words["track"] = {
  stats: {
    plays: deCounted(["Wiedergabe", "Wiedergaben"]),
    likes: deCounted(["Like", "Likes"]),
    reposts: deCounted(["Repost", "Reposts"]),
    comments: deCounted(["Kommentar", "Kommentare"]),
  },
  onSoundCloud: "Ein Titel auf SoundCloud",
  uploadedAs: (title: string) => `Hochgeladen als „${title}“`,
  shownAsUploaded: "So angezeigt, wie hochgeladen",
  foundOriginal: (artist: string, title: string, album: string | null) =>
    `Original: ${artist} – ${title}${album ? ` · ${album}` : ""}`,
  originalFrom: (source: string) => `von ${source}`,
  originalCover: "Cover des Originals",
  ownCover: "Cover des Uploads",
  showUploaded: "wie hochgeladen anzeigen",
  showReal: "den echten Namen anzeigen",
  play: "Abspielen",
  pause: "Pause",
  like: "Liken",
  unlike: "Like entfernen",
  repost: "Reposten",
  unrepost: "Repost entfernen",
  radio: "Titel-Radio",
  copyLink: "Link kopieren",
  original: {
    button: "Original herunterladen",
    hint: "Die eigene Datei des Künstlers, unverändert – in deinen Downloads-Ordner",
    saving: (title: string) => `Das Original von „${title}“ wird heruntergeladen …`,
    saved: (name: string) => `Das Original liegt in den Downloads: ${name}`,
    show: "Anzeigen",
    failed: (title: string, why: string) =>
      `Das Original von „${title}“ wurde nicht heruntergeladen: ${why}`,
  },
  linkCopied: "Titel-Link kopiert",
  linkFailed: "Der Link ließ sich nicht kopieren",
  station: (title: string) => `„${title}“ und Ähnliches`,
  cantPlay: (title: string, why: string | null) =>
    `„${title}“ lässt sich hier nicht abspielen${why ? `: ${why}` : ""}`,
  wave: "Wellenform",
  about: "Über den Titel",
  showAll: "Alles anzeigen",
  showLess: "Weniger anzeigen",
  tags: "Tags",
  related: "Ähnliche Titel",
  relatedName: "Ähnliche Titel",
  noRelated: "SoundCloud hat nichts Ähnliches gefunden.",
  relatedTo: (title: string) => `Ähnlich wie „${title}“`,
  inPlaylists: "In Playlists",
  playlistsName: "Playlists",
  playlistsWith: (title: string) => `Playlists mit „${title}“`,
  likedBy: "Geliked von",
  likersName: "Liker",
  whoLiked: (title: string) => `Wer „${title}“ geliked hat`,
  repostedBy: "Repostet von",
  repostersName: "Reposter",
  whoReposted: (title: string) => `Wer „${title}“ repostet hat`,

  comments: "Kommentare",
  noComments: "Noch keine Kommentare.",
  someone: "Jemand",
  openPerson: (name: string) => `${name} öffnen`,
  playFrom: (at: string) => `Ab ${at} abspielen`,
  at: (at: string) => `bei ${at}`,
  waveComments: "Kommentare auf der Wellenform",
  waveComment: (name: string, at: string, text: string) => `${name} bei ${at}: ${text}`,
  playFromWave: "Ab einem Punkt der Wellenform abspielen",

  write: {
    label: "Dein Kommentar",
    placeholder: "Schreibe einen Kommentar …",
    send: "Senden",
    hint: "Eingabe zum Senden, Shift + Eingabe für eine neue Zeile",
    timedOn: (at: string) =>
      `Der Kommentar landet bei ${at} auf der Wellenform. Drücken, um ihn ohne Zeitpunkt zu lassen`,
    timedOff: (at: string) => `Den Kommentar bei ${at} auf die Wellenform setzen`,
    left: (n: number) => `noch ${n} Zeichen`,
    over: (n: number) => `${n} Zeichen zu viel für SoundCloud`,
    sending: "Wird gesendet …",
  },
  remove: "Löschen",
  removeOne: "Den Kommentar löschen",
  removed: "Kommentar gelöscht",
  undo: "Rückgängig",
  failed: {
    post: {
      title: "Der Kommentar wurde nicht gesendet",
      what: (title: string) =>
        `Dein Kommentar zu „${title}“ ist nicht erschienen; der Text steht wieder im Feld.`,
    },
    remove: {
      title: "Der Kommentar wurde nicht gelöscht",
      what: (title: string) => `Dein Kommentar zu „${title}“ ist geblieben, wo er war.`,
    },
  },
};
