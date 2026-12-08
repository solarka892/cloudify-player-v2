import type { Words } from "@/i18n";

export const later: Words["later"] = {
  add: "Später hören",
  remove: "Aus „Später hören“ entfernen",
  added: (title: string) => `„${title}“ ist in „Später hören“`,
  already: (title: string) => `„${title}“ ist schon in „Später hören“`,
  removed: (title: string) => `„${title}“ aus „Später hören“ entfernt`,
  undo: "Rückgängig",
  notSaved: "„Später hören“ wurde nicht gespeichert: Auf diesem Computer ist kein Platz dafür",
  shuffle: "„Später“ mischen",
  find: "In „Später hören“ suchen",
  title: "Später hören",
  empty:
    "Titel, die du beiseitelegst, erscheinen hier: „…“ bei einem beliebigen Titel → Später hören. Die Liste wird auf diesem Computer gespeichert – und in deiner Cloud, wenn Sync an ist.",
};
