import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";
import { common } from "@/i18n/uk/common";

export const local: Words["local"] = {
  ownFile: "Власний файл",
  title: "Мої файли",
  lead: "Музика з цього комп'ютера. Нікуди не завантажується — грає як звичайний трек.",
  shuffle: "Перемішати мої файли",
  find: "Знайти в моїх файлах",
  addFiles: "Додати файли…",
  addFolder: "Додати папку…",
  hint: "або перетягни файли у вікно · mp3, m4a, flac, wav, ogg",
  drop: "Відпусти — і музика з'явиться тут",
  empty:
    "Тут буде музика з цього комп'ютера: додай файли чи папку — або просто перетягни їх у вікно. Вони грають як звичайні треки й нікуди не завантажуються.",
  copy: {
    label: "Зберігати копію в Cloudify",
    on: "Файл копіюється в папку застосунку і грає, навіть якщо оригінал переїде чи видалиться",
    off: "Cloudify лише запам'ятає, де лежить файл: переїде — перестане грати",
  },
  room: (count: number, copies: number, size: string) =>
    copies > 0
      ? `${common.tracks(count)} · ${countIn("uk", copies)} ${ruPlural(copies, ["копія", "копії", "копій"])} у Cloudify — ${size}`
      : common.tracks(count),
  view: {
    label: "Як показати",
    all: "Усі",
    liked: "Лайкнуті",
    albums: "Альбоми",
    artists: "Артисти",
  },
  noLiked:
    "Лайкнутих власних файлів поки немає: постав серденько в плеєрі — лайк зберігається в Cloudify.",
  noAlbum: "Без альбому",
  dialog: { folder: "Папка з музикою", files: "Музика з комп'ютера", filter: "Музика" },
  added: (added: number, already: number, unreadable: number, uncopied = 0) => {
    const parts = [
      added > 0 ? `Додав ${common.tracks(added)}` : null,
      already > 0 ? `${countIn("uk", already)} уже було` : null,
      unreadable > 0 ? `${countIn("uk", unreadable)} не прочиталися як музика` : null,
      uncopied > 0 ? `${countIn("uk", uncopied)} не скопіювалися — запам'ятав, де лежать` : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(" · ") : "У вибраному не знайшлося музики";
  },
  failed: "Файли не додалися: папка застосунку не відкрилася",
  edit: {
    menu: "Змінити…",
    title: "Змінити трек",
    fields: {
      title: "Назва",
      artist: "Артист",
      album: "Альбом",
      year: "Рік",
      genre: "Жанр",
    },
    yearBad: "Рік — це чотири цифри",
    cover: "Обкладинка",
    noCover: "Без обкладинки",
    chooseCover: "Вибрати картинку…",
    fromFile: "З файлу",
    removeCover: "Прибрати",
    coverDialog: "Обкладинка для треку",
    coverFilter: "Картинки",
    coverWill: {
      image: "Нова картинка",
      cropped: "Нова картинка, обрізана",
      fromFile: "Візьму обкладинку із самого файлу",
      remove: "Обкладинки не буде",
    },
    cropCover: "Обрізати",
    crop: {
      title: "Обрізати обкладинку",
      hint: "Тягни картинку, коліщатко — ближче чи далі",
      zoom: "Масштаб",
      zoomAt: (zoom: number) => `${zoom.toFixed(1).replace(".", ",")}×`,
      turn: "Повернути",
      flip: "Віддзеркалити",
      reset: "Як було",
      apply: "Готово",
      cancel: "Назад",
      unreadable: "Цю картинку не вдалося відкрити",
      failed: "Не вдалося зробити картинку",
    },
    sound: {
      title: "Звук",
      hint: "Змінюється лише те, як трек грає в Cloudify — сам файл залишається незмінним",
      loading: "Малюю хвилю…",
      noWave: "Хвилю намалювати не вийшло — час можна ввести руками",
      start: "Початок",
      end: "Кінець",
      timeHint: "Хвилини:секунди, наприклад 1:05.3",
      badTime: "Час пишеться так: 1:05.3",
      listenStart: "Послухати початок",
      listenEnd: "Послухати кінець",
      stop: "Зупинити",
      plays: (length: string) => `Грає ${length}`,
      fadeIn: "Плавний початок",
      fadeOut: "Плавний кінець",
      off: "ні",
      seconds: (seconds: number) =>
        seconds === 0 ? "ні" : `${seconds.toFixed(1).replace(".", ",")} с`,
      gain: "Гучність",
      quieter: "Тихіше",
      louder: "Гучніше",
      db: (db: number) =>
        db === 0
          ? "як у файлі"
          : `${db > 0 ? "+" : "−"}${Math.abs(db).toFixed(1).replace(".", ",")} дБ`,
      normalize: "Вирівняти",
      normalizeHint: "Найгучніше місце — майже до межі, без спотворень",
      measuring: "Вимірюю гучність…",
      reset: "Як у файлі",
    },
    writeTags: "Записати і в сам файл",
    writeHint: "Лише в копію в Cloudify — твій оригінал не змінюється",
    notWritable: (format: string) =>
      `У ${format.toUpperCase()} записувати поки не вмію — зміни зберігаються в Cloudify`,
    remembered: "Це не копія, а твій файл: зміни зберігаються лише в Cloudify, файл не змінюється",
    copiedFrom: (path: string) => `Копія в Cloudify · з ${path}`,
    lies: (path: string) => `Лежить тут: ${path}`,
    missing: "Файлу більше немає на місці",
    save: "Зберегти",
    cancel: "Скасувати",
    saved: (title: string, written: boolean) =>
      written ? `Зберіг «${title}» — і в файл теж` : `Зберіг «${title}»`,
    noCoverInFile: "У самому файлі обкладинки немає — трек залишився без неї",
    badPicture: "Картинка не підійшла: потрібен JPG або PNG до 20 МБ",
    failed: "Не збереглося: папка застосунку не відкрилася",
    unreadable: "Не вдалося відкрити цей файл",
  },
};
