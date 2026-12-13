import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { frPlural } from "@/i18n/plural";

const fr = (n: number) => countIn("fr", n);
const frTracks = (n: number) => `${fr(n)} ${frPlural(n, ["titre", "titres"])}`;

const LANGS: Partial<Record<string, string>> = {
  ru: "en russe",
  en: "en anglais",
  uk: "en ukrainien",
  de: "en allemand",
  fr: "en français",
  es: "en espagnol",
  it: "en italien",
  ja: "en japonais",
  ko: "en coréen",
  none: "instrumental",
};

export const assistant: Words["assistant"] = {
  title: "Assistant",
  open: "Assistant",
  openHint: "Assistant : demande ce que tu veux avec tes mots (⌘J)",
  label: "Qu’est-ce que je fais ?",
  placeholder: "Demande ce que tu veux…",
  send: "Envoyer",
  clear: "Recommencer la conversation",
  lead: "Écris comme à un ami : quoi mettre et pour quelle humeur, quoi faire de tes likes et playlists, où aller, quoi activer dans les réglages. Avant tout ce qui ne peut pas être annulé, je te demanderai.",
  examples: [
    "De la phonk pour le sport, que du nouveau",
    "Supprime tous mes likes de septembre 2025",
    "Fais une playlist « Route » de 40 minutes avec mon mix",
    "Qui j’ai le plus écouté ce mois-ci ?",
    "Pourquoi ce titre passe ?",
  ],
  thinking: "Je réfléchis…",
  more: (n: number) => `Encore ${frTracks(n)}`,
  fewer: "Afficher moins",
  cancel: "Annuler",
  cancelled: "annulé",
  undo: "Annuler",
  playIt: "Lire",
  connect: "Connecter une IA",
  connectHint:
    "Sans IA, je ne comprends que des mots simples sur l’humeur. Avec elle, tout : likes, playlists, réglages.",
  byRules: "J’ai compris ce que j’ai pu sans IA :",
  triedRules: "J’ai fait comme j’ai compris moi-même :",
  failed: "Impossible de demander à l’IA.",
  stepFailed: "Cette étape n’a pas marché.",
  unclear: "Je n’ai pas compris quoi faire exactement.",
  nothingPlays: "Rien ne passe en ce moment.",
  nothingToPlay: "Rien à lire : ces titres ne passent pas ici.",
  likesFailed: "Impossible de charger tes likes.",
  diaryFailed: "Impossible de lire le journal.",
  opened: "Ouvert.",
  searched: (query: string) => `Je cherche « ${query} ».`,
  now: (title: string, artist: string, genre: string) =>
    `En ce moment : « ${title} » de ${artist}${genre ? `, ${genre}` : ""}.`,
  filter: {
    likes: "likes",
    played: "ce que tu as écouté",
    between: (from: string, to: string) => `du ${from} au ${to}`,
    since: (from: string) => `depuis le ${from}`,
    until: (to: string) => `jusqu’au ${to}`,
    neverFinished: "jamais écoutés jusqu’au bout",
    longer: (minutes: number) => `plus de ${fr(minutes)} min`,
    shorter: (minutes: number) => `moins de ${fr(minutes)} min`,
    limit: (n: number, oldest: boolean) => `${oldest ? "les premiers" : "les derniers"} ${fr(n)}`,
  },
  mix: {
    genres: (genres: string) => `plus de ${genres}`,
    only: (genres: string) => `que du ${genres}`,
    without: (genres: string) => `sans ${genres}`,
    language: (code: string) => LANGS[code] ?? code,
    tempo: { slow: "plus lent", mid: "tempo moyen", fast: "plus rapide" },
    tuned: (parts: string) => `Mix : ${parts}.`,
    playing: "Ton mix est lancé.",
    undone: "Ton mix est revenu comme avant.",
    notReady: "Le mix se compose encore, réessaie dans quelques secondes.",
    resetAsk:
      "Réinitialiser le mix ? Les clics, les curseurs et « pour aujourd’hui » repartent de zéro ; le journal reste.",
    resetYes: "Réinitialiser",
    resetDone: "Le mix est réinitialisé.",
  },
  play: {
    likes: (n: number) => `Tes likes en aléatoire : ${frTracks(n)}.`,
    artist: (name: string) => `Les titres populaires de ${name} sont lancés.`,
    playlist: (title: string) => `« ${title} » est lancé.`,
    track: (title: string, artist: string) =>
      `« ${title} »${artist ? ` de ${artist}` : ""} est lancé, puis des titres proches.`,
    found: (n: number, what: string) =>
      `${frTracks(n)} ${frPlural(n, ["lancé", "lancés"])} : ${what}.`,
    radio: (title: string) => `La radio de « ${title} » est lancée.`,
    top: (period: string) => `Ce que tu as le plus écouté ${period} est lancé.`,
  },
  notFound: {
    artist: (name: string) => `Artiste « ${name} » introuvable.`,
    artistTracks: (name: string) => `Rien à lire chez ${name}.`,
    playlist: (name: string) => `Playlist « ${name} » introuvable.`,
    playlistTracks: (title: string) => `Rien à lire dans « ${title} ».`,
    track: (name: string) => `Titre « ${name} » introuvable.`,
    mine: (name: string) => (name ? `Tu n’as pas de playlist « ${name} ».` : "Quelle playlist ?"),
  },
  player: {
    volume: (percent: number) => `Volume ${fr(percent)} %.`,
    paused: "En pause.",
    resumed: "Ça repart.",
    next: "Suivant.",
    previous: "Précédent.",
    shuffleOn: "Mélangé.",
    shuffleOff: "Lecture dans l’ordre.",
    repeat: {
      off: "La répétition est désactivée.",
      all: "Je répète la file d’attente.",
      one: "Je répète ce titre.",
    },
    seek: (seconds: number) =>
      `Passé à ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}.`,
    speed: (speed: number) => `Vitesse ${String(speed).replace(".", ",")}×.`,
    sleep: (minutes: number) => `La musique s’arrête dans ${fr(minutes)} min.`,
    sleepOff: "La minuterie est désactivée.",
    queued: (title: string) => `« ${title} » passe juste après.`,
    cleared: "La suite est vidée.",
  },
  library: {
    liked: (title: string) => `« ${title} » liké.`,
    unliked: (title: string) => `« ${title} » retiré de tes likes.`,
    unlikeAsk: (n: number, what: string) => `Retirer ${frTracks(n)} de tes likes (${what}) ?`,
    unlikeYes: "Retirer",
    unlikedMany: (n: number) =>
      `${frTracks(n)} ${frPlural(n, ["retiré", "retirés"])} de tes likes.`,
    likedBack: (n: number) => `${frTracks(n)} remis dans tes likes.`,
    newPlaylist: "Nouvelle playlist",
    made: (title: string, n: number) =>
      `Playlist « ${title} » créée : ${frTracks(n)}. Toi seul peux la voir.`,
    writeFailed: "SoundCloud ne m’a pas laissé faire. Réessaie un peu plus tard.",
    added: (n: number, title: string) =>
      `${frTracks(n)} ${frPlural(n, ["ajouté", "ajoutés"])} à « ${title} ».`,
    deleteAsk: (title: string, n: number) =>
      `Supprimer la playlist « ${title} » (${frTracks(n)}) ? Impossible de la récupérer ensuite.`,
    deleteYes: "Supprimer",
    deleted: (title: string) => `La playlist « ${title} » est supprimée.`,
    renamed: (from: string, to: string) => `« ${from} » s’appelle maintenant « ${to} ».`,
    followed: (name: string) => `Tu suis maintenant ${name}.`,
    unfollowAsk: (name: string) => `Ne plus suivre ${name} ?`,
    unfollowYes: "Ne plus suivre",
    unfollowed: (name: string) => `Tu ne suis plus ${name}.`,
    reposted: (title: string) => `« ${title} » reposté.`,
  },
  found: {
    none: (what: string) => `Rien trouvé : ${what}.`,
    count: (n: number, what: string) => `${frTracks(n)} : ${what}.`,
  },
  top: {
    empty: "Le journal n’a encore aucune écoute pour cette période.",
    periods: {
      week: "cette semaine",
      month: "ce mois-ci",
      year: "cette année",
      all: "depuis toujours",
    },
    plays: (n: number) => `${fr(n)} ${frPlural(n, ["écoute", "écoutes"])}`,
    artists: (period: string) => `Qui tu as le plus écouté ${period} :`,
    genres: (period: string) => `Les genres que tu as écoutés ${period} :`,
    tracks: (period: string) => `Les titres que tu as le plus écoutés ${period} :`,
  },
  why: {
    notMix: (title: string) =>
      `« ${title} » ne vient pas de ton mix : tu l’as lancé toi-même ou depuis une liste.`,
    line: (title: string, why: string) => `« ${title} » : ${why}`,
  },
  settings: {
    nightOn: "Le mode nuit est activé.",
    nightOff: "Le mode nuit est désactivé.",
    levelOn: "Le volume uniforme est activé.",
    levelOff: "Le volume uniforme est désactivé.",
    eqOn: "L’égaliseur est activé.",
    eqOff: "L’égaliseur est désactivé.",
    crossfade: (seconds: number) => `Fondu enchaîné : ${fr(seconds)} s.`,
    crossfadeOff: "Le fondu enchaîné est désactivé.",
    preset: (name: string) => `Égaliseur : ${name}.`,
    drawing: {
      auto: "Affichage : décide tout seul.",
      full: "Affichage : complet.",
      light: "Affichage : léger.",
    },
  },
};
