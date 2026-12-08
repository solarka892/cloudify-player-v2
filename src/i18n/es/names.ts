import type { Words } from "@/i18n";

export const names: Words["names"] = {
  find: (artist: string, uploader: string) => `Buscar «${artist}» · subido por ${uploader}`,
};
