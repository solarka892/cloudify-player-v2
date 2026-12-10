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
  disclaimer: "Inoffizieller Client. Nicht mit SoundCloud verbunden. Nutzung auf eigene Gefahr.",
  pitch:
    "Deine Likes, deine Playlists und ein Mix aus dem, was du hörst – in einem eigenen Fenster, ohne Tabs und ohne Werbung.",
  expired:
    "Die Anmeldung ist abgelaufen: SoundCloud akzeptiert den alten Schlüssel nicht mehr. Melde dich neu an.",
  signIn: "Mit SoundCloud anmelden",
  viaBrowser: "Mit einem Browser",
  viaToken: "Schlüssel von Hand einfügen",
  guest: {
    go: "Ohne Konto weiter",
    hint: "Eigene Dateien und Downloads, ohne SoundCloud. Anmelden geht später im Avatar-Menü.",
    name: "Gast",
    signIn: "Bei SoundCloud anmelden",
  },
  privacy:
    "Dein Passwort gibst du auf der Website von SoundCloud ein – die App sieht es nie. Cloudify behält nur den Anmeldeschlüssel, im Schlüsselbund deines Systems, und schickt ihn nur an SoundCloud.",
  window: {
    title: "Bei SoundCloud anmelden",
    waiting: "Warte auf die Anmeldung im SoundCloud-Fenster …",
    opening:
      "Die Anmeldeseite von SoundCloud öffnet sich. Melde dich dort wie gewohnt an – das Fenster schließt sich von selbst.",
    closed:
      "Das Fenster wurde geschlossen, bevor du dich angemeldet hast. Du kannst es noch einmal versuchen.",
    closedCaptcha:
      "Das Fenster wurde geschlossen, bevor du dich angemeldet hast. Wenn ein Captcha im Weg war, melde dich mit einem Browser an.",
    linuxCaptcha:
      "Unter Linux stößt das SoundCloud-Fenster oft auf ein Captcha, das sich nicht lösen lässt. Dann melde dich mit einem Browser an oder füge einen Schlüssel ein.",
  },
  token: {
    label: "Anmeldeschlüssel",
    cookie: "(das Cookie oauth_token)",
    checking: "Wird geprüft …",
    submit: "Anmelden",
    hint: "Auf soundcloud.com, wo du schon angemeldet bist: Entwicklertools → Application (oder Speicher) → Cookies → soundcloud.com → der Wert von oauth_token.",
    refused:
      "SoundCloud hat diesen Schlüssel nicht akzeptiert – wahrscheinlich ist er abgelaufen. Kopiere einen frischen.",
  },
  browser: {
    intro:
      "Cloudify öffnet soundcloud.com in deinem Browser. Melde dich dort wie gewohnt an – die Anmeldung wird von selbst erkannt. Wenn du dort schon angemeldet bist, geht alles sofort.",
    looking: "Suche nach Browsern …",
    none: "Hier gibt es keinen Browser, mit dem du dich anmelden könntest. Firefox reicht – oder melde dich über das SoundCloud-Fenster an.",
    names: { ...BROWSERS, yandex: "Yandex Browser" },
    states: {
      ready: "Bereit zur Anmeldung",
      "needs-access": "macOS versteckt seine Dateien – „Vollständiger Festplattenzugriff“ nötig",
      "never-opened": "Noch nie geöffnet – öffne ihn mindestens einmal",
      encrypted: "Geht nicht: Er verschlüsselt seine Anmeldung, daher lässt sie sich nicht lesen",
    },
    waiting: (browser: string) => `Warte auf die Anmeldung in ${browser} …`,
    signInWith: (browser: string) => `Mit ${browser} anmelden`,
    signIn: "Anmelden",
    openSettings: "Einstellungen öffnen",
    diskAccess:
      "„Vollständiger Festplattenzugriff“ steht in den Systemeinstellungen unter „Datenschutz & Sicherheit“. Schalte Cloudify dort ein und komm zurück; wenn das nicht hilft, starte es neu.",
    diskAccessDev:
      "Solange Cloudify aus einem Terminal läuft, braucht das Terminal selbst den Zugriff.",
    noDiskAccess:
      "macOS hat Cloudify nicht erlaubt, die Dateien des Browsers zu lesen. Gib ihm den vollständigen Festplattenzugriff – die Schaltfläche ist oben.",
    notOpened:
      "Der Browser hat sich nicht geöffnet. Versuche es noch einmal oder melde dich anders an.",
    timedOut:
      "In zehn Minuten ist keine Anmeldung aufgetaucht. Du kannst es noch einmal versuchen.",
  },
  unreachable: {
    offline: "Offline",
    busy: "Moment mal",
    kept: (why: string) =>
      `${why} Du bist weiterhin angemeldet – sobald SoundCloud antwortet, ist alles wieder da.`,
    retry: "Nochmal versuchen",
  },
};
