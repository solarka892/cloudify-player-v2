import type { Words } from "@/i18n";

export const social: Words["social"] = {
  follow: {
    done: (user: string) => `Tu suis ${user}`,
    failed: "L’abonnement n’a pas abouti",
    what: (user: string) => `Impossible de suivre ${user}.`,
  },
  unfollow: {
    done: (user: string) => `Tu ne suis plus ${user}`,
    failed: "Le désabonnement n’a pas abouti",
    what: (user: string) => `Impossible de ne plus suivre ${user}.`,
  },
  playlistLike: {
    done: (title: string) => `« ${title} » est dans ta bibliothèque`,
    failed: (album: boolean) =>
      album ? "Impossible d’aimer l’album" : "Impossible d’aimer la playlist",
    what: (title: string) => `« ${title} » n’a pas été ajouté à ta bibliothèque.`,
  },
  playlistUnlike: {
    done: (title: string) => `« ${title} » retiré de tes J’aime`,
    failed: "Impossible de retirer le J’aime",
    what: (title: string) => `« ${title} » est toujours dans tes J’aime.`,
  },
  repost: {
    done: (title: string) => `« ${title} » est dans tes reposts`,
    failed: "Le repost n’a pas abouti",
    what: (title: string) => `« ${title} » n’a pas été ajouté à tes reposts.`,
  },
  unrepost: {
    done: "Repost retiré",
    failed: "Impossible de retirer le repost",
    what: (title: string) => `« ${title} » est toujours dans tes reposts.`,
  },
};
