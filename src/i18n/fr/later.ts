import type { Words } from "@/i18n";

export const later: Words["later"] = {
  add: "Écouter plus tard",
  remove: "Retirer de « Écouter plus tard »",
  added: (title: string) => `« ${title} » est dans « Écouter plus tard »`,
  already: (title: string) => `« ${title} » est déjà dans « Écouter plus tard »`,
  removed: (title: string) => `« ${title} » retiré de « Écouter plus tard »`,
  undo: "Annuler",
  notSaved:
    "« Écouter plus tard » n’a pas été enregistré : il n’y a plus de place sur cet ordinateur",
  shuffle: "Mélanger « Plus tard »",
  find: "Chercher dans « Écouter plus tard »",
  title: "Écouter plus tard",
  empty:
    "Les titres que tu mets de côté apparaissent ici : « … » sur n’importe quel titre → Écouter plus tard. La liste est gardée sur cet ordinateur — et dans ton cloud, si la synchronisation est activée.",
};
