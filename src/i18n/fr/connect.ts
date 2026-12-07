import type { Words } from "@/i18n";

export const connect: Words["connect"] = {
  title: "Connexions",
  lastfm: {
    title: "Last.fm",
    about:
      "Inscrit dans ton profil Last.fm ce que tu écoutes. Ça marche avec ta propre clé : Cloudify n’en a pas.",
    keys: "Clé et secret",
    keysSaved:
      "La clé et le secret sont gardés dans le stockage sécurisé du système. Ils ne reviennent jamais dans la fenêtre.",
    keysNone:
      "Une clé est gratuite sur last.fm/api/account/create (appelle l’appli comme tu veux). Elle et le secret ne sont que dans le stockage sécurisé du système.",
    keyPlaceholder: "API key",
    secretPlaceholder: "Shared secret",
    save: "Enregistrer",
    signIn: "Se connecter",
    signInHint: "last.fm s’ouvre : autorise l’accès et reviens ici.",
    waiting: "J’attends que tu autorises l’accès sur last.fm…",
    allowed: "J’ai autorisé",
    notYet:
      "last.fm n’a pas encore ton autorisation. Autorise-la sur la page ouverte et appuie encore.",
    connectedAs: (user: string) => `Connecté : ${user}`,
    queued: (n: number) => (n > 0 ? `· en attente d’envoi : ${n}` : ""),
    disconnect: "Déconnecter",
    disconnectHint: "Oublie la clé, le secret et la connexion.",
    rules:
      "Une écoute est inscrite quand la moitié du titre ou 4 minutes ont été entendues ; les titres de moins de 30 secondes ne comptent pas. Seuls l’artiste, le titre, la durée et l’heure de début partent — rien d’autre.",
    failed: (why: string) => `Last.fm n’a pas répondu : ${why}`,
  },
  discord: {
    title: "Discord",
    switchName: "Montrer sur Discord ce qui joue",
    switchHint:
      "« Écoute … » sur ton profil Discord : le titre, l’artiste, la pochette et l’heure. Ça passe par l’appli Discord de cet ordinateur, qui doit être lancée.",
    idName: "ID de l’application Discord",
    idHint:
      "Crée une application sur discord.com/developers/applications et colle son Application ID — ce n’est pas un secret.",
    idPlaceholder: "Application ID",
    needsId: "Activé, mais il n’y a pas d’ID d’application : le statut ne s’affichera pas.",
  },
};
