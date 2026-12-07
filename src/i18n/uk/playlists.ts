import type { Words } from "@/i18n";

export const playlists: Words["playlists"] = {
  form: {
    name: "Назва",
    nameLabel: "Назва плейлиста",
    who: "Хто бачить плейлист",
    everyone: "Усі",
    onlyMe: "Лише я",
    create: "Створити",
    createAndAdd: "Створити й додати",
  },
  newPlaylist: {
    title: "Новий плейлист",
    text: "Він з'явиться у твоєму профілі на SoundCloud і тут.",
    withTrack: (title: string) => `З «${title}» всередині.`,
  },
  addTo: {
    title: "Додати до плейлиста",
    newOne: "Новий плейлист…",
    find: "Знайти плейлист",
    loading: "Завантажую твої плейлисти…",
    none: "Плейлистів у тебе ще немає — створи перший.",
  },
  rename: { title: "Перейменувати", save: "Зберегти" },
  remove: {
    title: "Видалити плейлист",
    ask: (title: string) => `Видалити «${title}»?`,
    text: "Він зникне і тут, і на SoundCloud, і повернути його не вийде. Самі треки залишаться на місці.",
    confirm: "Видалити",
  },
  tracks: {
    remove: "Прибрати з плейлиста",
    removeOne: (title: string) => `Прибрати «${title}» з плейлиста`,
    removed: (track: string, playlist: string) => `«${track}» прибрано з «${playlist}»`,
    removedShort: (track: string) => `«${track}» прибрано`,
    undo: "Повернути",
    arrange: "Змінити порядок",
    arranged: "Готово",
    list: (title: string) => `Треки «${title}» по порядку`,
    drag: "Потягни, щоб перемістити",
    hint: "Потягни трек за ручку зліва або вибери його й натисни Alt + ↑ / ↓. Порядок сам збережеться на SoundCloud.",
  },
  ownFiles: {
    notSaved: "Власні файли в плейлисті не збереглися: на комп'ютері немає місця",
    onlyHere: "Власні файли в плейлисті видно лише в Cloudify на цьому комп'ютері",
  },
  done: {
    made: (title: string) => `Плейлист «${title}» готовий`,
    madeWith: (title: string, track: string) => `Плейлист «${title}» готовий, у ньому «${track}»`,
    added: (track: string, playlist: string) => `«${track}» додано до «${playlist}»`,
    already: (track: string, playlist: string) => `«${track}» уже в «${playlist}»`,
    renamed: (title: string) => `Тепер це «${title}»`,
    deleted: (title: string) => `«${title}» видалено`,
  },
  failed: {
    create: {
      title: "Плейлист не створився",
      what: (title: string) => `«${title}» не з'явився.`,
    },
    add: {
      title: "Трек не додався",
      what: (track: string, playlist: string) => `«${track}» не потрапив до «${playlist}».`,
    },
    rename: {
      title: "Назва не змінилася",
      what: (title: string) => `«${title}» залишився як був.`,
    },
    remove: {
      title: "Плейлист не видалився",
      what: (title: string) => `«${title}» усе ще на місці.`,
    },
    takeOut: {
      title: "Трек не прибрався",
      what: (track: string, playlist: string) => `«${track}» усе ще в «${playlist}».`,
    },
    order: {
      title: "Порядок не зберігся",
      what: (title: string) => `«${title}» залишився зі старим порядком.`,
    },
  },
};
