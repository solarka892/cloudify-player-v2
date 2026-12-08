import { area } from "@/i18n/area";
import { common } from "@/i18n/common";
import { countIn } from "@/i18n/numbers";
import { enPlural, ruPlural } from "@/i18n/plural";

// The person's own files: the «Мои файлы» tab (and the library section that
// shows the same wall), its edit panel, and the name an own file without an
// artist tag is shown by.

export const local = area({
  ru: {
    /** In place of the artist, for an own file whose tags name none. */
    ownFile: "Свой файл",
    /** The tab's one big word. */
    title: "Мои файлы",
    lead: "Музыка с этого компьютера. Никуда не загружается — играет как обычный трек.",
    shuffle: "Перемешать мои файлы",
    find: "Найти в моих файлах",
    addFiles: "Добавить файлы…",
    addFolder: "Добавить папку…",
    hint: "или перетащи файлы в окно · mp3, m4a, flac, wav, ogg",
    drop: "Отпусти — и музыка появится здесь",
    empty:
      "Здесь будет музыка с этого компьютера: добавь файлы или папку — или просто перетащи их в окно. Они играют как обычные треки и никуда не загружаются.",
    /** The switch that decides whether new files are copied into the app's folder. */
    copy: {
      label: "Хранить копию в Cloudify",
      on: "Файл копируется в папку приложения и играет, даже если оригинал переедет или удалится",
      off: "Cloudify только запомнит, где лежит файл: переедет — перестанет играть",
    },
    /** What the own files take, under the actions. */
    room: (count: number, copies: number, size: string) =>
      copies > 0
        ? `${common.ru.tracks(count)} · ${countIn("ru", copies)} ${ruPlural(copies, ["копия", "копии", "копий"])} в Cloudify — ${size}`
        : common.ru.tracks(count),
    /** How the wall is laid out. */
    view: {
      label: "Как показать",
      all: "Все",
      liked: "Лайкнутые",
      albums: "Альбомы",
      artists: "Артисты",
    },
    noLiked:
      "Лайкнутых своих файлов пока нет: поставь сердечко в плеере — лайк хранится в Cloudify.",
    noAlbum: "Без альбома",
    /** The system's picker. */
    dialog: { folder: "Папка с музыкой", files: "Музыка с компьютера", filter: "Музыка" },
    /** What came of a pick or a drop, in the player's notice. */
    added: (added: number, already: number, unreadable: number, uncopied = 0) => {
      const parts = [
        added > 0 ? `Добавил ${common.ru.tracks(added)}` : null,
        already > 0 ? `${countIn("ru", already)} уже были` : null,
        unreadable > 0 ? `${countIn("ru", unreadable)} не прочитались как музыка` : null,
        uncopied > 0 ? `${countIn("ru", uncopied)} не скопировались — запомнил, где лежат` : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.join(" · ") : "В выбранном не нашлось музыки";
    },
    failed: "Файлы не добавились: папка приложения не открылась",
    /** The edit panel. */
    edit: {
      menu: "Изменить…",
      title: "Изменить трек",
      fields: {
        title: "Название",
        artist: "Артист",
        album: "Альбом",
        year: "Год",
        genre: "Жанр",
      },
      yearBad: "Год — это четыре цифры",
      cover: "Обложка",
      noCover: "Без обложки",
      chooseCover: "Выбрать картинку…",
      fromFile: "Из файла",
      removeCover: "Убрать",
      coverDialog: "Обложка для трека",
      coverFilter: "Картинки",
      /** What becomes of the cover on «Сохранить». */
      coverWill: {
        image: "Новая картинка",
        cropped: "Новая картинка, обрезанная",
        fromFile: "Возьму обложку из самого файла",
        remove: "Обложки не будет",
      },
      cropCover: "Обрезать",
      /** The cover's crop step. */
      crop: {
        title: "Обрезать обложку",
        hint: "Тяни картинку, колесо — ближе или дальше",
        zoom: "Масштаб",
        zoomAt: (zoom: number) => `${zoom.toFixed(1).replace(".", ",")}×`,
        turn: "Повернуть",
        flip: "Отразить",
        reset: "Как было",
        apply: "Готово",
        cancel: "Назад",
        unreadable: "Эту картинку не получилось открыть",
        failed: "Не получилось сделать картинку",
      },
      /** How the track itself plays: trim, fades, loudness. */
      sound: {
        title: "Звук",
        hint: "Меняется только то, как трек играет в Cloudify — сам файл остаётся прежним",
        loading: "Рисую волну…",
        noWave: "Волну нарисовать не вышло — время можно ввести руками",
        start: "Начало",
        end: "Конец",
        timeHint: "Минуты:секунды, например 1:05.3",
        badTime: "Время пишется так: 1:05.3",
        listenStart: "Послушать начало",
        listenEnd: "Послушать конец",
        stop: "Остановить",
        plays: (length: string) => `Играет ${length}`,
        fadeIn: "Плавное начало",
        fadeOut: "Плавный конец",
        off: "нет",
        seconds: (seconds: number) =>
          seconds === 0 ? "нет" : `${seconds.toFixed(1).replace(".", ",")} с`,
        gain: "Громкость",
        quieter: "Тише",
        louder: "Громче",
        db: (db: number) =>
          db === 0
            ? "как в файле"
            : `${db > 0 ? "+" : "−"}${Math.abs(db).toFixed(1).replace(".", ",")} дБ`,
        normalize: "Выровнять",
        normalizeHint: "Самое громкое место — почти до предела, без искажений",
        measuring: "Измеряю громкость…",
        reset: "Как в файле",
      },
      writeTags: "Записать и в сам файл",
      writeHint: "Только в копию в Cloudify — твой оригинал не меняется",
      notWritable: (format: string) =>
        `В ${format.toUpperCase()} записывать пока не умею — изменения хранятся в Cloudify`,
      remembered:
        "Это не копия, а твой файл: изменения хранятся только в Cloudify, файл не меняется",
      copiedFrom: (path: string) => `Копия в Cloudify · из ${path}`,
      lies: (path: string) => `Лежит здесь: ${path}`,
      missing: "Файла больше нет на месте",
      save: "Сохранить",
      cancel: "Отмена",
      saved: (title: string, written: boolean) =>
        written ? `Сохранил «${title}» — и в файл тоже` : `Сохранил «${title}»`,
      noCoverInFile: "В самом файле обложки нет — трек остался без неё",
      badPicture: "Картинка не подошла: нужен JPG или PNG до 20 МБ",
      failed: "Не сохранилось: папка приложения не открылась",
      unreadable: "Не получилось открыть этот файл",
    },
  },
  en: {
    ownFile: "My file",
    title: "My files",
    lead: "Music from this computer. Never uploaded anywhere — plays like any other track.",
    shuffle: "Shuffle my files",
    find: "Find in my files",
    addFiles: "Add files…",
    addFolder: "Add folder…",
    hint: "or drag files into the window · mp3, m4a, flac, wav, ogg",
    drop: "Let go, and the music will show up here",
    empty:
      "Music from this computer goes here: add files or a folder, or just drag them into the window. They play like any other track and are never uploaded anywhere.",
    copy: {
      label: "Keep a copy in Cloudify",
      on: "The file is copied into the app's folder and keeps playing even if the original moves or is deleted",
      off: "Cloudify only remembers where the file is: if it moves, it stops playing",
    },
    room: (count: number, copies: number, size: string) =>
      copies > 0
        ? `${common.en.tracks(count)} · ${countIn("en", copies)} ${enPlural(copies, ["copy", "copies"])} in Cloudify — ${size}`
        : common.en.tracks(count),
    view: { label: "Show as", all: "All", liked: "Liked", albums: "Albums", artists: "Artists" },
    noLiked:
      "No liked files of your own yet: press the heart in the player — the like is kept in Cloudify.",
    noAlbum: "No album",
    dialog: { folder: "Music folder", files: "Music from this computer", filter: "Music" },
    added: (added: number, already: number, unreadable: number, uncopied = 0) => {
      const parts = [
        added > 0 ? `Added ${common.en.tracks(added)}` : null,
        already > 0
          ? `${countIn("en", already)} ${enPlural(already, ["was", "were"])} already here`
          : null,
        unreadable > 0 ? `${countIn("en", unreadable)} couldn't be read as music` : null,
        uncopied > 0
          ? `${countIn("en", uncopied)} couldn't be copied — remembered where they are`
          : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.join(" · ") : "No music in what you picked";
    },
    failed: "Files weren't added: the app's folder didn't open",
    edit: {
      menu: "Edit…",
      title: "Edit track",
      fields: {
        title: "Title",
        artist: "Artist",
        album: "Album",
        year: "Year",
        genre: "Genre",
      },
      yearBad: "A year is four digits",
      cover: "Cover",
      noCover: "No cover",
      chooseCover: "Choose a picture…",
      fromFile: "From the file",
      removeCover: "Remove",
      coverDialog: "Cover for the track",
      coverFilter: "Pictures",
      coverWill: {
        image: "New picture",
        cropped: "New picture, cropped",
        fromFile: "Will take the cover from the file itself",
        remove: "No cover",
      },
      cropCover: "Crop",
      crop: {
        title: "Crop the cover",
        hint: "Drag the picture, scroll to zoom in or out",
        zoom: "Zoom",
        zoomAt: (zoom: number) => `${zoom.toFixed(1)}×`,
        turn: "Rotate",
        flip: "Flip",
        reset: "Start over",
        apply: "Done",
        cancel: "Back",
        unreadable: "Couldn't open this picture",
        failed: "Couldn't make the picture",
      },
      sound: {
        title: "Sound",
        hint: "Only how the track plays in Cloudify changes — the file itself stays as it is",
        loading: "Drawing the waveform…",
        noWave: "Couldn't draw the waveform — you can type the times in",
        start: "Start",
        end: "End",
        timeHint: "Minutes:seconds, like 1:05.3",
        badTime: "Write the time like this: 1:05.3",
        listenStart: "Listen to the start",
        listenEnd: "Listen to the end",
        stop: "Stop",
        plays: (length: string) => `Plays ${length}`,
        fadeIn: "Fade in",
        fadeOut: "Fade out",
        off: "off",
        seconds: (seconds: number) => (seconds === 0 ? "off" : `${seconds.toFixed(1)} s`),
        gain: "Volume",
        quieter: "Quieter",
        louder: "Louder",
        db: (db: number) =>
          db === 0 ? "as in the file" : `${db > 0 ? "+" : "−"}${Math.abs(db).toFixed(1)} dB`,
        normalize: "Normalize",
        normalizeHint: "The loudest moment goes almost to the limit, without distortion",
        measuring: "Measuring loudness…",
        reset: "As in the file",
      },
      writeTags: "Write into the file too",
      writeHint: "Only into Cloudify's copy — your original is not changed",
      notWritable: (format: string) =>
        `Can't write into ${format.toUpperCase()} yet — the changes are kept in Cloudify`,
      remembered:
        "This is your own file, not a copy: the changes are kept only in Cloudify and the file is not changed",
      copiedFrom: (path: string) => `Copy in Cloudify · from ${path}`,
      lies: (path: string) => `Lies here: ${path}`,
      missing: "The file isn't there any more",
      save: "Save",
      cancel: "Cancel",
      saved: (title: string, written: boolean) =>
        written ? `Saved “${title}” — into the file too` : `Saved “${title}”`,
      noCoverInFile: "The file itself has no cover — the track is left without one",
      badPicture: "That picture won't do: it needs to be a JPG or PNG up to 20 MB",
      failed: "Not saved: the app's folder didn't open",
      unreadable: "Couldn't open this file",
    },
  },
});
