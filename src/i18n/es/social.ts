import type { Words } from "@/i18n";

export const social: Words["social"] = {
  follow: {
    done: (user: string) => `Ahora sigues a ${user}`,
    failed: "No se pudo seguir",
    what: (user: string) => `No se pudo seguir a ${user}.`,
  },
  unfollow: {
    done: (user: string) => `Dejaste de seguir a ${user}`,
    failed: "No se pudo dejar de seguir",
    what: (user: string) => `No se pudo dejar de seguir a ${user}.`,
  },
  playlistLike: {
    done: (title: string) => `«${title}» está en tu biblioteca`,
    failed: (album: boolean) =>
      album ? "No se pudo dar me gusta al álbum" : "No se pudo dar me gusta a la lista",
    what: (title: string) => `«${title}» no llegó a tu biblioteca.`,
  },
  playlistUnlike: {
    done: (title: string) => `«${title}» se quitó de tus me gusta`,
    failed: "No se pudo quitar el me gusta",
    what: (title: string) => `«${title}» sigue en tus me gusta.`,
  },
  repost: {
    done: (title: string) => `«${title}» está en tus republicaciones`,
    failed: "No se pudo republicar",
    what: (title: string) => `«${title}» no llegó a tus republicaciones.`,
  },
  unrepost: {
    done: "Republicación quitada",
    failed: "No se pudo quitar la republicación",
    what: (title: string) => `«${title}» sigue en tus republicaciones.`,
  },
};
