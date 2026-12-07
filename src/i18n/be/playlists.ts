import type { Words } from "@/i18n";

export const playlists: Words["playlists"] = {
  form: {
    name: "Назва",
    nameLabel: "Назва плэйліста",
    who: "Хто бачыць плэйліст",
    everyone: "Бачаць усе",
    onlyMe: "Толькі я",
    create: "Стварыць",
    createAndAdd: "Стварыць і дадаць",
  },
  newPlaylist: {
    title: "Новы плэйліст",
    text: "З'явіцца на SoundCloud у цябе ў профілі і тут.",
    withTrack: (title: string) => `З «${title}» унутры.`,
  },
  addTo: {
    title: "Дадаць у плэйліст",
    newOne: "Новы плэйліст…",
    find: "Знайсці плэйліст",
    loading: "Загружаю твае плэйлісты…",
    none: "Сваіх плэйлістаў пакуль няма — ствары першы.",
  },
  rename: { title: "Перайменаваць", save: "Захаваць" },
  remove: {
    title: "Выдаліць плэйліст",
    ask: (title: string) => `Выдаліць «${title}»?`,
    text: "Ён знікне і тут, і на SoundCloud, і вярнуць яго будзе нельга. Самі трэкі нікуды не дзенуцца.",
    confirm: "Выдаліць",
  },
  tracks: {
    remove: "Прыбраць з плэйліста",
    removeOne: (title: string) => `Прыбраць «${title}» з плэйліста`,
    removed: (track: string, playlist: string) => `Прыбраў «${track}» з «${playlist}»`,
    removedShort: (track: string) => `Прыбраў «${track}»`,
    undo: "Вярнуць",
    arrange: "Памяняць парадак",
    arranged: "Гатова",
    list: (title: string) => `Трэкі «${title}» па парадку`,
    drag: "Перацягні, каб пераставіць",
    hint: "Цягні трэк за ручку злева або выберы яго і цісні Alt + ↑ / ↓. Парадак захаваецца на SoundCloud сам.",
  },
  ownFiles: {
    notSaved: "Свае файлы ў плэйлісце не захаваліся: на камп'ютары няма месца",
    onlyHere: "Свае файлы ў плэйлісце відаць толькі ў Cloudify на гэтым камп'ютары",
  },
  done: {
    made: (title: string) => `Плэйліст «${title}» гатовы`,
    madeWith: (title: string, track: string) => `Плэйліст «${title}» гатовы, «${track}» у ім`,
    added: (track: string, playlist: string) => `«${track}» — у «${playlist}»`,
    already: (track: string, playlist: string) => `«${track}» ужо ёсць у «${playlist}»`,
    renamed: (title: string) => `Цяпер ён называецца «${title}»`,
    deleted: (title: string) => `«${title}» выдалены`,
  },
  failed: {
    create: {
      title: "Плэйліст не стварыўся",
      what: (title: string) => `«${title}» не з'явіўся.`,
    },
    add: {
      title: "Трэк не дадаўся",
      what: (track: string, playlist: string) => `«${track}» не трапіў у «${playlist}».`,
    },
    rename: {
      title: "Назва не памянялася",
      what: (title: string) => `«${title}» застаўся як быў.`,
    },
    remove: {
      title: "Плэйліст не выдаліўся",
      what: (title: string) => `«${title}» застаўся на месцы.`,
    },
    takeOut: {
      title: "Трэк не прыбраўся",
      what: (track: string, playlist: string) => `«${track}» застаўся ў «${playlist}».`,
    },
    order: {
      title: "Парадак не захаваўся",
      what: (title: string) => `У «${title}» застаўся ранейшы парадак.`,
    },
  },
};
