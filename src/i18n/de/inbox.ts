import type { Words } from "@/i18n";

/** What a notification is about. */
export type Thing = "track" | "playlist" | "album";

export const inbox: Words["inbox"] = {
  notifications: "Benachrichtigungen",
  hasNew: (what: string) => `${what}: etwas Neues`,
  today: "Heute",
  yesterday: "Gestern",
  undated: "Ohne Datum",
  someone: "Jemand",
  openPage: (name: string) => `Seite von ${name} öffnen`,
  quote: (title: string) => `„${title}“`,

  said: {
    liked: (thing: Thing | null) =>
      thing
        ? `gefällt ${{ track: "dein Titel", playlist: "deine Playlist", album: "dein Album" }[thing]}`
        : "gefällt etwas – SoundCloud hat nicht gesagt, was",
    reposted: (named: boolean): string =>
      named ? "repostet" : "repostet etwas – SoundCloud hat nicht gesagt, was",
    followed: "folgt dir",
    commented: (named: boolean): string => (named ? "kommentiert" : "kommentiert deinen Titel"),
    posted: (thing: Thing | null) =>
      thing
        ? `veröffentlicht ${{ track: "einen neuen Titel", playlist: "eine neue Playlist", album: "ein neues Album" }[thing]}`
        : "veröffentlicht etwas – SoundCloud hat nicht gesagt, was",
  },
  sentence: (who: string, did: string, title: string | null, comment: string | null) =>
    `${who} ${did}${title ? ` „${title}“` : ""}${comment ? `: ${comment}` : ""}`,
  quiet: "Vorerst alles ruhig",
  quietText:
    "Hier erscheinen Likes, Reposts und Kommentare zu deinen Titeln, neue Follower und neue Titel von Leuten, denen du folgst.",
  fresh: "neu",
  act: {
    pause: "pausieren",
    play: "abspielen",
    open: (album: boolean) => `${album ? "Album" : "Playlist"} öffnen`,
    openPage: "Seite öffnen",
    cantPlay: "lässt sich hier nicht abspielen",
  },
  actLabel: (sentence: string, act: string) => `${sentence} – ${act}`,
};
