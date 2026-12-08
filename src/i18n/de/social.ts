import type { Words } from "@/i18n";

export const social: Words["social"] = {
  follow: {
    done: (user: string) => `Du folgst jetzt ${user}`,
    failed: "Folgen hat nicht geklappt",
    what: (user: string) => `${user} konnte nicht gefolgt werden.`,
  },
  unfollow: {
    done: (user: string) => `Du folgst ${user} nicht mehr`,
    failed: "Entfolgen hat nicht geklappt",
    what: (user: string) => `${user} konnte nicht entfolgt werden.`,
  },
  playlistLike: {
    done: (title: string) => `„${title}“ ist in deiner Bibliothek`,
    failed: (album: boolean) =>
      album ? "Das Album konnte nicht geliked werden" : "Die Playlist konnte nicht geliked werden",
    what: (title: string) => `„${title}“ ist nicht in deine Bibliothek gelangt.`,
  },
  playlistUnlike: {
    done: (title: string) => `„${title}“ aus deinen Likes entfernt`,
    failed: "Der Like konnte nicht entfernt werden",
    what: (title: string) => `„${title}“ ist weiterhin in deinen Likes.`,
  },
  repost: {
    done: (title: string) => `„${title}“ ist in deinen Reposts`,
    failed: "Reposten hat nicht geklappt",
    what: (title: string) => `„${title}“ ist nicht in deine Reposts gelangt.`,
  },
  unrepost: {
    done: "Repost entfernt",
    failed: "Der Repost konnte nicht entfernt werden",
    what: (title: string) => `„${title}“ ist weiterhin in deinen Reposts.`,
  },
};
