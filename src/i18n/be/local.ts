import type { Words } from "@/i18n";
import { common } from "@/i18n/be/common";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

export const local: Words["local"] = {
  ownFile: "Свой файл",
  title: "Мае файлы",
  lead: "Музыка з гэтага камп'ютара. Нікуды не загружаецца — грае як звычайны трэк.",
  shuffle: "Перамяшаць мае файлы",
  find: "Знайсці ў маіх файлах",
  addFiles: "Дадаць файлы…",
  addFolder: "Дадаць папку…",
  hint: "ці перацягні файлы ў акно · mp3, m4a, flac, wav, ogg",
  drop: "Адпусці — і музыка з'явіцца тут",
  empty:
    "Тут будзе музыка з гэтага камп'ютара: дадай файлы ці папку — або проста перацягні іх у акно. Яны граюць як звычайныя трэкі і нікуды не загружаюцца.",
  copy: {
    label: "Захоўваць копію ў Cloudify",
    on: "Файл капіюецца ў папку праграмы і грае, нават калі арыгінал пераедзе ці выдаліцца",
    off: "Cloudify толькі запомніць, дзе ляжыць файл: пераедзе — перастане граць",
  },
  // «у» turns into «ў» after a vowel: «2 копіі ў Cloudify», but «5 копій у Cloudify».
  room: (count: number, copies: number, size: string) =>
    copies > 0
      ? `${common.tracks(count)} · ${countIn("be", copies)} ${ruPlural(copies, ["копія ў", "копіі ў", "копій у"])} Cloudify — ${size}`
      : common.tracks(count),
  view: {
    label: "Як паказаць",
    all: "Усе",
    liked: "Лайкнутыя",
    albums: "Альбомы",
    artists: "Артысты",
  },
  noLiked:
    "Лайкнутых сваіх файлаў пакуль няма: пастаў сэрцайка ў плэеры — лайк захоўваецца ў Cloudify.",
  noAlbum: "Без альбома",
  dialog: { folder: "Папка з музыкай", files: "Музыка з камп'ютара", filter: "Музыка" },
  added: (added: number, already: number, unreadable: number, uncopied = 0) => {
    const parts = [
      added > 0 ? `Дадаў ${common.tracks(added)}` : null,
      already > 0 ? `${countIn("be", already)} ужо былі` : null,
      unreadable > 0 ? `${countIn("be", unreadable)} не прачыталіся як музыка` : null,
      uncopied > 0 ? `${countIn("be", uncopied)} не скапіяваліся — запомніў, дзе ляжаць` : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(" · ") : "У выбраным не знайшлося музыкі";
  },
  failed: "Файлы не дадаліся: папка праграмы не адкрылася",
  edit: {
    menu: "Змяніць…",
    title: "Змяніць трэк",
    fields: {
      title: "Назва",
      artist: "Артыст",
      album: "Альбом",
      year: "Год",
      genre: "Жанр",
    },
    yearBad: "Год — гэта чатыры лічбы",
    cover: "Вокладка",
    noCover: "Без вокладкі",
    chooseCover: "Выбраць карцінку…",
    fromFile: "З файла",
    removeCover: "Прыбраць",
    coverDialog: "Вокладка для трэка",
    coverFilter: "Карцінкі",
    coverWill: {
      image: "Новая карцінка",
      cropped: "Новая карцінка, абрэзаная",
      fromFile: "Вазьму вокладку з самога файла",
      remove: "Вокладкі не будзе",
    },
    cropCover: "Абрэзаць",
    crop: {
      title: "Абрэзаць вокладку",
      hint: "Цягні карцінку, кола мышы — бліжэй ці далей",
      zoom: "Маштаб",
      zoomAt: (zoom: number) => `${zoom.toFixed(1).replace(".", ",")}×`,
      turn: "Павярнуць",
      flip: "Адлюстраваць",
      reset: "Як было",
      apply: "Гатова",
      cancel: "Назад",
      unreadable: "Гэту карцінку не атрымалася адкрыць",
      failed: "Не атрымалася зрабіць карцінку",
    },
    sound: {
      title: "Гук",
      hint: "Мяняецца толькі тое, як трэк грае ў Cloudify — сам файл застаецца ранейшым",
      loading: "Малюю хвалю…",
      noWave: "Хвалю намаляваць не выйшла — час можна ўвесці рукамі",
      start: "Пачатак",
      end: "Канец",
      timeHint: "Хвіліны:секунды, напрыклад 1:05.3",
      badTime: "Час пішацца так: 1:05.3",
      listenStart: "Паслухаць пачатак",
      listenEnd: "Паслухаць канец",
      stop: "Спыніць",
      plays: (length: string) => `Грае ${length}`,
      fadeIn: "Плаўны пачатак",
      fadeOut: "Плаўны канец",
      off: "няма",
      seconds: (seconds: number) =>
        seconds === 0 ? "няма" : `${seconds.toFixed(1).replace(".", ",")} с`,
      gain: "Гучнасць",
      quieter: "Цішэй",
      louder: "Гучней",
      db: (db: number) =>
        db === 0
          ? "як у файле"
          : `${db > 0 ? "+" : "−"}${Math.abs(db).toFixed(1).replace(".", ",")} дБ`,
      normalize: "Выраўняць",
      normalizeHint: "Самае гучнае месца — амаль да мяжы, без скажэнняў",
      measuring: "Вымяраю гучнасць…",
      reset: "Як у файле",
    },
    writeTags: "Запісаць і ў сам файл",
    writeHint: "Толькі ў копію ў Cloudify — твой арыгінал не мяняецца",
    notWritable: (format: string) =>
      `У ${format.toUpperCase()} запісваць пакуль не ўмею — змены захоўваюцца ў Cloudify`,
    remembered: "Гэта не копія, а твой файл: змены захоўваюцца толькі ў Cloudify, файл не мяняецца",
    copiedFrom: (path: string) => `Копія ў Cloudify · з ${path}`,
    lies: (path: string) => `Ляжыць тут: ${path}`,
    missing: "Файла больш няма на месцы",
    save: "Захаваць",
    cancel: "Адмена",
    saved: (title: string, written: boolean) =>
      written ? `Захаваў «${title}» — і ў файл таксама` : `Захаваў «${title}»`,
    noCoverInFile: "У самім файле вокладкі няма — трэк застаўся без яе",
    badPicture: "Карцінка не падышла: патрэбны JPG ці PNG да 20 МБ",
    failed: "Не захавалася: папка праграмы не адкрылася",
    unreadable: "Не атрымалася адкрыць гэты файл",
  },
};
