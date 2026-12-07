import type { Words } from "@/i18n";

export const social: Words["social"] = {
  follow: {
    done: (user: string) => `Ты падпісаны на ${user}`,
    failed: "Падпіска не атрымалася",
    what: (user: string) => `На ${user} падпісацца не выйшла.`,
  },
  unfollow: {
    done: (user: string) => `Ты адпісаўся ад ${user}`,
    failed: "Адпіска не атрымалася",
    what: (user: string) => `Ад ${user} адпісацца не выйшла.`,
  },
  playlistLike: {
    done: (title: string) => `«${title}» — у тваёй бібліятэцы`,
    failed: (album: boolean) => `${album ? "Альбом" : "Плэйліст"} не лайкнуўся`,
    what: (title: string) => `«${title}» не трапіў у бібліятэку.`,
  },
  playlistUnlike: {
    done: (title: string) => `«${title}» прыбраны з лайкаў`,
    failed: "Лайк не прыбраўся",
    what: (title: string) => `«${title}» застаўся ў лайках.`,
  },
  repost: {
    done: (title: string) => `«${title}» — у тваіх рэпостах`,
    failed: "Рэпост не атрымаўся",
    what: (title: string) => `«${title}» не трапіў у рэпосты.`,
  },
  unrepost: {
    done: "Рэпост прыбраны",
    failed: "Рэпост не прыбраўся",
    what: (title: string) => `«${title}» застаўся ў рэпостах.`,
  },
};
