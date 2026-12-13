import type { Words } from "@/i18n";
import { common } from "@/i18n/be/common";
import { countIn } from "@/i18n/numbers";

const tracksBe = common.tracks;

export const downloads: Words["downloads"] = {
  reasons: {
    goPlus: "Go+ не спампоўваецца: без падпіскі гэта 30 секунд, а з ёй файл перажыў бы падпіску",
    encrypted: "SoundCloud аддае гэты трэк толькі зашыфраваным — захаваць яго нельга",
    network: "Знікла сетка — працягну сам, калі яна вернецца",
    notAvailable: "SoundCloud не аддае гэты трэк тут",
    refused: "SoundCloud не даў спампаваць гэты трэк",
    notFound: "Трэка больш няма на SoundCloud",
    rateLimited: "SoundCloud просіць пачакаць — паспрабуй крыху пазней",
    expired: "Уваход састарэў — увайдзі зноў, і спампоўка пойдзе далей",
    storage: "Не атрымалася запісаць файл: можа, на дыску няма месца",
    decode: "SoundCloud даслаў гук у незнаёмым выглядзе",
    failed: "Спампоўка не ўдалася",
  },
  says: {
    alreadySaved: "Ужо спампавана",
    alreadyComing: "Ужо спампоўваецца",
    allSaved: "Усё ўжо спампавана",
    allSavedOrComing: "Усё ўжо спампавана ці спампоўваецца",
    refusedOne: (title: string, why: string) => `«${title}» — ${why}`,
    savingOne: (title: string) => `Спампоўваю «${title}»`,
    saving: (n: number, what?: string) => `Спампоўваю ${tracksBe(n)}${what ? ` ${what}` : ""}`,
    refused: (n: number) => `${tracksBe(n)} не спампаваць (Go+ ці пад замком)`,
    deletedOne: (title: string) => `Выдаліў спампаванае: «${title}»`,
    deleted: (n: number) => `Выдаліў спампаванае: ${tracksBe(n)}`,
    deletedShort: "Выдаліў спампаванае",
  },
  failed: {
    save: "Не атрымалася спампаваць",
    pause: "Спампоўка не стала на паўзу",
    resume: "Спампоўка не пайшла далей",
    pauseAll: "Спампоўкі не сталі на паўзу",
    resumeAll: "Спампоўкі не пайшлі далей",
    cancel: "Спампоўка не скасавалася",
    delete: "Спампаванае не выдалілася",
    open: "Спампоўкі не адкрыліся",
  },
  folderClosed: "папка спамповак не адкрылася.",
  notSaved: {
    title: (n: number) => (n > 1 ? `Не спампаваліся ${tracksBe(n)}` : "Трэк не спампаваўся"),
    text: (title: string, why: string) => `«${title}»: ${why}. Прычына кожнага — у «Спампоўках».`,
    short: "Не спампавалася",
  },
  never: {
    local: "Гэта твой файл — ён ужо на камп'ютары",
    goPlus: "Go+ не спампоўваецца",
    unplayable: "Гэты трэк тут не грае — спампаваць яго нельга",
  },
  button: {
    none: "Спампаваць — будзе граць без інтэрнэту",
    queued: "Чакае сваёй чаргі — націсні, каб паставіць на паўзу",
    running: (percent: number) => `Спампоўваецца · ${percent} % — націсні, каб паставіць на паўзу`,
    paused: (percent: number) => `На паўзе · ${percent} % — націсні, каб працягнуць`,
    retry: (why: string) => `${why}. Націсні, каб паспрабаваць зноў`,
    saved: "Спампавана — грае без інтэрнэту. Націсні, каб выдаліць копію",
  },
  list: {
    loading: "Спіс яшчэ загружаецца",
    nothing: "Тут няма чаго спампаваць: толькі Go+ ці тое, што тут не грае",
    all: "Усё спампавана — грае без інтэрнэту. Націсні, каб выдаліць копіі",
    some: (have: number, of: number) =>
      `Спампавана ${countIn("be", have)} з ${countIn("be", of)} — спампаваць астатняе`,
    cancel: (left: number) =>
      `Скасаваць спампоўку: яшчэ не спампавана ${countIn("be", left)}. Спампаванае застанецца`,
  },
  view: {
    running: (percent: number) => `Спампоўваецца · ${percent} %`,
    queued: "Чакае чаргі",
    paused: (percent: number) => `На паўзе · ${percent} %`,
    cancel: "Скасаваць спампоўку",
    cancelOne: (title: string) => `Скасаваць спампоўку: ${title}`,
    shuffleFound: "Перамяшаць знойдзенае",
    shuffle: "Перамяшаць спампоўкі",
    find: "Знайсці ў спампоўках",
    going: "Спампоўваецца",
    pauseAll: "Паўза ўсім",
    resumeAll: "Працягнуць усе",
    more: (n: number) => `і яшчэ ${countIn("be", n)} у чарзе`,
    saved: "Спампавана",
    found: (n: number) => `знайшлося ${countIn("be", n)}`,
    savedCount: (n: number, size: string) =>
      `${tracksBe(n)} · ${size} · толькі на гэтым камп'ютары`,
    deleteAll: "Выдаліць усе копіі",
    empty:
      "Тут будзе тое, што ты спампуеш: націсні ↓ каля трэка ці «Спампаваць» каля плэйліста — і ён будзе граць без інтэрнэту.",
    wall: "Спампоўкі",
  },
};
