import type { Words } from "@/i18n";
import { common } from "@/i18n/fr/common";

export const home: Words["home"] = {
  parts: {
    mix: "Mix",
    resume: "« Continuer l’écoute »",
    likes: "J’aime",
    playlists: "Playlists",
    shelves: "Sélections SoundCloud",
    feed: "Fil d’actualité",
  },
  hero: {
    title: "Mix",
    offline: "Le mix se compose dès que tu es de nouveau en ligne.",
    signedOut: "Le mix se compose dès que tu te reconnectes.",
    failed: "Le mix ne s’est pas composé : tes J’aime ne se sont pas chargés.",
    rules:
      "Selon les règles pour l’instant : deux J’aime, puis un titre d’une radio. Je ne te connais pas encore — j’apprends à chaque titre que tu écoutes jusqu’au bout ou que tu passes.",
    learning: (plays: number, of: number) =>
      `J’apprends grâce à ton journal : ${plays} écoutes sur ${of}. Pour l’instant, les règles pèsent plus que ce que j’ai appris.`,
    learned: (plays: number) =>
      `Choix d’après ton journal — ${common.plays(plays)}. Les titres passés ne reviendront pas.`,
    unreadable:
      "Le journal est illisible pour l’instant, donc on suit les règles : deux J’aime, puis un titre d’une radio.",
    noLikes:
      "Rien pour composer le mix pour l’instant : aime quelques titres sur SoundCloud et le mix apparaîtra.",
    needsMeasured: (activity: string) =>
      `« ${activity} » demande des titres dont le tempo et le volume sont mesurés — il y en a peu pour l’instant. L’app mesure chaque titre qu’elle joue.`,
    noneWhilePlaying:
      "Rien de tel parmi tes J’aime et les titres similaires — le mix continue comme avant.",
    none: "Rien de tel parmi tes J’aime et les titres similaires. Essaie une autre ambiance.",
    gathering: "Rassemblement à partir de tes J’aime et de ton historique…",
    pause: "Pause",
    play: "Lancer le mix",
    next: "Suivant",
    notThis: "Pas celui-ci — ne plus me le proposer",
    notThisHint: "Pas celui-ci — ne plus me le proposer, et moins de titres comme lui",
    tune: "Régler le mix",
    moods: "Ambiance du mix",
    mood: "Ambiance…",
    moodHint: "L’ambiance et ce que tu fais — dans « Régler le mix »",
  },
  resume: {
    title: "Continuer l’écoute",
    nowPlaying: (at: string) => `En cours de lecture · ${at}`,
    stopped: (day: string, at: string) => `Arrêté ${day} à ${at}`,
    played: (day: string) => `Écouté ${day}`,
    pause: (title: string) => `Pause : ${title}`,
    resume: (title: string) => `Reprendre : ${title}`,
    empty: "Le titre sur lequel tu t’es arrêté apparaîtra ici.",
  },
  likes: {
    title: "J’aime",
    empty: "Pas encore de J’aime. Mets un cœur à un titre sur SoundCloud et il apparaîtra ici.",
    play: (title: string, note: string | null) => `Écouter : ${title}${note ? `, ${note}` : ""}`,
  },
  playlists: {
    title: "Playlists",
    empty: "Pas encore de playlists à toi. Crée la première sur SoundCloud et elle apparaîtra ici.",
    nothingPlays: (title: string) => `« ${title} » n’a aucun titre qui se lit ici`,
    didNotStart: "La playlist n’a pas démarré",
    didNotLoad: (title: string) => `« ${title} » ne s’est pas chargée.`,
  },
  feed: {
    title: "Fil d’actualité",
    empty:
      "Ton fil est vide pour l’instant. Abonne-toi à quelqu’un sur SoundCloud et ses nouveaux titres et reposts apparaîtront ici.",
    repostedBy: "reposté par",
    and: "et",
    andMore: (n: number) => `et ${n} de plus`,
    playlist: "Playlist",
    album: "Album",
    openPlaylist: (title: string) => `Ouvrir la playlist « ${title} »`,
    openAlbum: (title: string) => `Ouvrir l’album « ${title} »`,
  },
  rows: {
    buzzing: "Artistes à suivre",
    curated: "Sélectionné par SoundCloud",
    trending: "Tendances par genre",
    more: "Encore plus de ce que tu aimes",
    madeFor: "Fait pour toi",
    mixedFor: "Mixé pour toi",
    stations: "Radios SoundCloud",
  },
  fromSoundCloud: "De SoundCloud",
};
