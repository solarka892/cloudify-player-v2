import type { Words } from "@/i18n";
import { common } from "@/i18n/be/common";
import { countIn } from "@/i18n/numbers";

export const storage: Words["storage"] = {
  local: (total: string | null) =>
    `Усё гэта ляжыць на гэтым камп'ютары і нікуды не адпраўляецца, акрамя папкі воблака, калі ўключана сінхранізацыя${total ? ` · разам ${total}` : ""}.`,
  unreadable: "Сховішча не адкрылася — праграма не змагла прачытаць сваю папку.",
  erase: "Сцерці",
  eraseFailed: "Не атрымалася сцерці: папка праграмы не адкрылася",
  downloads: {
    name: "Спампаваныя трэкі",
    some: (count: number, size: string) => `${common.tracks(count)} · ${size}`,
    none: "Пакуль нічога не спампавана",
    deleteAll: "Выдаліць усе",
  },
  files: {
    name: "Мае файлы",
    some: (count: number, copies: number, size: string) =>
      copies > 0
        ? `${common.tracks(count)} · у ${countIn("be", copies)} ёсць копія ў Cloudify — ${size}`
        : `${common.tracks(count)} · самі файлы ляжаць там, дзе ляжалі`,
    none: "Сваіх файлаў пакуль няма",
  },
  mirror: {
    name: "Бібліятэка без сеткі",
    some: (size: string) => `Лайкі, плэйлісты і падпіскі — ${size}; з сеткай абнаўляюцца самі`,
    none: "Захаваецца, як толькі бібліятэка загрузіцца цалкам",
    erased: "Захаваная бібліятэка сцёртая — з сеткай яна загрузіцца зноў",
  },
  sounds: {
    name: "Як гучаць трэкі",
    some: (count: number) => `Вымерана ${common.tracks(count)}: гучнасць, тэмп, энергія`,
    none: "Пакуль нічога не вымерана",
    erased: "Вымярэнні сцёртыя — трэкі вымераюцца зноў, калі зайграюць",
  },
  lyrics: {
    name: "Тэксты песень",
    some: (found: number, asked: number) =>
      `Знайшлося ${countIn("be", found)} з ${countIn("be", asked)} запытаных`,
    none: "Пакуль ніводнага не запытана",
    erased: "Тэксты сцёртыя — знойдуцца зноў, калі адкрыеш іх",
  },
  diary: {
    name: "Дзённік",
    some: (plays: number) => `${common.plays(plays)} · колькі захоўваць і як сцерці — крыху ніжэй`,
    unreadable: "Дзённік не чытаецца",
  },
  folder: {
    name: "Папка праграмы",
    show: "Паказаць",
  },
};
