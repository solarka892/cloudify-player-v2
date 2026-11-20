import { area } from "@/i18n/area";
import { common } from "@/i18n/common";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

// The person's own files: «Свои файлы» in the library, and the name an own
// file without an artist tag is shown by.

export const local = area({
  ru: {
    /** In place of the artist, for an own file whose tags name none. */
    ownFile: "Свой файл",
    shuffle: "Перемешать свои файлы",
    find: "Найти в своих файлах",
    addFiles: "Добавить файлы…",
    addFolder: "Добавить папку…",
    hint: "или перетащи файлы в окно · mp3, m4a, flac, wav, ogg · никуда не загружаются",
    drop: "Отпусти — и музыка появится здесь",
    empty:
      "Здесь будет музыка с этого компьютера: добавь файлы или папку — или просто перетащи их в окно. Они играют как обычные треки и никуда не загружаются.",
    /** The system's picker. */
    dialog: { folder: "Папка с музыкой", files: "Музыка с компьютера", filter: "Музыка" },
    /** What came of a pick or a drop, in the player's notice. */
    added: (added: number, already: number, unreadable: number) => {
      const parts = [
        added > 0 ? `Добавил ${common.ru.tracks(added)}` : null,
        already > 0 ? `${countIn("ru", already)} уже были` : null,
        unreadable > 0 ? `${countIn("ru", unreadable)} не прочитались как музыка` : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.join(" · ") : "В выбранном не нашлось музыки";
    },
    failed: "Файлы не добавились: папка приложения не открылась",
  },
  en: {
    ownFile: "My file",
    shuffle: "Shuffle my files",
    find: "Find in my files",
    addFiles: "Add files…",
    addFolder: "Add folder…",
    hint: "or drag files into the window · mp3, m4a, flac, wav, ogg · never uploaded anywhere",
    drop: "Let go, and the music will show up here",
    empty:
      "Music from this computer goes here: add files or a folder, or just drag them into the window. They play like any other track and are never uploaded anywhere.",
    dialog: { folder: "Music folder", files: "Music from this computer", filter: "Music" },
    added: (added: number, already: number, unreadable: number) => {
      const parts = [
        added > 0 ? `Added ${common.en.tracks(added)}` : null,
        already > 0
          ? `${countIn("en", already)} ${enPlural(already, ["was", "were"])} already here`
          : null,
        unreadable > 0 ? `${countIn("en", unreadable)} couldn't be read as music` : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.join(" · ") : "No music in what you picked";
    },
    failed: "Files weren't added: the app's folder didn't open",
  },
});
