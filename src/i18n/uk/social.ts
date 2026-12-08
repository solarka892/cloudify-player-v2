import type { Words } from "@/i18n";

export const social: Words["social"] = {
  follow: {
    done: (user: string) => `Ти підписаний на ${user}`,
    failed: "Підписка не вдалася",
    what: (user: string) => `На ${user} підписатися не вийшло.`,
  },
  unfollow: {
    done: (user: string) => `Ти відписався від ${user}`,
    failed: "Відписка не вдалася",
    what: (user: string) => `Від ${user} відписатися не вийшло.`,
  },
  playlistLike: {
    done: (title: string) => `«${title}» — у твоїй бібліотеці`,
    failed: (album: boolean) => `${album ? "Альбом" : "Плейлист"} не вдалося лайкнути`,
    what: (title: string) => `«${title}» не потрапив до бібліотеки.`,
  },
  playlistUnlike: {
    done: (title: string) => `«${title}» прибрано з лайків`,
    failed: "Лайк не прибрався",
    what: (title: string) => `«${title}» залишився в лайках.`,
  },
  repost: {
    done: (title: string) => `«${title}» — у твоїх репостах`,
    failed: "Репост не вдався",
    what: (title: string) => `«${title}» не потрапив до репостів.`,
  },
  unrepost: {
    done: "Репост прибрано",
    failed: "Репост не прибрався",
    what: (title: string) => `«${title}» залишився в репостах.`,
  },
};
