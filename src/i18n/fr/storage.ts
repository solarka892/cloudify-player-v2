import type { Words } from "@/i18n";
import { common } from "@/i18n/fr/common";
import { countIn } from "@/i18n/numbers";
import { frPlural } from "@/i18n/plural";

export const storage: Words["storage"] = {
  local: (total: string | null) =>
    `Tout cela reste sur cet ordinateur et ne va nulle part ailleurs que dans ton dossier cloud, si la synchronisation est activée${total ? ` · ${total} au total` : ""}.`,
  unreadable: "Le stockage ne s’est pas ouvert — l’app n’a pas pu lire son dossier.",
  erase: "Effacer",
  eraseFailed: "Impossible d’effacer : le dossier de l’app ne s’est pas ouvert",
  downloads: {
    name: "Titres téléchargés",
    some: (count: number, size: string) => `${common.tracks(count)} · ${size}`,
    none: "Rien n’est encore téléchargé",
    deleteAll: "Tout supprimer",
  },
  files: {
    name: "Mes fichiers",
    some: (count: number, copies: number, size: string) =>
      copies > 0
        ? `${common.tracks(count)} · ${countIn("fr", copies)} ${frPlural(copies, ["a", "ont"])} une copie dans Cloudify — ${size}`
        : `${common.tracks(count)} · les fichiers eux-mêmes restent là où ils étaient`,
    none: "Pas encore de fichiers à toi",
  },
  mirror: {
    name: "Bibliothèque hors ligne",
    some: (size: string) =>
      `J’aime, playlists et abonnements — ${size} ; mis à jour quand tu es en ligne`,
    none: "Enregistrée une fois la bibliothèque entièrement chargée",
    erased: "Bibliothèque enregistrée effacée — elle se rechargera quand tu seras en ligne",
  },
  sounds: {
    name: "Le son des titres",
    some: (count: number) => `${common.tracks(count)} mesurés : volume, tempo, énergie`,
    none: "Rien n’est encore mesuré",
    erased: "Mesures effacées — les titres seront mesurés de nouveau pendant leur lecture",
  },
  lyrics: {
    name: "Paroles",
    some: (found: number, asked: number) =>
      `${countIn("fr", found)} trouvées sur ${countIn("fr", asked)} cherchées`,
    none: "Aucune recherche pour l’instant",
    erased: "Paroles effacées — elles seront retrouvées quand tu les ouvriras",
  },
  diary: {
    name: "Journal",
    some: (plays: number) =>
      `${common.plays(plays)} · combien de temps le garder et comment l’effacer — juste en dessous`,
    unreadable: "Le journal est illisible",
  },
  folder: {
    name: "Dossier de l’app",
    show: "Afficher",
  },
};
