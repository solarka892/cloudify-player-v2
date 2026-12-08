import type { Words } from "@/i18n";
import { frPlural } from "@/i18n/plural";

/** "1,2 M écoutes", "34 k J’aime", "1 commentaire". */
const frCounted =
  (forms: readonly [string, string]) =>
  (n: number, shown: string): string =>
    `${shown} ${n >= 1000 ? forms[1] : frPlural(n, forms)}`;

export const track: Words["track"] = {
  stats: {
    plays: frCounted(["écoute", "écoutes"]),
    likes: frCounted(["J’aime", "J’aime"]),
    reposts: frCounted(["repost", "reposts"]),
    comments: frCounted(["commentaire", "commentaires"]),
  },
  onSoundCloud: "Un titre sur SoundCloud",
  uploadedAs: (title: string) => `Mis en ligne sous « ${title} »`,
  shownAsUploaded: "Affiché tel que mis en ligne",
  foundOriginal: (artist: string, title: string, album: string | null) =>
    `Original : ${artist} — ${title}${album ? ` · ${album}` : ""}`,
  originalFrom: (source: string) => `depuis ${source}`,
  originalCover: "Pochette de l’original",
  ownCover: "Pochette de la mise en ligne",
  showUploaded: "afficher tel que mis en ligne",
  showReal: "afficher le vrai nom",
  play: "Lecture",
  pause: "Pause",
  like: "J’aime",
  unlike: "Ne plus aimer",
  repost: "Reposter",
  unrepost: "Retirer le repost",
  radio: "Radio du titre",
  copyLink: "Copier le lien",
  original: {
    button: "Télécharger l’original",
    hint: "Le fichier de l’artiste, tel quel — dans ton dossier Téléchargements",
    saving: (title: string) => `Téléchargement de l’original de « ${title} »…`,
    saved: (name: string) => `L’original est dans Téléchargements : ${name}`,
    show: "Afficher",
    failed: (title: string, why: string) =>
      `L’original de « ${title} » n’a pas été téléchargé : ${why}`,
  },
  linkCopied: "Lien du titre copié",
  linkFailed: "Impossible de copier le lien",
  station: (title: string) => `« ${title} » et similaires`,
  cantPlay: (title: string, why: string | null) =>
    `« ${title} » ne se lit pas ici${why ? ` : ${why}` : ""}`,
  wave: "Forme d’onde",
  about: "À propos du titre",
  showAll: "Tout afficher",
  showLess: "Afficher moins",
  tags: "Tags",
  related: "Titres similaires",
  relatedName: "Titres similaires",
  noRelated: "SoundCloud n’a rien trouvé de similaire.",
  relatedTo: (title: string) => `Similaire à « ${title} »`,
  inPlaylists: "Dans des playlists",
  playlistsName: "Playlists",
  playlistsWith: (title: string) => `Playlists avec « ${title} »`,
  likedBy: "Aimé par",
  likersName: "Personnes qui ont aimé",
  whoLiked: (title: string) => `Qui a aimé « ${title} »`,
  repostedBy: "Reposté par",
  repostersName: "Personnes qui ont reposté",
  whoReposted: (title: string) => `Qui a reposté « ${title} »`,

  comments: "Commentaires",
  noComments: "Pas encore de commentaires.",
  someone: "Quelqu’un",
  openPerson: (name: string) => `Ouvrir ${name}`,
  playFrom: (at: string) => `Écouter à partir de ${at}`,
  at: (at: string) => `à ${at}`,
  waveComments: "Commentaires sur la forme d’onde",
  waveComment: (name: string, at: string, text: string) => `${name} à ${at} : ${text}`,
  playFromWave: "Écouter à partir d’un point de la forme d’onde",

  write: {
    label: "Ton commentaire",
    placeholder: "Écris un commentaire…",
    send: "Envoyer",
    hint: "Entrée pour envoyer, Shift + Entrée pour un retour à la ligne",
    timedOn: (at: string) =>
      `Le commentaire sera placé à ${at} sur la forme d’onde. Appuie pour ne pas le placer`,
    timedOff: (at: string) => `Placer le commentaire à ${at} sur la forme d’onde`,
    left: (n: number) => `${n} ${frPlural(n, ["caractère restant", "caractères restants"])}`,
    over: (n: number) => `${n} ${frPlural(n, ["caractère", "caractères"])} de trop pour SoundCloud`,
    sending: "Envoi…",
  },
  remove: "Supprimer",
  removeOne: "Supprimer le commentaire",
  removed: "Commentaire supprimé",
  undo: "Annuler",
  failed: {
    post: {
      title: "Le commentaire n’a pas été envoyé",
      what: (title: string) =>
        `Ton commentaire sur « ${title} » n’est pas apparu ; le texte est revenu dans le champ.`,
    },
    remove: {
      title: "Le commentaire n’a pas été supprimé",
      what: (title: string) => `Ton commentaire sur « ${title} » est resté en place.`,
    },
  },
};
