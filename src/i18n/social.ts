import { area } from "@/i18n/area";

// The words of src/features/social: following, hearts on playlists and
// reposts, as a notice when SoundCloud takes them and a problem when it does not.

export const social = area({
  ru: {
    follow: {
      done: (user: string) => `Ты подписан на ${user}`,
      failed: "Подписка не получилась",
      what: (user: string) => `На ${user} подписаться не вышло.`,
    },
    unfollow: {
      done: (user: string) => `Ты отписался от ${user}`,
      failed: "Отписка не получилась",
      what: (user: string) => `От ${user} отписаться не вышло.`,
    },
    playlistLike: {
      done: (title: string) => `«${title}» — в твоей библиотеке`,
      failed: (album: boolean) => `${album ? "Альбом" : "Плейлист"} не лайкнулся`,
      what: (title: string) => `«${title}» не попал в библиотеку.`,
    },
    playlistUnlike: {
      done: (title: string) => `«${title}» убран из лайков`,
      failed: "Лайк не убрался",
      what: (title: string) => `«${title}» остался в лайках.`,
    },
    repost: {
      done: (title: string) => `«${title}» — в твоих репостах`,
      failed: "Репост не получился",
      what: (title: string) => `«${title}» не попал в репосты.`,
    },
    unrepost: {
      done: "Репост убран",
      failed: "Репост не убрался",
      what: (title: string) => `«${title}» остался в репостах.`,
    },
  },
  en: {
    follow: {
      done: (user: string) => `You're following ${user}`,
      failed: "Follow didn't go through",
      what: (user: string) => `Couldn't follow ${user}.`,
    },
    unfollow: {
      done: (user: string) => `You unfollowed ${user}`,
      failed: "Unfollow didn't go through",
      what: (user: string) => `Couldn't unfollow ${user}.`,
    },
    playlistLike: {
      done: (title: string) => `“${title}” is in your library`,
      failed: (album: boolean) =>
        album ? "Couldn't like the album" : "Couldn't like the playlist",
      what: (title: string) => `“${title}” didn't make it into your library.`,
    },
    playlistUnlike: {
      done: (title: string) => `“${title}” removed from your likes`,
      failed: "Couldn't remove the like",
      what: (title: string) => `“${title}” is still in your likes.`,
    },
    repost: {
      done: (title: string) => `“${title}” is in your reposts`,
      failed: "Repost didn't go through",
      what: (title: string) => `“${title}” didn't make it into your reposts.`,
    },
    unrepost: {
      done: "Repost removed",
      failed: "Couldn't remove the repost",
      what: (title: string) => `“${title}” is still in your reposts.`,
    },
  },
});
