import { area } from "@/i18n/area";

// «Слушать позже»: tracks put aside from the «…» menu, on this computer.

export const later = area({
  ru: {
    add: "Слушать позже",
    remove: "Убрать из «Слушать позже»",
    added: (title: string) => `«${title}» — в «Слушать позже»`,
    already: (title: string) => `«${title}» уже в «Слушать позже»`,
    removed: (title: string) => `«${title}» убран из «Слушать позже»`,
    undo: "Вернуть",
    notSaved: "«Слушать позже» не сохранился: на компьютере нет места для него",
    shuffle: "Перемешать «Позже»",
    find: "Найти в «Слушать позже»",
    title: "Слушать позже",
    empty:
      "Здесь будут треки, которые ты отложил: «…» у любого трека → «Слушать позже». Список хранится на этом компьютере — и в облаке, если включена синхронизация.",
  },
  en: {
    add: "Listen later",
    remove: "Remove from Listen later",
    added: (title: string) => `“${title}” is in Listen later`,
    already: (title: string) => `“${title}” is already in Listen later`,
    removed: (title: string) => `“${title}” removed from Listen later`,
    undo: "Undo",
    notSaved: "Listen later was not saved: there is no room for it on this computer",
    shuffle: "Shuffle Later",
    find: "Find in Listen later",
    title: "Listen later",
    empty:
      "Tracks you put aside show up here: «…» on any track → Listen later. The list is kept on this computer — and in your cloud, if Sync is on.",
  },
});
