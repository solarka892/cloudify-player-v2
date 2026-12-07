import type { Words } from "@/i18n";

export const lyrics: Words["lyrics"] = {
  name: "Текст пісні",
  title: "Текст",
  closeHint: "Закрити (L)",
  nothingHint: "Увімкни пісню — її текст з'явиться тут.",
  synced: "в такт пісні",
  stretched: (ratio: string) => `підігнано під цю версію (×${ratio})`,
  plainOffTime: "без підсвічування: ця версія має іншу тривалість",
  plainOnly: "без підсвічування: LRCLIB знає лише слова",
  none: "Тексту немає",
  noneHint: (asked: string) =>
    `У LRCLIB немає слів цієї пісні. Шукав «${asked}» — за справжнім іменем, без «прем'єр» і «[HQ]».`,
  instrumental: "Це інструментал",
  instrumentalHint: "У цієї пісні немає слів — лише музика.",
  offline: "Немає мережі",
  noAnswer: "LRCLIB не відповів",
  retryLater: (why: string) =>
    `${why} Текст пошукається знову, коли відкриєш його наступного разу.`,
  source: "Текст — LRCLIB, відкрита база текстів",
  playFrom: "Слухати звідси",
  offBeat: "Не в такт?",
  earlier: "Раніше",
  earlierHint: "Рядки раніше на пів секунди",
  later: "Пізніше",
  laterHint: "Рядки пізніше на пів секунди",
  shifted: (seconds: string) => `${seconds} с`,
  unshift: "Як було",
  unshiftHint: "Повернути рядки на місце",
};
