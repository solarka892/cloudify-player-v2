import { area } from "@/i18n/area";

// Real names for re-uploads: the artist a title names, and who uploaded it.

export const names = area({
  ru: {
    /** A re-upload's real artist searches for them; the hint says who uploaded it. */
    find: (artist: string, uploader: string) => `Найти «${artist}» · загрузил ${uploader}`,
  },
  en: {
    find: (artist: string, uploader: string) => `Find “${artist}” · uploaded by ${uploader}`,
  },
});
