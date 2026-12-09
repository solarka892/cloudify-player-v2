import type { Words } from "@/i18n";
import { common } from "@/i18n/de/common";
import { countIn } from "@/i18n/numbers";

const de = (n: number) => countIn("de", n);

const deTracks = common.tracks;

const DE_MONTHS = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

export const library: Words["library"] = {
  sections: {
    all: "Bibliothek",
    likes: "Likes",
    playlists: "Playlists",
    albums: "Alben",
    reposts: "Reposts",
    followings: "Gefolgt",
    stations: "Sender",
    history: "Verlauf",
    downloads: "Downloads",
    files: "Meine Dateien",
    later: "Später",
  },
  chips: { label: "Bereiche der Bibliothek", all: "Alle" },
  parts: { artist: "Künstlerseite", track: "Titelseite" },
  stage: {
    toStart: "Zum Anfang der Liste",
    toEnd: "Zum Ende der Liste",
    toEndLoading: (done: number, total: number) =>
      `Zum Ende der Liste – ${de(done)} von ${de(total)} geladen`,
    found: (shown: number, total: number) => `${de(shown)} von ${de(total)}`,
    clear: "Leeren",
    noMatch: (query: string) => `Nichts gefunden zu „${query}“. Versuche einen Teil des Wortes.`,
  },
  sort: {
    label: "Reihenfolge",
    options: {
      added: "Wie hinzugefügt",
      oldest: "Älteste zuerst",
      title: "Nach Titel",
      artist: "Nach Künstler",
      duration: "Nach Länge",
      size: "Nach Anzahl der Titel",
      name: "Nach Name",
    },
  },
  shuffle: {
    all: (count: number | null) => (count ? `Alle ${de(count)} mischen` : "Alle mischen"),
    found: "Ergebnisse mischen",
  },
  wall: {
    found: (n: number) => `${de(n)} gefunden`,
    loaded: (done: number, total: number) => `${de(done)} von ${de(total)} geladen`,
  },
  tiles: {
    open: (title: string) => `„${title}“ öffnen`,
    play: (title: string) => `„${title}“ abspielen`,
    radio: (name: string) => `${name}-Radio starten`,
  },
  tile: {
    play: (title: string, playing: boolean, badge: string | null) =>
      `${playing ? "Pause" : "Abspielen"}: ${title}${badge ? `, ${badge}` : ""}`,
    preview: "Go+ · 30 Sek.",
    like: "Liken",
    unlike: "Like entfernen",
    likeTrack: (title: string) => `Liken: ${title}`,
    unlikeTrack: (title: string) => `Like entfernen: ${title}`,
    more: "Mehr",
    moreFor: (title: string) => `Mehr: ${title}`,
    uploadedAs: (shown: string, uploaded: string) => `${shown} · hochgeladen als „${uploaded}“`,
  },
  handle: {
    label: (list: string) => `${list} nach Datum`,
    month: (month: number, year: number) => `${DE_MONTHS[month]} ${year}`,
  },
  menu: {
    label: (title: string) => `Aktionen für ${title}`,
    playNext: "Als Nächstes abspielen",
    removeOwn: "Aus „Meine Dateien“ entfernen",
    removedOwn: (title: string) =>
      `„${title}“ aus „Meine Dateien“ entfernt – deine eigene Datei bleibt unberührt`,
    openTrack: "Titel öffnen",
    addToPlaylist: "Zur Playlist hinzufügen …",
    deleteDownload: "Download löschen",
    pauseRunning: (percent: number) => `Pause · ${percent} % heruntergeladen`,
    pauseQueued: "Pause · in der Warteschlange",
    resume: "Download fortsetzen",
    again: "Nochmal herunterladen",
    download: "Herunterladen",
    cancel: "Download abbrechen",
    asUploaded: "Wie hochgeladen",
    realName: "Echter Name",
    radio: "Titel-Radio",
    fromTrack: "Mix aus diesem Titel",
    fromTrackWait: "Der Mix wird noch zusammengestellt – versuch es gleich noch mal",
    toArtist: "Zum Künstler",
    copied: "Titel-Link kopiert",
  },
  copyLink: "Link kopieren",
  copyFailed: "Der Link ließ sich nicht kopieren",
  nothingToPlay: "Hier gibt es nichts abzuspielen: Keiner dieser Titel läuft in dieser App",
  failed: {
    trackRadio: {
      title: "Das Titel-Radio wurde nicht gestartet",
      what: (title: string) => `Das Radio zu „${title}“ wurde nicht geladen.`,
    },
    artistRadio: {
      title: "Das Künstler-Radio wurde nicht gestartet",
      what: (name: string) => `Das Radio von ${name} wurde nicht geladen.`,
    },
    playlist: {
      title: "Die Playlist wurde nicht gestartet",
      what: (title: string) => `„${title}“ wurde nicht geladen.`,
    },
  },
  playlistsAndAlbums: "Playlists und Alben",
  overview: {
    find: "In deiner Bibliothek suchen",
    foundPlaylists: "Gefundene Playlists",
    foundPeople: "Gefundene Leute, denen du folgst",
    foundLikes: "Gefundene Likes",
    latestLikes: "Neueste Likes",
    latestReposts: "Neueste Reposts",
    saved: "Heruntergeladene Titel",
  },
  likes: {
    find: "In Likes suchen",
    empty: "Noch keine Likes. Gib einem Titel auf SoundCloud ein Herz, dann erscheint er hier.",
    cleanup: (n: number) => `Likes aufräumen: ${deTracks(n)}, die du fast immer überspringst`,
    removed: (title: string) => `Aus den Likes entfernt: ${title}`,
    removedMany: (n: number) => `${deTracks(n)} aus den Likes entfernt`,
    undo: "Rückgängig",
    added: (title: string) => `Zu den Likes hinzugefügt: ${title}`,
  },
  playlists: {
    find: "Playlist suchen",
    empty:
      "Noch keine Playlists, weder eigene noch gelikte. Erstelle mit der Schaltfläche oben deine erste.",
  },
  albums: {
    find: "Album suchen",
    empty: "Noch keine Alben. Like ein Album auf SoundCloud, dann erscheint es hier.",
  },
  reposts: {
    shuffle: "Reposts mischen",
    find: "In Reposts suchen",
    empty: "Noch keine Reposts. Reposte einen Titel auf SoundCloud, dann erscheint er hier.",
    tracks: "Titel",
    tracksLabel: "Reposts: Titel",
    playlistsLabel: "Reposts: Playlists",
  },
  followings: {
    find: "Jemanden suchen, dem du folgst",
    empty: "Du folgst noch niemandem.",
  },
  stations: {
    find: "Sender suchen",
    title: "Radio deiner Künstler",
    gathering: "Sender werden aus deinen Likes zusammengestellt …",
    empty:
      "Sender erscheinen, sobald deine Likes mindestens zwei Titel desselben Künstlers enthalten.",
    line: (n: number) => `${deTracks(n)} in deinen Likes`,
  },
  history: {
    shuffle: "Verlauf mischen",
    find: "Im Verlauf suchen",
    title: "Zuletzt gespielt",
    empty: "Der Verlauf ist leer: SoundCloud merkt sich noch nicht, was du gespielt hast.",
  },
  playlist: {
    album: "Album",
    playlist: "Playlist",
    play: "Abspielen",
    shuffle: "Mischen",
    from: (title: string) => `aus „${title}“`,
    like: "Zur Bibliothek hinzufügen",
    unlike: "Aus der Bibliothek entfernen",
    repost: "Reposten",
    unrepost: "Repost entfernen",
    albumLinkCopied: "Album-Link kopiert",
    playlistLinkCopied: "Playlist-Link kopiert",
    findInAlbum: "Im Album suchen",
    findInPlaylist: "In der Playlist suchen",
    empty: (title: string) => `„${title}“ hat noch keine Titel, die SoundCloud freigibt.`,
  },
  cleanup: {
    title: "Likes aufräumen",
    lead: "Was du geliked hast, aber laut deinem Tagebuch fast immer überspringst. Eins nach dem anderen: Hör ein Stück an und entscheide. Pfeiltasten ← → oder die Karte wischen.",
    nothing:
      "Nichts aufzuräumen: Die Likes, die du spielst, hörst du bis zum Ende. Sobald du einen in den ersten Sekunden abbrichst, erscheint er hier.",
    place: (at: number, of: number) => `${de(at)} von ${de(of)}`,
    remove: "Entfernen",
    keep: "Behalten",
    skip: "Später entscheiden",
    removeTitle: "Aus den Likes entfernen (←)",
    keepTitle: "In den Likes behalten (→)",
    skipTitle: "Jetzt nicht entscheiden (↓)",
    undo: "Rückgängig",
    undoTitle: "Die letzte Karte zurückholen (⌘Z)",
    undoTitleOther: "Die letzte Karte zurückholen (Strg+Z)",
    undoRelike:
      "Der Like ist auf SoundCloud schon weg: „Rückgängig“ liked ihn wieder, und er landet ganz oben",
    piece: {
      play: "Ein Stück anhören (Leertaste)",
      pause: "Pause (Leertaste)",
      again: "Nochmal (Leertaste)",
      loading: "Das Stück wird geladen",
      failed: "Das Stück lässt sich nicht abspielen",
    },
    honest:
      "„Entfernen“ nimmt den Like nach 7 Sekunden auf SoundCloud zurück; bis dahin kannst du es rückgängig machen.",
    done: {
      title: "Fertig",
      line: (removed: number, kept: number, skipped: number) =>
        [
          removed > 0 || kept === 0 ? `${de(removed)} entfernt` : null,
          kept > 0 ? `${de(kept)} behalten` : null,
          skipped > 0 ? `${de(skipped)} für später gelassen` : null,
        ]
          .filter(Boolean)
          .join(", "),
      stayed: (n: number) =>
        `${deTracks(n)} blieben in deinen Likes: SoundCloud hat es abgelehnt (siehe „Was ist los?“) oder du hast „Rückgängig“ gedrückt.`,
      rest: "Die, die du behalten hast, schlage ich dir drei Monate lang nicht wieder vor.",
      back: "Zurück zu den Likes",
    },
    why: (plays: number, early: number, rejected: number) =>
      [
        early > 0
          ? `${common.times(early)} von ${plays} in den ersten Sekunden übersprungen`
          : null,
        rejected === 1 ? "„Nicht den“ gedrückt" : null,
        rejected > 1 ? `${common.times(rejected)} „Nicht den“` : null,
        "nie bis zum Ende gehört",
      ]
        .filter(Boolean)
        .join(", "),
  },
};
