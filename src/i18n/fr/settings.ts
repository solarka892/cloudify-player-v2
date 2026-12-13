import type { Words } from "@/i18n";

export const settings: Words["settings"] = {
  title: "Réglages",
  lead: "L’apparence de Cloudify, son son et ce qu’il garde. Tout change tout de suite et est mémorisé sur cet ordinateur.",
  sectionsLabel: "Sections des réglages",
  whatIs: (name: string) => `Qu’est-ce que c’est: ${name}`,
  openSettings: "Réglages",
  placeLine: "Section des réglages",
  inSettings: (section: string) => `Réglages · ${section}`,
  sectionPart: (section: string) => `La section « ${section} »`,
  sections: {
    look: "Apparence",
    sound: "Son et lecture",
    storage: "Stockage et confidentialité",
    app: "Fenêtre et touches",
    appAndroid: "Réinitialisation",
    about: "À propos",
  },
  look: {
    themeAndLanguage: "Thème et langue",
    themeHint:
      "Le thème clair, c’est la même pièce avec sa lumière, mais de jour. « En cours de lecture » reste toujours sombre.",
    languageHint:
      "Change tout de suite. Ce qui est déjà écrit — le journal, les noms de files d’attente — reste dans sa langue.",
    icon: "Icône du Dock",
    light: "Lumière",
    pageLight: "Lumière sur les pages",
    pageLightHint:
      "La bande de lumière derrière le grand mot de l’accueil, de la bibliothèque, de la recherche, du journal et d’ici. Ses couleurs viennent toujours de la pochette.",
    pageLights: { soft: "Douce", medium: "Moyenne", full: "Vive" },
    fullLight: "Lumière dans « En cours de lecture »",
    fullLightHint:
      "Halo, ce sont les trois couleurs de la pochette ; pochette, c’est l’image elle-même, floutée sur tout l’écran.",
    fullLights: { glow: "Halo", cover: "Pochette" },
    fullStrength: "Intensité",
    fullStrengthHint: "Uniquement pour la lumière choisie ci-dessus.",
    quiet: "plus douce",
    bright: "plus vive",
    fullSide: "Côté droit de « En cours de lecture »",
    fullSideHint: "Ce qui se trouve à côté de la pochette quand la fenêtre est en plein écran.",
    fullSides: { lyrics: "Paroles", visualizer: "Visualiseur" },
    motionAndNames: "Mouvement et noms",
    motion: "Réduire les animations",
    motionHint:
      "Les panneaux apparaissent sans glisser, les pochettes ne défilent pas, la lumière reste immobile. « Système » suit le réglage de l’ordinateur.",
    motionSystemOn: "L’ordinateur lui-même demande moins d’animations en ce moment.",
    haptics: "Vibrations",
    hapticsHint: "Un léger retour sous le doigt : boutons, balayages, j’aime.",
    trackView: "Titres",
    trackViewHint:
      "L’aspect des listes de titres : un mur de pochettes ou des lignes, comme dans l’app SoundCloud.",
    trackViews: { covers: "Pochettes", list: "Liste" },
    motions: { system: "Système", reduce: "Toujours moins" },
    drawing: "Affichage",
    drawingHint:
      "Léger : sans lumière animée, sans flou sous les panneaux ni grain, pour les ordinateurs où la fenêtre s’affiche lentement. « Automatique » l’active quand la fenêtre rame visiblement.",
    drawingFound: "La fenêtre s’affichait trop lentement : l’affichage léger est activé.",
    drawings: { auto: "Automatique", full: "Complet", light: "Léger" },
    percent: (value: number) => `${Math.round(value * 100)} %`,
  },
  sound: {
    playback: "Lecture",
    speed: "Vitesse",
    speedHint:
      "Plus vite, c’est aussi plus aigu, comme un disque. La vitesse est mémorisée jusqu’au prochain démarrage.",
    sleep: "Minuteur de sommeil",
    sleepHint:
      "La musique se met en pause toute seule — après un moment ou à la fin du titre. Le minuteur ne survit pas à un redémarrage.",
    sleepLeft: (minutes: number) => `${minutes} min restantes`,
    sleepLeftTrack: "S’arrête à la fin de ce titre",
    intoSelection: "Quand une file se termine — le mix",
    intoSelectionHint:
      "Tes J’aime, une playlist ou un album arrivés au bout — le mix continue à partir de ce que tu viens d’entendre. Désactive-le et la musique s’arrête simplement.",
    pauseOnUnplug: "Pause quand le casque est débranché",
    pauseOnUnplugHint:
      "Casque débranché, Bluetooth ou USB perdu — la musique se met en pause au lieu de sortir des haut-parleurs. Pas encore sous Linux.",
    selection: "« Mix »",
    selectionHint: "La part de familier et de nouveau, et d’où viennent les titres.",
    openSelection: "Régler le mix",
    soundKey: "Les mêmes commandes s’ouvrent depuis le lecteur — le bouton « Son » ou la touche E.",
  },
  storage: {
    here: "Sur cet ordinateur",
    diary: "Journal",
    diaryUnread: "Le journal est illisible — ses réglages apparaîtront dès qu’il s’ouvrira.",
    privacy: "Confidentialité",
    whereTo: "Où va Cloudify",
    whereToText:
      "Uniquement vers SoundCloud, vers LRCLIB pour les paroles et — si tu les actives toi-même — vers Open-Meteo pour la météo et vers iTunes, Deezer et MusicBrainz pour les originaux des ré-uploads. L’app n’a pas de serveur à elle ; rien n’est envoyé au développeur. Avec la synchronisation activée, les réglages, tes fichiers et le journal vont aussi dans le dossier du cloud que tu as choisi. Last.fm et Discord, seulement si tu les as connectés toi-même. Via ton propre proxy, seulement pour un titre fermé par pays et seulement si tu en as indiqué un et activé.",
    catalog: "Chercher l’original des ré-uploads",
    catalogHint:
      "Pour un ré-upload, interroge les catalogues d’iTunes (Apple), de Deezer et de MusicBrainz pour trouver le vrai nom, l’album et la pochette. Seuls le titre, l’artiste et la durée sortent — rien sur toi ni sur ton compte. Désactivé tant que tu ne l’actives pas.",
    signIn: "Connexion",
    signInText:
      "La clé de connexion est gardée dans le stockage sécurisé du système (le Trousseau sur Mac), pas dans des fichiers. Se déconnecter l’efface.",
  },
  app: {
    mini: "Mini-lecteur",
    miniOnMinimize: "Réduire vers le mini-lecteur",
    miniOnMinimizeHint:
      "Réduis la fenêtre pendant qu’un titre joue — un petit lecteur apparaît alors au-dessus de toutes les fenêtres. Son bouton « Retour » ramène la grande fenêtre.",
    keys: "Touches",
    globalKeys: "Touches depuis n’importe où",
    globalKeysHint:
      "Lecture et pause, titres et mini-lecteur — même quand Cloudify n’est pas au premier plan. Désactive-le si une autre app a besoin de ces touches.",
    allKeys: "Tous les raccourcis clavier",
    allKeysHint: "Espace, flèches, lettres — l’aide pour chaque touche de la fenêtre.",
    showKeys: "Afficher",
    settingsKey: "Cette page",
    settingsKeyHint: "S’ouvre depuis le menu du compte, la ligne de commande et avec ces touches.",
    reset: "Réinitialiser les réglages",
    resetHint:
      "Thème, lumière, son, vitesse, mix et tout ce qui est sur cette page — comme au premier démarrage. La langue, le journal, les téléchargements et la connexion restent.",
    resetAsk: "Remettre tous les réglages comme avant ?",
    resetYes: "Réinitialiser",
    resetNo: "Non",
    resetDone: "Les réglages sont comme au premier démarrage",
  },
  about: {
    drawTitle: "Comment la fenêtre s’affiche",
    drawText:
      "Si la lumière ou la fenêtre rame, envoie ces lignes : elles montrent où est le problème.",
    gpu: "Carte graphique",
    fps: "Images par seconde",
    fpsHidden: "La fenêtre est cachée : non compté",
    unknown: "ne le dit pas",
    measuring: "Je compte…",
    measureAgain: "Mesurer à nouveau",
    liteOn: "L’affichage léger est activé",
    version: (version: string) => `Version ${version}`,
    versionUnknown: "Version inconnue",
    openSource: "Open source",
    openSourceText:
      "Cloudify est écrit au grand jour : le code, la liste des tâches et tout ce qui a planté sont sur GitHub. Licence MIT.",
    home: "Page du projet",
    issues: "Signaler un problème",
    license: "Licence",
    openFailed: "Le navigateur ne s’est pas ouvert",
    thanks: "Remerciements",
    thanksText:
      "Les polices Unbounded et Manrope (SIL Open Font License) sont incluses dans l’app. Les paroles viennent de LRCLIB, la météo d’Open-Meteo. La musique et tout ce qui va avec — SoundCloud.",
  },
};
