import type { Words } from "@/i18n";

export const settings: Words["settings"] = {
  title: "Einstellungen",
  lead: "Wie Cloudify aussieht, klingt und was es behält. Alles ändert sich sofort und wird auf diesem Computer gespeichert.",
  sectionsLabel: "Bereiche der Einstellungen",
  whatIs: (name: string) => `Was ist das: ${name}`,
  openSettings: "Einstellungen",
  placeLine: "Bereich der Einstellungen",
  inSettings: (section: string) => `Einstellungen · ${section}`,
  sectionPart: (section: string) => `Der Bereich „${section}“`,
  sections: {
    look: "Aussehen",
    sound: "Klang und Wiedergabe",
    storage: "Speicher und Datenschutz",
    app: "Fenster und Tasten",
    appAndroid: "Zurücksetzen",
    hearing: "Hören",
    about: "Über",
  },
  hearing: {
    lead: "Ein kleines neuronales Netz direkt auf diesem Computer hört die Titel, die du spielst – so kann der Mix Titel bringen, die so klingen wie das, was du zu Ende hörst. Nichts verlässt den Computer. Es ist ein Experiment.",
    download: (size: string) => `Neuronales Netz herunterladen (${size})`,
    downloading: "Lade das neuronale Netz herunter",
    cancel: "Abbrechen",
    failed: "Der Download hat nicht geklappt.",
    retry: "Noch mal versuchen",
    damaged: "Die Datei des neuronalen Netzes ist beschädigt – lade sie besser neu herunter.",
    redownload: "Neu herunterladen",
    remove: "Neuronales Netz löschen",
    removeFailed: "Löschen hat nicht geklappt.",
    note: (host: string, licence: string) => `Geladen von ${host}, Lizenz ${licence}.`,
  },
  look: {
    themeAndLanguage: "Design und Sprache",
    themeHint:
      "Hell ist derselbe Raum mit seinem Licht, nur bei Tag. „Läuft gerade“ ist immer dunkel.",
    languageHint:
      "Ändert sich sofort. Was schon geschrieben ist – das Tagebuch, Namen von Warteschlangen – bleibt in seiner Sprache.",
    icon: "Dock-Symbol",
    light: "Licht",
    pageLight: "Licht auf den Seiten",
    pageLightHint:
      "Das Lichtband hinter dem großen Wort auf Start, in der Bibliothek, in der Suche, im Tagebuch und hier. Seine Farben kommen weiterhin vom Cover.",
    pageLights: { soft: "Sanft", medium: "Mittel", full: "Hell" },
    fullLight: "Licht in „Läuft gerade“",
    fullLightHint:
      "„Leuchten“ sind die drei Farben des Covers; „Cover“ ist das Bild selbst, unscharf über den ganzen Bildschirm gezogen.",
    fullLights: { glow: "Leuchten", cover: "Cover" },
    fullStrength: "Stärke",
    fullStrengthHint: "Nur für das oben gewählte Licht.",
    quiet: "sanfter",
    bright: "heller",
    fullSide: "Rechte Seite von „Läuft gerade“",
    fullSideHint: "Was neben dem Cover steht, wenn das Fenster den ganzen Bildschirm füllt.",
    fullSides: { lyrics: "Songtext", visualizer: "Visualizer" },
    motionAndNames: "Bewegung und Namen",
    motion: "Weniger Bewegung",
    motionHint:
      "Fenster erscheinen, ohne hereinzufliegen, Cover gleiten nicht, das Licht steht still. „System“ folgt der eigenen Einstellung des Computers.",
    motionSystemOn: "Der Computer selbst bittet gerade um weniger Bewegung.",
    haptics: "Vibration",
    hapticsHint: "Ein leichtes Antippen unter dem Finger: Tasten, Wischen, Likes.",
    trackView: "Titel",
    trackViewHint:
      "Wie Titellisten aussehen: eine Wand aus Covern oder Zeilen wie in der SoundCloud-App.",
    trackViews: { covers: "Cover", list: "Liste" },
    motions: { system: "System", reduce: "Immer weniger", full: "Immer voll" },
    drawing: "Darstellung",
    drawingHint:
      "Leicht: kein bewegtes Licht, keine Unschärfe unter Leisten, kein Korn — für Computer, auf denen das Fenster langsam zeichnet. „Automatisch“ schaltet sie ein, wenn das Fenster sichtbar ruckelt.",
    drawingFound:
      "Das Fenster hat zu langsam gezeichnet, darum ist die leichte Darstellung jetzt an.",
    drawings: { auto: "Automatisch", full: "Voll", light: "Leicht" },
    output: "Bildausgabe",
    outputHint:
      "Nur Windows. Wenn Animationen stehen und das Bild sich erst nach einem Klick ändert, probiere einen anderen Weg. Die App startet neu.",
    outputs: { usual: "Normal", plain: "Einfach", processor: "Prozessor" },
    percent: (value: number) => `${Math.round(value * 100)} %`,
  },
  sound: {
    playback: "Wiedergabe",
    speed: "Tempo",
    speedHint:
      "Schneller klingt auch höher, wie eine Schallplatte. Das Tempo bleibt bis zum nächsten Start gespeichert.",
    sleep: "Schlaftimer",
    sleepHint:
      "Die Musik pausiert von selbst – nach einer Weile oder am Ende des Titels. Der Timer übersteht keinen Neustart.",
    sleepLeft: (minutes: number) => `noch ${minutes} Min.`,
    sleepLeftTrack: "Stoppt am Ende dieses Titels",
    intoSelection: "Wenn eine Warteschlange endet – der Mix",
    intoSelectionHint:
      "Likes, eine Playlist oder ein Album sind durchgelaufen – der Mix macht mit dem weiter, was du gerade gehört hast. Schalte es aus, dann hört die Musik einfach auf.",
    pauseOnUnplug: "Pause, wenn Kopfhörer getrennt werden",
    pauseOnUnplugHint:
      "Kopfhörer abgezogen, Bluetooth oder USB weg – die Musik pausiert, statt aus den Lautsprechern zu spielen. Unter Linux noch nicht.",
    selection: "„Mix“",
    selectionHint: "Wie viel Bekanntes und Neues, und woher die Titel kommen.",
    openSelection: "Mix abstimmen",
    soundKey:
      "Dieselben Regler öffnen sich im Player – mit der Schaltfläche „Klang“ oder der Taste E.",
  },
  storage: {
    here: "Auf diesem Computer",
    diary: "Tagebuch",
    diaryUnread:
      "Das Tagebuch lässt sich nicht lesen – seine Einstellungen erscheinen, sobald es sich öffnet.",
    privacy: "Datenschutz",
    whereTo: "Wohin Cloudify geht",
    whereToText:
      "Nur zu SoundCloud, zu LRCLIB für Songtexte und – wenn du sie selbst einschaltest – zu Open-Meteo für das Wetter und zu iTunes, Deezer und MusicBrainz für die Originale von Re-Uploads. Die App hat keinen eigenen Server; nichts wird an den Entwickler gesendet. Ist Sync an, gehen Einstellungen, deine Dateien und das Tagebuch auch in den Ordner der Cloud, die du gewählt hast. Last.fm und Discord — nur, wenn du sie selbst verbunden hast. Über deinen eigenen Proxy nur für einen nach Land gesperrten Titel und nur, wenn du ihn angegeben und eingeschaltet hast. Das neuronale Netz für „Hören“ – einmal von huggingface.co, und nur, wenn du selbst auf „Herunterladen“ drückst.",
    catalog: "Das Original von Re-Uploads nachschlagen",
    catalogHint:
      "Bei einem Re-Upload fragt sie die Kataloge von iTunes (Apple), Deezer und MusicBrainz nach dem echten Namen, dem Album und dem Cover. Nur der Titel, der Künstler und die Länge gehen hinaus – nichts über dich oder dein Konto. Aus, bis du es einschaltest.",
    signIn: "Anmeldung",
    signInText:
      "Der Anmeldeschlüssel liegt im sicheren Speicher des Systems (dem Schlüsselbund auf dem Mac), nicht in Dateien. Beim Abmelden wird er gelöscht.",
  },
  app: {
    mini: "Mini-Player",
    miniOnMinimize: "Beim Minimieren zum Mini-Player",
    miniOnMinimizeHint:
      "Minimierst du das Fenster, während ein Titel läuft, erscheint stattdessen ein kleiner Player über allen Fenstern. Seine Schaltfläche „Zurück“ holt das große Fenster wieder.",
    keys: "Tasten",
    globalKeys: "Tasten von überall",
    globalKeysHint:
      "Wiedergabe und Pause, Titel und der Mini-Player – auch wenn Cloudify nicht vorne ist. Schalte es aus, wenn eine andere App diese Tasten braucht.",
    allKeys: "Alle Tastenkürzel",
    allKeysHint: "Leertaste, Pfeile, Buchstaben – Hilfe zu jeder Taste des Fensters.",
    showKeys: "Anzeigen",
    settingsKey: "Diese Seite",
    settingsKeyHint: "Öffnet sich über das Kontomenü, die Befehlszeile und mit diesen Tasten.",
    reset: "Einstellungen zurücksetzen",
    resetHint:
      "Design, Licht, Klang, Tempo, der Mix und alles auf dieser Seite – wie beim ersten Start. Sprache, Tagebuch, Downloads und Anmeldung bleiben.",
    resetAsk: "Alle Einstellungen wieder auf den Anfang setzen?",
    resetYes: "Zurücksetzen",
    resetNo: "Nein",
    resetDone: "Die Einstellungen sind wie beim ersten Start",
  },
  about: {
    drawTitle: "Wie das Fenster zeichnet",
    drawText:
      "Wenn das Licht oder das Fenster ruckelt, schick diese Zeilen — sie zeigen, wo es hakt.",
    gpu: "Grafikkarte",
    fps: "Bilder pro Sekunde",
    fpsHidden: "Das Fenster ist verdeckt — nicht gezählt",
    unknown: "sagt nichts",
    measuring: "Zähle…",
    measureAgain: "Noch einmal messen",
    liteOn: "Leichte Darstellung ist an",
    version: (version: string) => `Version ${version}`,
    versionUnknown: "Version unbekannt",
    openSource: "Open Source",
    openSourceText:
      "Cloudify entsteht offen: Der Code, die To-do-Liste und alles, was kaputtgegangen ist, liegen auf GitHub. MIT-Lizenz.",
    home: "Projektseite",
    issues: "Problem melden",
    license: "Lizenz",
    update: {
      title: "Updates",
      lead: "Alle paar Stunden fragt Cloudify bei GitHub nach einer neuen Version. Dabei gehen nur die Versionsnummer und dein System raus.",
      check: "Prüfen",
      checking: "Prüfe …",
      newestHint: "Du hast die neueste Version.",
      found: (v: string) => `Version ${v} ist da`,
      short: (v: string) => `Auf ${v} aktualisieren`,
      available: (v: string, c: string) =>
        `Version ${v} ist da (du hast ${c}). Cloudify lädt sie, installiert sie und startet neu – die Musik pausiert kurz.`,
      install: "Aktualisieren",
      downloading: "Lade …",
      downloadingPercent: (p: number) => `Lade … ${p} %`,
      installing: "Installiere …",
      restartHint: "Lädt, installiert und startet Cloudify neu",
      newest: "Das ist die neueste Version",
      failed: "Das Update hat nicht geklappt – versuch es noch mal",
      failedHint: (m: string) => `Hat nicht geklappt: ${m}`,
      notes: "Neu",
    },
    links: {
      title: "Cloudify im Netz",
      hint: "Neuigkeiten, Videos, die Website und der Code. Und wer das alles macht.",
      telegram: "Telegram",
      tiktok: "TikTok",
      site: "Website",
      github: "GitHub",
      developer: "Entwickler",
    },
    openFailed: "Der Browser hat sich nicht geöffnet",
    thanks: "Danke",
    thanksText:
      "Die Schriften Unbounded und Manrope (SIL Open Font License) stecken in der App. Songtexte kommen von LRCLIB, das Wetter von Open-Meteo. Die Musik und alles darum herum – SoundCloud.",
  },
};
