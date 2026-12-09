import type { Words } from "@/i18n";
import { common } from "@/i18n/fr/common";
import { countIn } from "@/i18n/numbers";
import { frPlural } from "@/i18n/plural";

const fr = (n: number) => countIn("fr", n);

const frTracks = common.tracks;

const FR_MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

export const library: Words["library"] = {
  sections: {
    all: "Bibliothèque",
    likes: "J’aime",
    playlists: "Playlists",
    albums: "Albums",
    reposts: "Reposts",
    followings: "Abonnements",
    stations: "Radios",
    history: "Historique",
    downloads: "Téléchargements",
    files: "Mes fichiers",
    later: "Plus tard",
  },
  chips: { label: "Sections de la bibliothèque", all: "Tout" },
  parts: { artist: "Page de l’artiste", track: "Page du titre" },
  stage: {
    toStart: "Au début de la liste",
    toEnd: "À la fin de la liste",
    toEndLoading: (done: number, total: number) =>
      `À la fin de la liste — ${fr(done)} sur ${fr(total)} chargés`,
    found: (shown: number, total: number) => `${fr(shown)} sur ${fr(total)}`,
    clear: "Effacer",
    noMatch: (query: string) => `Rien trouvé pour « ${query} ». Essaie une partie d’un mot.`,
  },
  sort: {
    label: "Ordre",
    options: {
      added: "Par ajout",
      oldest: "Les plus anciens d’abord",
      title: "Par titre",
      artist: "Par artiste",
      duration: "Par durée",
      size: "Par nombre de titres",
      name: "Par nom",
    },
  },
  shuffle: {
    all: (count: number | null) => (count ? `Tout mélanger (${fr(count)})` : "Tout mélanger"),
    found: "Mélanger les résultats",
  },
  wall: {
    found: (n: number) => `${fr(n)} ${n > 1 ? "trouvés" : "trouvé"}`,
    loaded: (done: number, total: number) => `${fr(done)} sur ${fr(total)} chargés`,
  },
  tiles: {
    open: (title: string) => `Ouvrir « ${title} »`,
    play: (title: string) => `Écouter « ${title} »`,
    radio: (name: string) => `Lancer la radio de ${name}`,
  },
  tile: {
    play: (title: string, playing: boolean, badge: string | null) =>
      `${playing ? "Pause" : "Lecture"} : ${title}${badge ? `, ${badge}` : ""}`,
    preview: "Go+ · 30 s",
    like: "J’aime",
    unlike: "Ne plus aimer",
    likeTrack: (title: string) => `J’aime : ${title}`,
    unlikeTrack: (title: string) => `Ne plus aimer : ${title}`,
    more: "Plus",
    moreFor: (title: string) => `Plus : ${title}`,
    uploadedAs: (shown: string, uploaded: string) => `${shown} · mis en ligne sous « ${uploaded} »`,
  },
  handle: {
    label: (list: string) => `${list} par date`,
    month: (month: number, year: number) => `${FR_MONTHS[month]} ${year}`,
  },
  menu: {
    label: (title: string) => `Actions pour ${title}`,
    playNext: "Lire ensuite",
    removeOwn: "Retirer de Mes fichiers",
    removedOwn: (title: string) =>
      `« ${title} » retiré de Mes fichiers — ton propre fichier n’est pas touché`,
    openTrack: "Ouvrir le titre",
    addToPlaylist: "Ajouter à une playlist…",
    deleteDownload: "Supprimer le téléchargement",
    pauseRunning: (percent: number) => `Pause · ${percent} % téléchargé`,
    pauseQueued: "Pause · en attente",
    resume: "Reprendre le téléchargement",
    again: "Télécharger de nouveau",
    download: "Télécharger",
    cancel: "Annuler le téléchargement",
    asUploaded: "Tel que mis en ligne",
    realName: "Vrai nom",
    radio: "Radio du titre",
    fromTrack: "Mix à partir de ce titre",
    fromTrackWait: "Le mix se prépare encore — réessaie dans un instant",
    toArtist: "Aller à l’artiste",
    copied: "Lien du titre copié",
  },
  copyLink: "Copier le lien",
  copyFailed: "Impossible de copier le lien",
  nothingToPlay: "Rien à lire ici : aucun de ces titres ne se lit dans cette app",
  failed: {
    trackRadio: {
      title: "La radio du titre n’a pas démarré",
      what: (title: string) => `La radio de « ${title} » ne s’est pas chargée.`,
    },
    artistRadio: {
      title: "La radio de l’artiste n’a pas démarré",
      what: (name: string) => `La radio de ${name} ne s’est pas chargée.`,
    },
    playlist: {
      title: "La playlist n’a pas démarré",
      what: (title: string) => `« ${title} » ne s’est pas chargée.`,
    },
  },
  playlistsAndAlbums: "Playlists et albums",
  overview: {
    find: "Chercher dans ta bibliothèque",
    foundPlaylists: "Playlists trouvées",
    foundPeople: "Personnes suivies trouvées",
    foundLikes: "J’aime trouvés",
    latestLikes: "Derniers J’aime",
    latestReposts: "Derniers reposts",
    saved: "Titres téléchargés",
  },
  likes: {
    find: "Chercher dans les J’aime",
    empty: "Pas encore de J’aime. Mets un cœur à un titre sur SoundCloud et il apparaîtra ici.",
    cleanup: (n: number) => `Tri des J’aime : ${frTracks(n)} que tu passes presque toujours`,
    removed: (title: string) => `Retiré des J’aime : ${title}`,
    removedMany: (n: number) => `${frTracks(n)} ${frPlural(n, ["retiré", "retirés"])} des J’aime`,
    undo: "Annuler",
    added: (title: string) => `Ajouté aux J’aime : ${title}`,
  },
  playlists: {
    find: "Chercher une playlist",
    empty:
      "Pas encore de playlists, ni à toi ni aimées. Crée la première avec le bouton ci-dessus.",
  },
  albums: {
    find: "Chercher un album",
    empty: "Pas encore d’albums. Aime un album sur SoundCloud et il apparaîtra ici.",
  },
  reposts: {
    shuffle: "Mélanger les reposts",
    find: "Chercher dans les reposts",
    empty: "Pas encore de reposts. Reposte un titre sur SoundCloud et il apparaîtra ici.",
    tracks: "Titres",
    tracksLabel: "Reposts : titres",
    playlistsLabel: "Reposts : playlists",
  },
  followings: {
    find: "Chercher quelqu’un que tu suis",
    empty: "Tu ne suis encore personne.",
  },
  stations: {
    find: "Chercher une radio",
    title: "Radio de tes artistes",
    gathering: "Rassemblement des radios à partir de tes J’aime…",
    empty:
      "Les radios apparaissent dès que tes J’aime contiennent au moins deux titres du même artiste.",
    line: (n: number) => `${frTracks(n)} dans tes J’aime`,
  },
  history: {
    shuffle: "Mélanger l’historique",
    find: "Chercher dans l’historique",
    title: "Écoutés récemment",
    empty: "L’historique est vide : SoundCloud ne se souvient pas encore de ce que tu as écouté.",
  },
  playlist: {
    album: "Album",
    playlist: "Playlist",
    play: "Écouter",
    shuffle: "Mélanger",
    from: (title: string) => `de « ${title} »`,
    like: "Ajouter à la bibliothèque",
    unlike: "Retirer de la bibliothèque",
    repost: "Reposter",
    unrepost: "Retirer le repost",
    albumLinkCopied: "Lien de l’album copié",
    playlistLinkCopied: "Lien de la playlist copié",
    findInAlbum: "Chercher dans l’album",
    findInPlaylist: "Chercher dans la playlist",
    empty: (title: string) => `« ${title} » n’a pas encore de titres que SoundCloud partage.`,
  },
  cleanup: {
    title: "Tri des J’aime",
    lead: "Ce que tu as aimé mais que tu passes presque toujours, d’après ton journal. Un par un : écoute un extrait et décide. Flèches ← → ou glisse la carte.",
    nothing:
      "Rien à trier : les J’aime que tu écoutes, tu les écoutes jusqu’au bout. Dès que tu commenceras à en abandonner un dans ses premières secondes, il apparaîtra ici.",
    place: (at: number, of: number) => `${fr(at)} sur ${fr(of)}`,
    remove: "Retirer",
    keep: "Garder",
    skip: "Décider plus tard",
    removeTitle: "Retirer des J’aime (←)",
    keepTitle: "Garder dans les J’aime (→)",
    skipTitle: "Ne pas décider maintenant (↓)",
    undo: "Annuler",
    undoTitle: "Ramener la dernière carte (⌘Z)",
    undoTitleOther: "Ramener la dernière carte (Ctrl+Z)",
    undoRelike:
      "Le J’aime est déjà retiré sur SoundCloud : « Annuler » le remet, et il passe tout en haut",
    piece: {
      play: "Écouter un extrait (Espace)",
      pause: "Pause (Espace)",
      again: "Encore (Espace)",
      loading: "Chargement de l’extrait",
      failed: "L’extrait ne se lit pas",
    },
    honest:
      "« Retirer » enlève le J’aime sur SoundCloud après 7 secondes ; d’ici là, tu peux annuler.",
    done: {
      title: "Terminé",
      line: (removed: number, kept: number, skipped: number) =>
        [
          removed > 0 || kept === 0
            ? `${fr(removed)} ${frPlural(removed, ["retiré", "retirés"])}`
            : null,
          kept > 0 ? `${fr(kept)} ${frPlural(kept, ["gardé", "gardés"])}` : null,
          skipped > 0
            ? `${fr(skipped)} ${frPlural(skipped, ["laissé", "laissés"])} pour plus tard`
            : null,
        ]
          .filter(Boolean)
          .join(", "),
      stayed: (n: number) =>
        `${frTracks(n)} ${frPlural(n, ["est resté", "sont restés"])} dans tes J’aime : SoundCloud a refusé (voir « Ce qui ne va pas ») ou tu as appuyé sur « Annuler ».`,
      rest: "Je ne te proposerai pas ceux que tu as gardés avant trois mois.",
      back: "Retour aux J’aime",
    },
    why: (plays: number, early: number, rejected: number) =>
      [
        early > 0 ? `passé en quelques secondes ${common.times(early)} sur ${plays}` : null,
        rejected === 1 ? "« Pas celui-ci » appuyé" : null,
        rejected > 1 ? `« Pas celui-ci » ${common.times(rejected)}` : null,
        "jamais écouté jusqu’au bout",
      ]
        .filter(Boolean)
        .join(", "),
  },
};
