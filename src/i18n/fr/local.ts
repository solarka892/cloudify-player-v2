import type { Words } from "@/i18n";
import { common } from "@/i18n/fr/common";
import { countIn } from "@/i18n/numbers";
import { frPlural } from "@/i18n/plural";

export const local: Words["local"] = {
  ownFile: "Mon fichier",
  title: "Mes fichiers",
  lead: "De la musique de cet ordinateur. Jamais envoyée nulle part — se lit comme n’importe quel autre titre.",
  shuffle: "Mélanger mes fichiers",
  find: "Chercher dans mes fichiers",
  addFiles: "Ajouter des fichiers…",
  addFolder: "Ajouter un dossier…",
  hint: "ou glisse des fichiers dans la fenêtre · mp3, m4a, flac, wav, ogg",
  drop: "Relâche, et la musique apparaîtra ici",
  empty:
    "La musique de cet ordinateur va ici : ajoute des fichiers ou un dossier, ou glisse-les simplement dans la fenêtre. Ils se lisent comme n’importe quel autre titre et ne sont jamais envoyés nulle part.",
  copy: {
    label: "Garder une copie dans Cloudify",
    on: "Le fichier est copié dans le dossier de l’app et continue de se lire même si l’original est déplacé ou supprimé",
    off: "Cloudify retient seulement où se trouve le fichier : s’il est déplacé, il ne se lit plus",
  },
  room: (count: number, copies: number, size: string) =>
    copies > 0
      ? `${common.tracks(count)} · ${countIn("fr", copies)} ${frPlural(copies, ["copie", "copies"])} dans Cloudify — ${size}`
      : common.tracks(count),
  view: {
    label: "Afficher en",
    all: "Tout",
    liked: "Aimés",
    albums: "Albums",
    artists: "Artistes",
  },
  noLiked:
    "Pas encore de fichiers à toi aimés : appuie sur le cœur dans le lecteur — le J’aime est gardé dans Cloudify.",
  noAlbum: "Pas d’album",
  dialog: { folder: "Dossier de musique", files: "Musique de cet ordinateur", filter: "Musique" },
  added: (added: number, already: number, unreadable: number, uncopied = 0) => {
    const parts = [
      added > 0 ? `${common.tracks(added)} ${frPlural(added, ["ajouté", "ajoutés"])}` : null,
      already > 0
        ? `${countIn("fr", already)} ${frPlural(already, ["était", "étaient"])} déjà ici`
        : null,
      unreadable > 0
        ? `${countIn("fr", unreadable)} ${frPlural(unreadable, ["n’a pas pu être lu", "n’ont pas pu être lus"])} comme musique`
        : null,
      uncopied > 0
        ? `${countIn("fr", uncopied)} ${frPlural(uncopied, ["n’a pas pu être copié", "n’ont pas pu être copiés"])} — emplacement retenu`
        : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(" · ") : "Pas de musique dans ce que tu as choisi";
  },
  failed: "Les fichiers n’ont pas été ajoutés : le dossier de l’app ne s’est pas ouvert",
  edit: {
    menu: "Modifier…",
    title: "Modifier le titre",
    fields: {
      title: "Titre",
      artist: "Artiste",
      album: "Album",
      year: "Année",
      genre: "Genre",
    },
    yearBad: "Une année, ce sont quatre chiffres",
    cover: "Pochette",
    noCover: "Pas de pochette",
    chooseCover: "Choisir une image…",
    fromFile: "Celle du fichier",
    removeCover: "Retirer",
    coverDialog: "Pochette du titre",
    coverFilter: "Images",
    coverWill: {
      image: "Nouvelle image",
      cropped: "Nouvelle image, recadrée",
      fromFile: "La pochette sera prise dans le fichier lui-même",
      remove: "Pas de pochette",
    },
    cropCover: "Recadrer",
    crop: {
      title: "Recadrer la pochette",
      hint: "Glisse l’image, fais défiler pour zoomer ou dézoomer",
      zoom: "Zoom",
      zoomAt: (zoom: number) => `${zoom.toFixed(1).replace(".", ",")}×`,
      turn: "Pivoter",
      flip: "Retourner",
      reset: "Recommencer",
      apply: "Terminé",
      cancel: "Retour",
      unreadable: "Impossible d’ouvrir cette image",
      failed: "Impossible de créer l’image",
    },
    sound: {
      title: "Son",
      hint: "Seule la façon dont le titre est joué dans Cloudify change — le fichier lui-même reste tel quel",
      loading: "Dessin de la forme d’onde…",
      noWave: "Impossible de dessiner la forme d’onde — tu peux saisir les temps à la main",
      start: "Début",
      end: "Fin",
      timeHint: "Minutes:secondes, par exemple 1:05.3",
      badTime: "Écris le temps comme ceci : 1:05.3",
      listenStart: "Écouter le début",
      listenEnd: "Écouter la fin",
      stop: "Stop",
      plays: (length: string) => `Dure ${length}`,
      fadeIn: "Fondu à l’entrée",
      fadeOut: "Fondu à la sortie",
      off: "désactivé",
      seconds: (seconds: number) =>
        seconds === 0 ? "désactivé" : `${seconds.toFixed(1).replace(".", ",")} s`,
      gain: "Volume",
      quieter: "Plus faible",
      louder: "Plus fort",
      db: (db: number) =>
        db === 0
          ? "comme dans le fichier"
          : `${db > 0 ? "+" : "−"}${Math.abs(db).toFixed(1).replace(".", ",")} dB`,
      normalize: "Normaliser",
      normalizeHint: "Le moment le plus fort monte presque à la limite, sans distorsion",
      measuring: "Mesure du volume…",
      reset: "Comme dans le fichier",
    },
    writeTags: "Écrire aussi dans le fichier",
    writeHint: "Uniquement dans la copie de Cloudify — ton original n’est pas modifié",
    notWritable: (format: string) =>
      `Écriture impossible dans le ${format.toUpperCase()} pour l’instant — les modifications sont gardées dans Cloudify`,
    remembered:
      "C’est ton propre fichier, pas une copie : les modifications ne sont gardées que dans Cloudify et le fichier n’est pas modifié",
    copiedFrom: (path: string) => `Copie dans Cloudify · depuis ${path}`,
    lies: (path: string) => `Se trouve ici : ${path}`,
    missing: "Le fichier n’est plus là",
    save: "Enregistrer",
    cancel: "Annuler",
    saved: (title: string, written: boolean) =>
      written ? `« ${title} » enregistré — dans le fichier aussi` : `« ${title} » enregistré`,
    noCoverInFile: "Le fichier lui-même n’a pas de pochette — le titre reste sans pochette",
    badPicture: "Cette image ne convient pas : il faut un JPG ou un PNG jusqu’à 20 Mo",
    failed: "Pas enregistré : le dossier de l’app ne s’est pas ouvert",
    unreadable: "Impossible d’ouvrir ce fichier",
  },
};
