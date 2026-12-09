import type { Words } from "@/i18n";
import { common } from "@/i18n/de/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const people = (n: number) => `${countIn("de", n)} ${enPlural(n, ["Person", "Personen"])}`;

const playlists = (n: number) => `${countIn("de", n)} ${enPlural(n, ["Playlist", "Playlists"])}`;

export const search: Words["search"] = {
  back: "Suche",
  categories: {
    all: "Alle",
    tracks: "Titel",
    users: "Personen",
    playlists: "Playlists",
    albums: "Alben",
  },
  /** The top bar's field and the list under it. */
  field: {
    label: "Suche",
    placeholder: "Titel, Künstler, Playlist",
    clear: "Löschen",
    recent: "Zuletzt",
    forget: "Vergessen",
    suggestions: "Vorschläge",
    recentSearches: "Letzte Suchen",
    go: (query: string) => `„${query}“ suchen`,
    openLink: "Link öffnen",
  },
  show: "Was angezeigt wird",
  searching: "Suche auf SoundCloud …",
  found: (tracks: number | null, users: number | null, sets: number | null) => {
    const parts = [
      tracks ? common.tracks(tracks) : null,
      users ? people(users) : null,
      sets ? playlists(sets) : null,
    ].filter((part) => part !== null);
    const last = parts.pop();
    if (last === undefined) return "Auf SoundCloud wurde nichts gefunden.";
    const list = parts.length === 0 ? last : `${parts.join(", ")} und ${last}`;
    return `Auf SoundCloud gefunden: ${list}.`;
  },
  playTracks: "Titel abspielen",
  artist: "Künstler",
  verified: "verifiziert",
  open: (name: string) => `${name} öffnen`,
  artistRadio: "Künstler-Radio",
  playTop: "Beliebte Titel abspielen",
  topFailed: "Die beliebten Titel wurden nicht gestartet",
  topFailedWhy: (name: string) => `Die beliebten Titel von ${name} wurden nicht geladen.`,
  nothing: (query: string) =>
    `Auf SoundCloud gibt es nichts zu „${query}“. Prüfe die Schreibweise oder versuche etwas Kürzeres.`,
  bestTracks: "Top-Titel",
  foundCount: (n: number) => `${countIn("de", n)} gefunden`,
  noneFiltered: "Nichts passt zu diesen Filtern. Entferne links einen davon.",
  noneFilteredAbove: "Nichts passt zu diesen Filtern. Entferne oben einen davon.",
  noTracks: (query: string) => `Keine Titel zu „${query}“.`,
  noPeople: "Keine Personen mit diesem Namen.",
  noAlbums: "Keine Alben gefunden.",
  noPlaylists: "Keine Playlists gefunden.",
  filters: {
    label: "Titelfilter",
    toggle: "Filter",
    genre: "Genre",
    anyGenre: "Beliebig",
    genresFailed: "Die Genres wurden nicht geladen.",
    length: "Länge",
    anyLength: "Beliebig",
    lengths: {
      short: "unter 2 Min.",
      medium: "2–10 Min.",
      long: "10–30 Min.",
      epic: "über 30 Min.",
    },
    added: "Hinzugefügt",
    anyTime: "Jederzeit",
    within: {
      "last-hour": "letzte Stunde",
      "last-day": "letzter Tag",
      "last-week": "letzte Woche",
      "last-month": "letzter Monat",
      "last-year": "letztes Jahr",
    },
    license: "Lizenz",
    anyLicense: "Beliebig",
    licenses: {
      "to-share": "Teilen erlaubt",
      "to-use-commercially": "Für bezahlte Projekte erlaubt",
      "to-modify-commercially": "Remixen für bezahlte Projekte erlaubt",
    },
    goPlusOnly: "Nur Go+",
    reset: "Filter löschen",
  },
  rows: {
    play: (pause: boolean, title: string, badge: string | null) =>
      `${pause ? "Pause" : "Abspielen"}: ${title}${badge ? `, ${badge}` : ""}`,
    uploadedAs: (title: string, uploaded: string) => `${title} · hochgeladen als „${uploaded}“`,
    like: "Liken",
    unlike: "Like entfernen",
    likeOne: (title: string) => `Liken: ${title}`,
    unlikeOne: (title: string) => `Like entfernen: ${title}`,
    more: "Mehr",
    moreOf: (title: string) => `Mehr: ${title}`,
    head: {
      track: "Titel",
      genre: "Genre",
      plays: "Wiedergaben",
      added: "Hinzugefügt",
      length: "Länge",
    },
  },
};
