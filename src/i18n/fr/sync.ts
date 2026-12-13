import type { Words } from "@/i18n";
import { frPlural } from "@/i18n/plural";

export const sync: Words["sync"] = {
  title: "Synchronisation",
  where: "Via quel cloud",
  whereLead:
    "Cloudify ne se connecte jamais à un cloud et ne demande jamais de mots de passe : il dépose ses fichiers dans un dossier que l’app du cloud synchronise déjà, et c’est elle qui les transporte vers tes autres ordinateurs.",
  phoneLead:
    "Le téléphone se connecte à ton Google Drive et tient à jour le dossier « Cloudify » de Mon Drive. Sur l'ordinateur, choisis Google Drive dans la synchronisation : le téléphone verra la même chose.",
  phoneFolder: "le dossier « Cloudify » de Mon Drive",
  directName: "Google Drive sans son application",
  directHint:
    "Cloudify va lui-même dans ton Google Drive, comme le téléphone — pas besoin de l’application Google Drive. Il faut ta propre clé Google : sur console.cloud.google.com, active l’API Google Drive, crée un client OAuth de type « Application de bureau » et ajoute-toi comme utilisateur test. Colle ici son ID et son secret — ils vont dans le trousseau du système.",
  directReady:
    "La clé est enregistrée. « Connecter » ouvre Google dans ton navigateur — autorise l’accès, et le dossier « Cloudify » de Mon Drive commence à se synchroniser.",
  clientId: "ID client",
  clientSecret: "Secret client",
  saveClient: "Enregistrer",
  forgetClient: "Oublier la clé",
  waitingBrowser: "J’attends le navigateur…",
  directFolder: "le dossier « Cloudify » de Mon Drive",
  connect: "Connecter",
  connecting: "Connexion…",
  notInstalled: (name: string) =>
    `Pas installé sur cet ordinateur. Installe l’app ${name} et connecte-toi : le cloud apparaîtra ici.`,
  otherFolder: "Un autre dossier…",
  otherFolderHint:
    "N’importe quel dossier que quelque chose garde synchronisé : Nextcloud, Syncthing, un lecteur réseau. Un dossier Cloudify y sera créé.",
  pickTitle: "Un dossier qu’un cloud garde synchronisé",
  connectedTo: (name: string) => `Connecté : ${name}`,
  ownFolder: "dossier perso",
  syncedAgo: (ago: string) => `Synchronisé ${ago}`,
  never: "Pas encore synchronisé",
  running: "Synchronisation…",
  progress: (part: string, done: number, total: number) =>
    total > 1 ? `Synchronisation de ${part} : ${done} sur ${total}` : `Synchronisation de ${part}`,
  unreachable:
    "Le dossier est introuvable : le cloud s’est déconnecté ou le disque est débranché. Tout reprendra dès son retour.",
  waiting: (count: number) =>
    `${count} ${frPlural(count, ["fichier", "fichiers"])} pas encore ${frPlural(count, ["téléchargé", "téléchargés"])} par le cloud — ${frPlural(count, ["il suivra", "ils suivront"])}`,
  now: "Synchroniser maintenant",
  show: "Afficher le dossier",
  disconnect: "Déconnecter",
  disconnectAsk:
    "Déconnecter ? Tout ce qui est sur cet ordinateur reste tel quel, et le dossier du cloud aussi. Reconnecte-toi pour continuer.",
  dontDisconnect: "Continuer la synchro",
  disconnected: "La synchronisation est désactivée — tout reste sur cet ordinateur",
  connected: (name: string) => `Connecté : ${name}. Synchronisation…`,
  what: "Ce qui est synchronisé",
  parts: {
    folder: "dossier",
    settings: "réglages",
    later: "Écouter plus tard",
    files: "mes fichiers",
    diary: "journal",
  },
  settingsRow: "Réglages",
  settingsHint:
    "Thème, langue, son et égaliseur, la sélection, vrais noms et le reste de cette page. Chaque ordinateur garde son propre volume.",
  laterRow: "Écouter plus tard",
  laterHint:
    "Une liste par compte ; retiré sur un ordinateur, un titre disparaît aussi des autres.",
  filesRow: "Mes fichiers",
  filesHint:
    "Les fichiers dont Cloudify garde une copie : l’audio, la pochette, le titre et les autres modifications, la façon dont ils sonnent. Les fichiers laissés là où ils sont restent sur cet ordinateur.",
  diaryRow: "Journal",
  diaryHint:
    "Chaque ordinateur ajoute à son propre fichier, les autres le reprennent sans compter une écoute deux fois. Effacé sur un, effacé sur tous.",
  privacyTitle: "Ce qui ne sort jamais",
  privacy:
    "Ta connexion SoundCloud et ta clé IA ne vont jamais dans le cloud : elles restent uniquement dans le trousseau de cet ordinateur.",
  devices: "Ordinateurs",
  others: "Autres ordinateurs",
  thisDevice: "Cet ordinateur",
  otherDevice: (ago: string) => `Synchronisé ${ago}`,
  noOthers: "Pas encore d’autres ordinateurs — connecte Cloudify au même dossier sur un autre.",
  reload: "Les réglages viennent d’un autre ordinateur",
  reloadNow: "Appliquer",
  problem: {
    title: "La synchronisation n’a pas abouti",
    short: "Synchro",
    text: (parts: string, why: string) => `Pas synchronisé : ${parts}. ${why}`,
    connect: "Impossible de connecter le dossier",
  },
};
