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
  proxy: {
    title: "Nach Land gesperrte Titel",
    about:
      "Wenn SoundCloud einen Titel in deiner Region nicht herausgibt, kann Cloudify es noch einmal über deinen eigenen Proxy versuchen (ein Vermittler im Netz). Nur für solche Titel und nur, wenn du es einschaltest; alles andere geht direkt.",
    switchName: "Über den Proxy versuchen",
    switchHint:
      "Schalte es nur ein, wenn du diesen Proxy nutzen darfst. Cloudify sucht und liefert keine Proxys.",
    addressName: "Proxy-Adresse",
    addressNone: "Zum Beispiel socks5://127.0.0.1:1080 oder http://name:passwort@host:port.",
    placeholder: "socks5://127.0.0.1:1080",
    save: "Speichern",
    forget: "Entfernen",
    test: "Testen",
    testing: "Teste …",
    works: "SoundCloud antwortet über den Proxy.",
    listNote:
      "Mit eingeschaltetem Proxy sind solche Titel nicht grau: Ein Klick versucht erst den normalen Weg, dann den Proxy. Der Mix wählt sie nie von selbst.",
    addressSaved: (shown: string) =>
      `Gespeichert: ${shown}. Benutzername und Passwort, falls vorhanden, liegen im sicheren Speicher und kommen nie ins Fenster zurück.`,
    failed: (why: string) => `Es hat nicht geklappt: ${why}`,
  },
};
