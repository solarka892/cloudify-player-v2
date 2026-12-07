import type { Words } from "@/i18n";

export const playlists: Words["playlists"] = {
  form: {
    name: "Nom",
    nameLabel: "Nom de la playlist",
    who: "Qui voit la playlist",
    everyone: "Tout le monde",
    onlyMe: "Moi seul",
    create: "Créer",
    createAndAdd: "Créer et ajouter",
  },
  newPlaylist: {
    title: "Nouvelle playlist",
    text: "Elle apparaîtra sur ton profil SoundCloud et ici.",
    withTrack: (title: string) => `Avec « ${title} » dedans.`,
  },
  addTo: {
    title: "Ajouter à une playlist",
    newOne: "Nouvelle playlist…",
    find: "Chercher une playlist",
    loading: "Chargement de tes playlists…",
    none: "Tu n’as pas encore de playlists — crée la première.",
  },
  rename: { title: "Renommer", save: "Enregistrer" },
  remove: {
    title: "Supprimer la playlist",
    ask: (title: string) => `Supprimer « ${title} » ?`,
    text: "Elle disparaîtra ici comme sur SoundCloud, et tu ne pourras pas la récupérer. Les titres eux-mêmes restent où ils sont.",
    confirm: "Supprimer",
  },
  tracks: {
    remove: "Retirer de la playlist",
    removeOne: (title: string) => `Retirer « ${title} » de la playlist`,
    removed: (track: string, playlist: string) => `« ${track} » retiré de « ${playlist} »`,
    removedShort: (track: string) => `« ${track} » retiré`,
    undo: "Annuler",
    arrange: "Changer l’ordre",
    arranged: "Terminé",
    list: (title: string) => `Titres de « ${title} » dans l’ordre`,
    drag: "Glisse pour déplacer",
    hint: "Glisse un titre par la poignée à gauche, ou choisis-le et appuie sur Alt + ↑ / ↓. L’ordre s’enregistre tout seul sur SoundCloud.",
  },
  ownFiles: {
    notSaved:
      "Les fichiers perso de la playlist n’ont pas été enregistrés : il n’y a plus de place sur cet ordinateur",
    onlyHere:
      "Les fichiers perso d’une playlist ne s’affichent que dans Cloudify sur cet ordinateur",
  },
  done: {
    made: (title: string) => `La playlist « ${title} » est prête`,
    madeWith: (title: string, track: string) =>
      `La playlist « ${title} » est prête, avec « ${track} » dedans`,
    added: (track: string, playlist: string) => `« ${track} » ajouté à « ${playlist} »`,
    already: (track: string, playlist: string) => `« ${track} » est déjà dans « ${playlist} »`,
    renamed: (title: string) => `Elle s’appelle maintenant « ${title} »`,
    deleted: (title: string) => `« ${title} » supprimée`,
  },
  failed: {
    create: {
      title: "La playlist n’a pas été créée",
      what: (title: string) => `« ${title} » n’est pas apparue.`,
    },
    add: {
      title: "Le titre n’a pas été ajouté",
      what: (track: string, playlist: string) =>
        `« ${track} » n’a pas été ajouté à « ${playlist} ».`,
    },
    rename: {
      title: "Le nom n’a pas changé",
      what: (title: string) => `« ${title} » est resté tel quel.`,
    },
    remove: {
      title: "La playlist n’a pas été supprimée",
      what: (title: string) => `« ${title} » est toujours là.`,
    },
    takeOut: {
      title: "Le titre n’a pas été retiré",
      what: (track: string, playlist: string) => `« ${track} » est toujours dans « ${playlist} ».`,
    },
    order: {
      title: "L’ordre n’a pas été enregistré",
      what: (title: string) => `« ${title} » a gardé son ancien ordre.`,
    },
  },
};
