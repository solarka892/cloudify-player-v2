import type { Words } from "@/i18n";

/** What a notification is about. */
export type Thing = "track" | "playlist" | "album";

export const inbox: Words["inbox"] = {
  notifications: "Сповіщення",
  hasNew: (what: string) => `${what}: є нове`,
  today: "Сьогодні",
  yesterday: "Учора",
  undated: "Без дати",
  someone: "Хтось",
  openPage: (name: string) => `Відкрити сторінку ${name}`,
  quote: (title: string) => `«${title}»`,

  said: {
    liked: (thing: Thing | null) =>
      thing
        ? `вподобав твій ${{ track: "трек", playlist: "плейлист", album: "альбом" }[thing]}`
        : "вподобав — SoundCloud не сказав що",
    reposted: (named: boolean): string =>
      named ? "зробив репост" : "зробив репост — SoundCloud не сказав чого",
    followed: "підписався на тебе",
    commented: (named: boolean): string => (named ? "прокоментував" : "прокоментував твій трек"),
    posted: (thing: Thing | null) =>
      thing
        ? `виклав новий ${{ track: "трек", playlist: "плейлист", album: "альбом" }[thing]}`
        : "виклав щось — SoundCloud не сказав що",
  },
  sentence: (who: string, did: string, title: string | null, comment: string | null) =>
    `${who} ${did}${title ? ` «${title}»` : ""}${comment ? `: ${comment}` : ""}`,
  quiet: "Поки тихо",
  quietText:
    "Тут з'являтимуться лайки, репости й коментарі до твоїх треків, нові підписники та нові треки тих, на кого ти підписаний.",
  fresh: "нове",
  act: {
    pause: "пауза",
    play: "слухати",
    open: (album: boolean) => `відкрити ${album ? "альбом" : "плейлист"}`,
    openPage: "відкрити сторінку",
    cantPlay: "тут не грає",
  },
  actLabel: (sentence: string, act: string) => `${sentence} — ${act}`,
};
