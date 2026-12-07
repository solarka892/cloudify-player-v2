import type { Words } from "@/i18n";

/** What a notification is about. */
export type Thing = "track" | "playlist" | "album";

export const inbox: Words["inbox"] = {
  notifications: "Notifications",
  hasNew: (what: string) => `${what} : du nouveau`,
  today: "Aujourd’hui",
  yesterday: "Hier",
  undated: "Sans date",
  someone: "Quelqu’un",
  openPage: (name: string) => `Ouvrir la page de ${name}`,
  quote: (title: string) => `« ${title} »`,

  said: {
    liked: (thing: Thing | null) =>
      thing
        ? `a aimé ${{ track: "ton titre", playlist: "ta playlist", album: "ton album" }[thing]}`
        : "a aimé quelque chose — SoundCloud n’a pas dit quoi",
    reposted: (named: boolean): string =>
      named ? "a reposté" : "a reposté quelque chose — SoundCloud n’a pas dit quoi",
    followed: "te suit",
    commented: (named: boolean): string => (named ? "a commenté" : "a commenté ton titre"),
    posted: (thing: Thing | null) =>
      thing
        ? `a publié ${{ track: "un nouveau titre", playlist: "une nouvelle playlist", album: "un nouvel album" }[thing]}`
        : "a publié quelque chose — SoundCloud n’a pas dit quoi",
  },
  sentence: (who: string, did: string, title: string | null, comment: string | null) =>
    `${who} ${did}${title ? ` « ${title} »` : ""}${comment ? ` : ${comment}` : ""}`,
  quiet: "Tout est calme pour l’instant",
  quietText:
    "Les J’aime, les reposts et les commentaires sur tes titres, les nouveaux abonnés et les nouveaux titres des gens que tu suis apparaîtront ici.",
  fresh: "nouveau",
  act: {
    pause: "pause",
    play: "lecture",
    open: (album: boolean) => `ouvrir ${album ? "l’album" : "la playlist"}`,
    openPage: "ouvrir sa page",
    cantPlay: "ne se lit pas ici",
  },
  actLabel: (sentence: string, act: string) => `${sentence} — ${act}`,
};
