import type { Words } from "@/i18n";

/** What a notification is about. */
export type Thing = "track" | "playlist" | "album";

export const inbox: Words["inbox"] = {
  notifications: "Notificaciones",
  hasNew: (what: string) => `${what}: hay novedades`,
  today: "Hoy",
  yesterday: "Ayer",
  undated: "Sin fecha",
  someone: "Alguien",
  openPage: (name: string) => `Abrir la página de ${name}`,
  quote: (title: string) => `«${title}»`,

  said: {
    liked: (thing: Thing | null) =>
      thing
        ? `le dio me gusta a tu ${{ track: "pista", playlist: "lista", album: "álbum" }[thing]}`
        : "le dio me gusta a algo; SoundCloud no dijo a qué",
    reposted: (named: boolean): string =>
      named ? "republicó" : "republicó algo; SoundCloud no dijo qué",
    followed: "empezó a seguirte",
    commented: (named: boolean): string => (named ? "comentó en" : "comentó en tu pista"),
    posted: (thing: Thing | null) =>
      thing
        ? `publicó ${{ track: "una pista nueva", playlist: "una lista nueva", album: "un álbum nuevo" }[thing]}`
        : "publicó algo; SoundCloud no dijo qué",
  },
  sentence: (who: string, did: string, title: string | null, comment: string | null) =>
    `${who} ${did}${title ? ` «${title}»` : ""}${comment ? `: ${comment}` : ""}`,
  quiet: "Todo tranquilo por ahora",
  quietText:
    "Aquí aparecerán los me gusta, las republicaciones y los comentarios en tus pistas, los seguidores nuevos y las pistas nuevas de la gente a la que sigues.",
  fresh: "nuevo",
  act: {
    pause: "pausar",
    play: "reproducir",
    open: (album: boolean) => `abrir ${album ? "el álbum" : "la lista"}`,
    openPage: "abrir su página",
    cantPlay: "no suena aquí",
  },
  actLabel: (sentence: string, act: string) => `${sentence} — ${act}`,
};
