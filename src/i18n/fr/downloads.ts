import type { Words } from "@/i18n";
import { common } from "@/i18n/fr/common";
import { countIn } from "@/i18n/numbers";

const tracksFr = common.tracks;

export const downloads: Words["downloads"] = {
  reasons: {
    goPlus:
      "Go+ ne peut pas être téléchargé : sans abonnement, c’est 30 secondes, et avec un abonnement, le fichier lui survivrait",
    encrypted: "SoundCloud ne donne ce titre que chiffré, il ne peut donc pas être enregistré",
    network: "Connexion perdue : le téléchargement reprend tout seul dès son retour",
    notAvailable: "SoundCloud ne donne pas ce titre ici",
    refused: "SoundCloud n’a pas autorisé le téléchargement de ce titre",
    notFound: "Le titre n’est plus sur SoundCloud",
    rateLimited: "SoundCloud demande d’attendre : réessaie un peu plus tard",
    expired: "La connexion a expiré : reconnecte-toi, et le téléchargement reprendra",
    storage: "Impossible d’écrire le fichier : le disque est peut-être plein",
    decode: "SoundCloud a envoyé le son dans un format inconnu",
    failed: "Le téléchargement a échoué",
  },
  says: {
    alreadySaved: "Déjà téléchargé",
    alreadyComing: "Déjà en cours de téléchargement",
    allSaved: "Tout est déjà téléchargé",
    allSavedOrComing: "Tout est déjà téléchargé ou en route",
    refusedOne: (title: string, why: string) => `« ${title} » — ${why}`,
    savingOne: (title: string) => `Téléchargement de « ${title} »`,
    saving: (n: number, what?: string) =>
      `Téléchargement de ${tracksFr(n)}${what ? ` ${what}` : ""}`,
    refused: (n: number) =>
      n > 1
        ? `${tracksFr(n)} ne peuvent pas être téléchargés (Go+ ou verrouillés)`
        : `${tracksFr(n)} ne peut pas être téléchargé (Go+ ou verrouillé)`,
    deletedOne: (title: string) => `Supprimé des téléchargements : « ${title} »`,
    deleted: (n: number) => `Supprimés des téléchargements : ${tracksFr(n)}`,
    deletedShort: "Supprimé des téléchargements",
  },
  failed: {
    save: "Impossible de télécharger",
    pause: "Le téléchargement ne s’est pas mis en pause",
    resume: "Le téléchargement n’a pas repris",
    pauseAll: "Les téléchargements ne se sont pas mis en pause",
    resumeAll: "Les téléchargements n’ont pas repris",
    cancel: "Le téléchargement n’a pas été annulé",
    delete: "Les copies téléchargées n’ont pas été supprimées",
    open: "Les téléchargements ne se sont pas ouverts",
  },
  folderClosed: "le dossier des téléchargements ne s’est pas ouvert.",
  notSaved: {
    title: (n: number) =>
      n > 1 ? `${tracksFr(n)} n’ont pas été téléchargés` : "Un titre n’a pas été téléchargé",
    text: (title: string, why: string) =>
      `« ${title} » : ${why}. La raison de chaque titre est dans « Téléchargements ».`,
    short: "Pas téléchargé",
  },
  never: {
    local: "C’est ton propre fichier : il est déjà sur cet ordinateur",
    goPlus: "Go+ ne peut pas être téléchargé",
    unplayable: "Ce titre ne se lit pas ici, il ne peut donc pas être téléchargé",
  },
  button: {
    none: "Télécharger : il se lira sans internet",
    queued: "En attente de son tour : appuie pour mettre en pause",
    running: (percent: number) => `Téléchargement · ${percent} % : appuie pour mettre en pause`,
    paused: (percent: number) => `En pause · ${percent} % : appuie pour continuer`,
    retry: (why: string) => `${why}. Appuie pour réessayer`,
    saved: "Téléchargé : se lit sans internet. Appuie pour supprimer la copie",
  },
  list: {
    loading: "La liste est encore en cours de chargement",
    nothing: "Rien à télécharger ici : seulement du Go+ ou des titres qui ne se lisent pas ici",
    all: "Tout est téléchargé : se lit sans internet. Appuie pour supprimer les copies",
    some: (have: number, of: number) =>
      `${countIn("fr", have)} téléchargés sur ${countIn("fr", of)} : télécharge le reste`,
    cancel: (left: number) =>
      `Annuler le téléchargement : ${countIn("fr", left)} pas encore là. Ce qui est téléchargé reste`,
  },
  view: {
    running: (percent: number) => `Téléchargement · ${percent} %`,
    queued: "En attente",
    paused: (percent: number) => `En pause · ${percent} %`,
    cancel: "Annuler le téléchargement",
    cancelOne: (title: string) => `Annuler le téléchargement : ${title}`,
    shuffleFound: "Mélanger les résultats",
    shuffle: "Mélanger les téléchargements",
    find: "Chercher dans les téléchargements",
    going: "Téléchargement en cours",
    pauseAll: "Tout mettre en pause",
    resumeAll: "Tout reprendre",
    more: (n: number) => `et ${countIn("fr", n)} de plus dans la file`,
    saved: "Téléchargés",
    found: (n: number) => `${countIn("fr", n)} ${n > 1 ? "trouvés" : "trouvé"}`,
    savedCount: (n: number, size: string) =>
      `${tracksFr(n)} · ${size} · uniquement sur cet ordinateur`,
    deleteAll: "Supprimer toutes les copies",
    empty:
      "Ce que tu télécharges sera ici : appuie sur ↓ sur un titre ou sur « Télécharger » sur une playlist, et il se lira sans internet.",
    wall: "Téléchargements",
  },
};
