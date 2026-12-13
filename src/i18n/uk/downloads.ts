import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { common } from "@/i18n/uk/common";

const tracksUk = common.tracks;

export const downloads: Words["downloads"] = {
  reasons: {
    goPlus: "Go+ не завантажується: без підписки це 30 секунд, а з нею файл пережив би підписку",
    encrypted: "SoundCloud віддає цей трек лише зашифрованим — зберегти його не можна",
    network: "Зникла мережа — продовжу сам, коли вона повернеться",
    notAvailable: "SoundCloud не віддає цей трек тут",
    refused: "SoundCloud не дав завантажити цей трек",
    notFound: "Треку більше немає на SoundCloud",
    rateLimited: "SoundCloud просить зачекати — спробуй трохи згодом",
    expired: "Вхід застарів — увійди знову, і завантаження піде далі",
    storage: "Не вдалося записати файл: може, на диску немає місця",
    decode: "SoundCloud надіслав звук у незнайомому вигляді",
    failed: "Завантаження не вдалося",
  },
  says: {
    alreadySaved: "Уже завантажено",
    alreadyComing: "Уже завантажується",
    allSaved: "Усе вже завантажено",
    allSavedOrComing: "Усе вже завантажено або завантажується",
    refusedOne: (title: string, why: string) => `«${title}» — ${why}`,
    savingOne: (title: string) => `Завантажую «${title}»`,
    saving: (n: number, what?: string) => `Завантажую ${tracksUk(n)}${what ? ` ${what}` : ""}`,
    refused: (n: number) => `${tracksUk(n)} не завантажити (Go+ або під замком)`,
    deletedOne: (title: string) => `Видалив завантажене: «${title}»`,
    deleted: (n: number) => `Видалив завантажене: ${tracksUk(n)}`,
    deletedShort: "Видалив завантажене",
  },
  failed: {
    save: "Не вдалося завантажити",
    pause: "Завантаження не стало на паузу",
    resume: "Завантаження не пішло далі",
    pauseAll: "Завантаження не стали на паузу",
    resumeAll: "Завантаження не пішли далі",
    cancel: "Завантаження не скасувалося",
    delete: "Завантажене не видалилося",
    open: "Завантаження не відкрилися",
  },
  folderClosed: "папка завантажень не відкрилася.",
  notSaved: {
    title: (n: number) => (n > 1 ? `Не завантажилися ${tracksUk(n)}` : "Трек не завантажився"),
    text: (title: string, why: string) =>
      `«${title}»: ${why}. Причина кожного — у «Завантаженнях».`,
    short: "Не завантажилося",
  },
  never: {
    local: "Це твій файл — він уже на комп'ютері",
    goPlus: "Go+ не завантажується",
    unplayable: "Цей трек тут не грає — завантажити його не можна",
  },
  button: {
    none: "Завантажити — гратиме без інтернету",
    queued: "Чекає на свою чергу — натисни, щоб поставити на паузу",
    running: (percent: number) => `Завантажується · ${percent} % — натисни, щоб поставити на паузу`,
    paused: (percent: number) => `На паузі · ${percent} % — натисни, щоб продовжити`,
    retry: (why: string) => `${why}. Натисни, щоб спробувати знову`,
    saved: "Завантажено — грає без інтернету. Натисни, щоб видалити копію",
  },
  list: {
    loading: "Список ще завантажується",
    nothing: "Тут нічого завантажувати: лише Go+ або те, що тут не грає",
    all: "Усе завантажено — грає без інтернету. Натисни, щоб видалити копії",
    some: (have: number, of: number) =>
      `Завантажено ${countIn("uk", have)} із ${countIn("uk", of)} — завантажити решту`,
    cancel: (left: number) =>
      `Скасувати завантаження: ще не завантажено ${countIn("uk", left)}. Завантажене залишиться`,
  },
  view: {
    running: (percent: number) => `Завантажується · ${percent} %`,
    queued: "Чекає на чергу",
    paused: (percent: number) => `На паузі · ${percent} %`,
    cancel: "Скасувати завантаження",
    cancelOne: (title: string) => `Скасувати завантаження: ${title}`,
    shuffleFound: "Перемішати знайдене",
    shuffle: "Перемішати завантаження",
    find: "Знайти в завантаженнях",
    going: "Завантажується",
    pauseAll: "Пауза всім",
    resumeAll: "Продовжити всі",
    more: (n: number) => `і ще ${countIn("uk", n)} у черзі`,
    saved: "Завантажено",
    found: (n: number) => `знайшлося ${countIn("uk", n)}`,
    savedCount: (n: number, size: string) => `${tracksUk(n)} · ${size} · лише на цьому комп'ютері`,
    deleteAll: "Видалити всі копії",
    empty:
      "Тут буде те, що ти завантажиш: натисни ↓ біля треку або «Завантажити» біля плейлиста — і він гратиме без інтернету.",
    wall: "Завантаження",
  },
};
