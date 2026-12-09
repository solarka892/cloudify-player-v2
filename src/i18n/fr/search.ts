import type { Words } from "@/i18n";
import { common } from "@/i18n/fr/common";
import { countIn } from "@/i18n/numbers";
import { frPlural } from "@/i18n/plural";

const people = (n: number) => `${countIn("fr", n)} ${frPlural(n, ["personne", "personnes"])}`;

const playlists = (n: number) => `${countIn("fr", n)} ${frPlural(n, ["playlist", "playlists"])}`;

export const search: Words["search"] = {
  back: "Recherche",
  categories: {
    all: "Tout",
    tracks: "Titres",
    users: "Personnes",
    playlists: "Playlists",
    albums: "Albums",
  },
  /** The top bar's field and the list under it. */
  field: {
    label: "Recherche",
    placeholder: "Titre, artiste, playlist",
    clear: "Effacer",
    recent: "Récentes",
    forget: "Oublier",
    suggestions: "Suggestions",
    recentSearches: "Recherches récentes",
    go: (query: string) => `Rechercher « ${query} »`,
    openLink: "Ouvrir le lien",
  },
  show: "Quoi afficher",
  searching: "Recherche sur SoundCloud…",
  found: (tracks: number | null, users: number | null, sets: number | null) => {
    const parts = [
      tracks ? common.tracks(tracks) : null,
      users ? people(users) : null,
      sets ? playlists(sets) : null,
    ].filter((part) => part !== null);
    const last = parts.pop();
    if (last === undefined) return "Rien trouvé sur SoundCloud.";
    const list = parts.length === 0 ? last : `${parts.join(", ")} et ${last}`;
    return `Trouvé sur SoundCloud : ${list}.`;
  },
  playTracks: "Écouter les titres",
  artist: "Artiste",
  verified: "certifié",
  open: (name: string) => `Ouvrir ${name}`,
  artistRadio: "Radio de l’artiste",
  playTop: "Écouter les titres populaires",
  topFailed: "Les titres populaires n’ont pas démarré",
  topFailedWhy: (name: string) => `Les titres populaires de ${name} ne se sont pas chargés.`,
  nothing: (query: string) =>
    `Rien sur SoundCloud pour « ${query} ». Vérifie l’orthographe ou essaie quelque chose de plus court.`,
  bestTracks: "Meilleurs titres",
  foundCount: (n: number) => `${countIn("fr", n)} ${n > 1 ? "trouvés" : "trouvé"}`,
  noneFiltered: "Rien ne correspond à ces filtres. Retires-en un à gauche.",
  noneFilteredAbove: "Rien ne correspond à ces filtres. Retires-en un au-dessus.",
  noTracks: (query: string) => `Aucun titre pour « ${query} ».`,
  noPeople: "Personne avec ce nom.",
  noAlbums: "Aucun album trouvé.",
  noPlaylists: "Aucune playlist trouvée.",
  filters: {
    label: "Filtres des titres",
    toggle: "Filtres",
    genre: "Genre",
    anyGenre: "Tous",
    genresFailed: "Les genres ne se sont pas chargés.",
    length: "Durée",
    anyLength: "Toutes",
    lengths: { short: "moins de 2 min", medium: "2–10 min", long: "10–30 min", epic: "30+ min" },
    added: "Date d’ajout",
    anyTime: "Toutes",
    within: {
      "last-hour": "dernière heure",
      "last-day": "dernier jour",
      "last-week": "dernière semaine",
      "last-month": "dernier mois",
      "last-year": "dernière année",
    },
    license: "Licence",
    anyLicense: "Toutes",
    licenses: {
      "to-share": "Partage autorisé",
      "to-use-commercially": "Autorisé pour les projets payants",
      "to-modify-commercially": "Remix autorisé pour les projets payants",
    },
    goPlusOnly: "Go+ uniquement",
    reset: "Effacer les filtres",
  },
  rows: {
    play: (pause: boolean, title: string, badge: string | null) =>
      `${pause ? "Pause" : "Lecture"} : ${title}${badge ? `, ${badge}` : ""}`,
    uploadedAs: (title: string, uploaded: string) => `${title} · mis en ligne sous « ${uploaded} »`,
    like: "J’aime",
    unlike: "Ne plus aimer",
    likeOne: (title: string) => `J’aime : ${title}`,
    unlikeOne: (title: string) => `Ne plus aimer : ${title}`,
    more: "Plus",
    moreOf: (title: string) => `Plus : ${title}`,
    head: {
      track: "Titre",
      genre: "Genre",
      plays: "Écoutes",
      added: "Ajouté",
      length: "Durée",
    },
  },
};
