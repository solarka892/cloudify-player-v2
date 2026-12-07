import type { Words } from "@/i18n";

export const names: Words["names"] = {
  find: (artist: string, uploader: string) => `„${artist}“ suchen · hochgeladen von ${uploader}`,
};
