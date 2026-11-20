import { area } from "@/i18n/area";

// Your own playlists changed from the app: the panels that make, fill, rename
// and delete them, and what the player's notice says after.

export const playlists = area({
  ru: {
    /** The name and who sees it, inside «Новый плейлист». */
    form: {
      name: "Название",
      nameLabel: "Название плейлиста",
      who: "Кто видит плейлист",
      everyone: "Видят все",
      onlyMe: "Только я",
      create: "Создать",
      createAndAdd: "Создать и добавить",
    },
    newPlaylist: {
      title: "Новый плейлист",
      text: "Появится на SoundCloud у тебя в профиле и здесь.",
      withTrack: (title: string) => `С «${title}» внутри.`,
    },
    addTo: {
      title: "Добавить в плейлист",
      newOne: "Новый плейлист…",
      find: "Найти плейлист",
      loading: "Загружаю твои плейлисты…",
      none: "Своих плейлистов пока нет — создай первый.",
    },
    rename: { title: "Переименовать", save: "Сохранить" },
    remove: {
      title: "Удалить плейлист",
      ask: (title: string) => `Удалить «${title}»?`,
      text: "Он исчезнет и здесь, и на SoundCloud, и вернуть его будет нельзя. Сами треки никуда не денутся.",
      confirm: "Удалить",
    },
    /** What happened, in the player's notice. */
    done: {
      made: (title: string) => `Плейлист «${title}» готов`,
      madeWith: (title: string, track: string) => `Плейлист «${title}» готов, «${track}» в нём`,
      added: (track: string, playlist: string) => `«${track}» — в «${playlist}»`,
      already: (track: string, playlist: string) => `«${track}» уже есть в «${playlist}»`,
      renamed: (title: string) => `Теперь он называется «${title}»`,
      deleted: (title: string) => `«${title}» удалён`,
    },
    /** What did not happen, and what stayed as it was (the reason is added after it). */
    failed: {
      create: {
        title: "Плейлист не создался",
        what: (title: string) => `«${title}» не появился.`,
      },
      add: {
        title: "Трек не добавился",
        what: (track: string, playlist: string) => `«${track}» не попал в «${playlist}».`,
      },
      rename: {
        title: "Название не поменялось",
        what: (title: string) => `«${title}» остался как был.`,
      },
      remove: {
        title: "Плейлист не удалился",
        what: (title: string) => `«${title}» остался на месте.`,
      },
    },
  },
  en: {
    form: {
      name: "Name",
      nameLabel: "Playlist name",
      who: "Who sees the playlist",
      everyone: "Everyone",
      onlyMe: "Only me",
      create: "Create",
      createAndAdd: "Create and add",
    },
    newPlaylist: {
      title: "New playlist",
      text: "It will show up on your SoundCloud profile and here.",
      withTrack: (title: string) => `With “${title}” in it.`,
    },
    addTo: {
      title: "Add to playlist",
      newOne: "New playlist…",
      find: "Find a playlist",
      loading: "Loading your playlists…",
      none: "You have no playlists yet — make the first one.",
    },
    rename: { title: "Rename", save: "Save" },
    remove: {
      title: "Delete playlist",
      ask: (title: string) => `Delete “${title}”?`,
      text: "It will be gone both here and on SoundCloud, and you can't bring it back. The tracks themselves stay where they are.",
      confirm: "Delete",
    },
    done: {
      made: (title: string) => `Playlist “${title}” is ready`,
      madeWith: (title: string, track: string) =>
        `Playlist “${title}” is ready, with “${track}” in it`,
      added: (track: string, playlist: string) => `“${track}” added to “${playlist}”`,
      already: (track: string, playlist: string) => `“${track}” is already in “${playlist}”`,
      renamed: (title: string) => `It's now called “${title}”`,
      deleted: (title: string) => `“${title}” deleted`,
    },
    failed: {
      create: {
        title: "Playlist wasn't created",
        what: (title: string) => `“${title}” didn't appear.`,
      },
      add: {
        title: "Track wasn't added",
        what: (track: string, playlist: string) => `“${track}” didn't make it into “${playlist}”.`,
      },
      rename: {
        title: "Name didn't change",
        what: (title: string) => `“${title}” stayed as it was.`,
      },
      remove: {
        title: "Playlist wasn't deleted",
        what: (title: string) => `“${title}” is still there.`,
      },
    },
  },
});
