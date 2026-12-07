import type { Words } from "@/i18n";

export const names: Words["names"] = {
  find: (artist: string, uploader: string) =>
    `Chercher « ${artist} » · mis en ligne par ${uploader}`,
};
