import type { Words } from "@/i18n";

/** Browsers by their own names: never translated. */
const BROWSERS = {
  firefox: "Firefox",
  librewolf: "LibreWolf",
  waterfox: "Waterfox",
  zen: "Zen",
  floorp: "Floorp",
  safari: "Safari",
  chrome: "Google Chrome",
  edge: "Microsoft Edge",
  brave: "Brave",
  arc: "Arc",
  opera: "Opera",
  vivaldi: "Vivaldi",
  chromium: "Chromium",
};

export const session: Words["session"] = {
  disclaimer: "Client non officiel. Aucun lien avec SoundCloud. À utiliser à tes risques.",
  pitch:
    "Tes J’aime, tes playlists et un mix de ce que tu écoutes — dans une fenêtre à part, sans onglets et sans pubs.",
  expired:
    "La connexion a expiré : SoundCloud n’accepte plus l’ancienne clé. Connecte-toi de nouveau.",
  signIn: "Se connecter avec SoundCloud",
  viaBrowser: "Avec un navigateur",
  viaToken: "Coller une clé à la main",
  guest: {
    go: "Continuer sans compte",
    hint: "Tes fichiers et téléchargements, sans SoundCloud. Connecte-toi plus tard depuis le menu de l’avatar.",
    name: "Invité",
    signIn: "Se connecter à SoundCloud",
  },
  privacy:
    "Tu tapes ton mot de passe sur le site de SoundCloud — l’app ne le voit jamais. Cloudify ne garde que la clé de connexion, dans le trousseau de ton système, et ne l’envoie qu’à SoundCloud.",
  window: {
    title: "Connexion à SoundCloud",
    waiting: "En attente de la connexion dans la fenêtre SoundCloud…",
    opening:
      "La page de connexion de SoundCloud va s’ouvrir. Connecte-toi comme d’habitude — la fenêtre se fermera toute seule.",
    closed: "La fenêtre s’est fermée avant ta connexion. Tu peux réessayer.",
    closedCaptcha:
      "La fenêtre s’est fermée avant ta connexion. Si un captcha t’a bloqué, connecte-toi avec un navigateur.",
    linuxCaptcha:
      "Sous Linux, la fenêtre SoundCloud tombe souvent sur un captcha impossible à passer. Dans ce cas, connecte-toi avec un navigateur ou colle une clé.",
  },
  token: {
    label: "Clé de connexion",
    cookie: "(le cookie oauth_token)",
    checking: "Vérification…",
    submit: "Se connecter",
    hint: "Sur soundcloud.com, où tu es déjà connecté : outils de développement → Application (ou Stockage) → Cookies → soundcloud.com → la valeur de oauth_token.",
    refused:
      "SoundCloud n’a pas accepté cette clé — elle a sûrement expiré. Copies-en une nouvelle.",
  },
  browser: {
    intro:
      "Cloudify va ouvrir soundcloud.com dans ton navigateur. Connecte-toi comme d’habitude — la connexion est détectée toute seule. Si tu y es déjà connecté, tout se fait d’un coup.",
    looking: "Recherche des navigateurs…",
    none: "Il n’y a aucun navigateur d’où se connecter ici. Firefox fera l’affaire — ou connecte-toi via la fenêtre SoundCloud.",
    names: { ...BROWSERS, yandex: "Yandex Browser" },
    states: {
      ready: "Prêt pour la connexion",
      "needs-access": "macOS cache ses fichiers — l’accès complet au disque est nécessaire",
      "never-opened": "Jamais ouvert — ouvre-le au moins une fois",
      encrypted: "Ne marchera pas : il chiffre sa connexion, impossible de la lire",
    },
    waiting: (browser: string) => `En attente de la connexion dans ${browser}…`,
    signInWith: (browser: string) => `Se connecter avec ${browser}`,
    signIn: "Se connecter",
    openSettings: "Ouvrir les réglages",
    diskAccess:
      "« Accès complet au disque » se trouve dans Réglages Système, sous « Confidentialité et sécurité ». Active Cloudify là-bas et reviens ; si ça ne suffit pas, redémarre-le.",
    diskAccessDev:
      "Tant que Cloudify tourne depuis un terminal, c’est le terminal lui-même qui a besoin de l’accès.",
    noDiskAccess:
      "macOS n’a pas laissé Cloudify lire les fichiers du navigateur. Donne-lui l’accès complet au disque — le bouton est au-dessus.",
    notOpened: "Le navigateur ne s’est pas ouvert. Réessaie ou connecte-toi autrement.",
    timedOut: "Aucune connexion détectée en dix minutes. Tu peux réessayer.",
  },
  unreachable: {
    offline: "Hors ligne",
    busy: "Un instant",
    kept: (why: string) =>
      `${why} Tu es toujours connecté — dès que SoundCloud répondra, tout reviendra.`,
    retry: "Réessayer",
  },
};
