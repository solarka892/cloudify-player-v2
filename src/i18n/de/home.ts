import type { Words } from "@/i18n";
import { common } from "@/i18n/de/common";

export const home: Words["home"] = {
  parts: {
    mix: "Mix",
    resume: "„Weiterhören“",
    likes: "Likes",
    playlists: "Playlists",
    shelves: "SoundCloud-Auswahl",
    feed: "Feed",
  },
  hero: {
    title: "Mix",
    offline: "Der Mix entsteht, sobald du wieder online bist.",
    signedOut: "Der Mix entsteht, sobald du dich wieder anmeldest.",
    failed: "Der Mix ist nicht zustande gekommen: Deine Likes wurden nicht geladen.",
    rules:
      "Vorerst nach festen Regeln: zwei Likes, dann ein Titel von einem Sender. Ich kenne dich noch nicht – ich lerne aus jedem Titel, den du bis zum Ende hörst oder überspringst.",
    learning: (plays: number, of: number) =>
      `Ich lerne aus deinem Tagebuch: ${plays} von ${of} Wiedergaben. Vorerst zählen die Regeln mehr als das Gelernte.`,
    learned: (plays: number) =>
      `Ausgewählt nach deinem Tagebuch – ${common.plays(plays)}. Übersprungene Titel kommen nicht wieder.`,
    unreadable:
      "Das Tagebuch lässt sich gerade nicht lesen, deshalb gelten die Regeln: zwei Likes, dann ein Titel von einem Sender.",
    noLikes:
      "Noch nichts, woraus ich etwas bauen könnte: Like ein paar Titel auf SoundCloud, dann erscheint der Mix.",
    needsMeasured: (activity: string) =>
      `„${activity}“ braucht Titel mit gemessenem Tempo und gemessener Lautstärke – bisher gibt es nur wenige. Die App misst jeden Titel, der läuft.`,
    noneWhilePlaying:
      "Unter deinen Likes und ähnlichen Titeln gibt es nichts Passendes – der Mix läuft wie bisher weiter.",
    none: "Unter deinen Likes und ähnlichen Titeln gibt es nichts Passendes. Probier eine andere Stimmung.",
    gathering: "Ich stelle ihn aus deinen Likes und deinem Verlauf zusammen …",
    pause: "Pause",
    play: "Mix abspielen",
    next: "Weiter",
    notThis: "Nicht den – nicht mehr vorschlagen",
    notThisHint: "Nicht den – nicht mehr vorschlagen und weniger davon",
    tune: "Mix abstimmen",
    moods: "Stimmung des Mixes",
    mood: "Stimmung …",
    moodHint: "Stimmung und was du gerade tust – unter „Mix abstimmen“",
  },
  resume: {
    title: "Weiterhören",
    nowPlaying: (at: string) => `Läuft gerade · ${at}`,
    stopped: (day: string, at: string) => `Angehalten ${day} bei ${at}`,
    played: (day: string) => `Gespielt ${day}`,
    pause: (title: string) => `Pause: ${title}`,
    resume: (title: string) => `Fortsetzen: ${title}`,
    empty: "Hier erscheint der Titel, bei dem du aufgehört hast.",
  },
  likes: {
    title: "Likes",
    empty: "Noch keine Likes. Gib einem Titel auf SoundCloud ein Herz, dann erscheint er hier.",
    play: (title: string, note: string | null) => `Abspielen: ${title}${note ? `, ${note}` : ""}`,
  },
  playlists: {
    title: "Playlists",
    empty:
      "Noch keine eigenen Playlists. Erstelle deine erste auf SoundCloud, dann erscheint sie hier.",
    nothingPlays: (title: string) => `In „${title}“ gibt es keine Titel, die hier laufen`,
    didNotStart: "Die Playlist wurde nicht gestartet",
    didNotLoad: (title: string) => `„${title}“ wurde nicht geladen.`,
  },
  feed: {
    title: "Feed",
    empty:
      "Dein Feed ist vorerst leer. Folge jemandem auf SoundCloud, dann erscheinen hier seine neuen Titel und Reposts.",
    repostedBy: "repostet von",
    and: "und",
    andMore: (n: number) => `und ${n} weitere`,
    playlist: "Playlist",
    album: "Album",
    openPlaylist: (title: string) => `Playlist „${title}“ öffnen`,
    openAlbum: (title: string) => `Album „${title}“ öffnen`,
  },
  rows: {
    buzzing: "Künstler, die du im Auge behalten solltest",
    curated: "Von SoundCloud zusammengestellt",
    trending: "Trends nach Genre",
    more: "Mehr von dem, was du magst",
    madeFor: "Für dich gemacht",
    mixedFor: "Für dich gemixt",
    stations: "SoundCloud-Sender",
  },
  fromSoundCloud: "Von SoundCloud",
};
