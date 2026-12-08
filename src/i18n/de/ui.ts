import type { Words } from "@/i18n";

export const ui: Words["ui"] = {
  errors: {
    network: "SoundCloud ist nicht erreichbar. Prüfe deine Internetverbindung.",
    unauthorized:
      "Die Anmeldung ist abgelaufen: SoundCloud akzeptiert den alten Schlüssel nicht mehr. Melde dich neu an.",
    "sign-in-required": "Melde dich zuerst bei SoundCloud an.",
    "bot-filtered":
      "SoundCloud hat blockiert: Der Bot-Schutz hat angeschlagen. Deine Anmeldung ist in Ordnung.",
    forbidden: "SoundCloud hat den Zugriff darauf nicht erlaubt.",
    "not-found": "Das gibt es auf SoundCloud nicht mehr.",
    "rate-limited": "SoundCloud bittet dich zu warten: zu viele Anfragen hintereinander.",
    "not-available":
      "Das lässt sich hier nicht abspielen: SoundCloud liefert den Titel in deiner Region oder ohne Kopierschutz nicht aus.",
    "client-id": "Verbindung fehlgeschlagen: SoundCloud hat auf seiner Seite etwas geändert.",
    "invalid-input": "Das sieht nicht nach einem SoundCloud-Anmeldeschlüssel aus.",
    keychain: "Das System wollte die Anmeldung nicht im Schlüsselbund speichern.",
    storage: "Die Tagebuch-Datei auf diesem Computer lässt sich nicht öffnen oder beschreiben.",
    decode: "Die Antwort von SoundCloud war nicht verständlich.",
    api: "Die Antwort von SoundCloud war nicht verständlich.",
  },
  badges: {
    blocked: "nicht in deiner Region",
    unplayable: "nicht abspielbar",
    protected: "vom Label geschützt",
    preview: "Go+ · 30 Sek.",
  },
};
