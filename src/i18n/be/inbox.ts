import type { Words } from "@/i18n";

/** What a notification is about. */
export type Thing = "track" | "playlist" | "album";

export const inbox: Words["inbox"] = {
  notifications: "Апавяшчэнні",
  hasNew: (what: string) => `${what}: ёсць новае`,
  today: "Сёння",
  yesterday: "Учора",
  undated: "Без даты",
  someone: "Нехта",
  openPage: (name: string) => `Адкрыць старонку ${name}`,
  quote: (title: string) => `«${title}»`,

  said: {
    liked: (thing: Thing | null) =>
      thing
        ? `лайкнуў твой ${{ track: "трэк", playlist: "плэйліст", album: "альбом" }[thing]}`
        : "лайкнуў — SoundCloud не сказаў што",
    reposted: (named: boolean): string =>
      named ? "рэпостнуў" : "рэпостнуў — SoundCloud не сказаў што",
    followed: "падпісаўся на цябе",
    commented: (named: boolean): string =>
      named ? "пракаменціраваў" : "пракаменціраваў твой трэк",
    posted: (thing: Thing | null) =>
      thing
        ? `выклаў новы ${{ track: "трэк", playlist: "плэйліст", album: "альбом" }[thing]}`
        : "выклаў нешта — SoundCloud не сказаў што",
  },
  sentence: (who: string, did: string, title: string | null, comment: string | null) =>
    `${who} ${did}${title ? ` «${title}»` : ""}${comment ? `: ${comment}` : ""}`,
  quiet: "Пакуль ціха",
  quietText:
    "Тут з'явяцца лайкі, рэпосты і каментарыі да тваіх трэкаў, новыя падпісчыкі і новыя трэкі тых, на каго ты падпісаны.",
  fresh: "новае",
  act: {
    pause: "паўза",
    play: "слухаць",
    open: (album: boolean) => `адкрыць ${album ? "альбом" : "плэйліст"}`,
    openPage: "адкрыць старонку",
    cantPlay: "не грае тут",
  },
  actLabel: (sentence: string, act: string) => `${sentence} — ${act}`,
};
