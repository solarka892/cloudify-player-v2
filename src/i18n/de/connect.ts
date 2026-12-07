import type { Words } from "@/i18n";

export const connect: Words["connect"] = {
  title: "Verbindungen",
  lastfm: {
    title: "Last.fm",
    about:
      "Schreibt in dein Last.fm-Profil, was du hörst. Es läuft mit deinem eigenen Schlüssel: Cloudify hat keinen eigenen.",
    keys: "Schlüssel und Secret",
    keysSaved:
      "Schlüssel und Secret liegen im sicheren Speicher des Systems. Ins Fenster kommen sie nie zurück.",
    keysNone:
      "Einen Schlüssel gibt es kostenlos unter last.fm/api/account/create (nenne die App, wie du willst). Er und das Secret liegen nur im sicheren Speicher des Systems.",
    keyPlaceholder: "API key",
    secretPlaceholder: "Shared secret",
    save: "Speichern",
    signIn: "Anmelden",
    signInHint: "last.fm öffnet sich: Erlaube den Zugriff und komm hierher zurück.",
    waiting: "Warte, bis du den Zugriff bei last.fm erlaubst …",
    allowed: "Ich habe erlaubt",
    notYet:
      "last.fm hat deine Erlaubnis noch nicht. Erlaube sie auf der geöffneten Seite und drücke noch einmal.",
    connectedAs: (user: string) => `Verbunden: ${user}`,
    queued: (n: number) => (n > 0 ? `· wartet aufs Senden: ${n}` : ""),
    disconnect: "Trennen",
    disconnectHint: "Vergisst Schlüssel, Secret und Anmeldung.",
    rules:
      "Ein Titel wird gezählt, wenn die Hälfte oder 4 Minuten gehört wurden; Titel unter 30 Sekunden zählen nicht. Es gehen nur Künstler, Titel, Länge und Startzeit hinaus — sonst nichts.",
    failed: (why: string) => `Last.fm hat nicht geantwortet: ${why}`,
  },
  discord: {
    title: "Discord",
    switchName: "In Discord zeigen, was läuft",
    switchHint:
      "„Hört …“ in deinem Discord-Profil: Titel, Künstler, Cover und Zeit. Es läuft über die Discord-App auf diesem Computer, die laufen muss.",
    idName: "Discord-Anwendungs-ID",
    idHint:
      "Erstelle eine Anwendung auf discord.com/developers/applications und füge ihre Application ID ein — sie ist kein Geheimnis.",
    idPlaceholder: "Application ID",
    needsId: "Eingeschaltet, aber keine Anwendungs-ID — der Status erscheint nicht.",
  },
};
