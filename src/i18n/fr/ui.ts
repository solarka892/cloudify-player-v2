import type { Words } from "@/i18n";

export const ui: Words["ui"] = {
  errors: {
    network: "Impossible de joindre SoundCloud. Vérifie ta connexion internet.",
    unauthorized:
      "La connexion a expiré : SoundCloud n’accepte plus l’ancienne clé. Connecte-toi de nouveau.",
    "sign-in-required": "Connecte-toi d’abord à SoundCloud.",
    "bot-filtered":
      "SoundCloud a bloqué la demande : sa protection anti-robots s’est déclenchée. Ta connexion n’est pas en cause.",
    forbidden: "SoundCloud n’a pas autorisé l’accès à cela.",
    "not-found": "Ce contenu n’est plus sur SoundCloud.",
    "rate-limited": "SoundCloud te demande d’attendre : trop de requêtes d’affilée.",
    "not-available":
      "Ça ne se lira pas ici : SoundCloud ne diffuse pas ce titre dans ta région ou sans protection contre la copie.",
    "client-id": "Connexion impossible : SoundCloud a changé quelque chose de son côté.",
    "invalid-input": "Ça ne ressemble pas à une clé de connexion SoundCloud.",
    keychain: "Le système n’a pas voulu enregistrer la connexion dans le trousseau.",
    storage: "Le fichier du journal sur cet ordinateur ne peut pas être ouvert ou modifié.",
    decode: "La réponse de SoundCloud n’avait aucun sens.",
    api: "La réponse de SoundCloud n’avait aucun sens.",
  },
  badges: {
    blocked: "indisponible dans ta région",
    unplayable: "ne se lit pas ici",
    protected: "protégé par le label",
    preview: "Go+ · 30 s",
  },
};
