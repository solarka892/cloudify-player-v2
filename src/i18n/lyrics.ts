import { area } from "@/i18n/area";

// «Текст»: the playing song's words, from LRCLIB.

export const lyrics = area({
  ru: {
    /** The sheet's full name, for a screen reader and the menus. */
    name: "Текст песни",
    title: "Текст",
    closeHint: "Закрыть (L)",
    nothingHint: "Включи песню — её текст появится здесь.",
    /** How the words are shown, after the song's name. */
    synced: "в такт песне",
    plainOffTime: "без подсветки: эта версия другой длины",
    plainOnly: "без подсветки: LRCLIB знает только слова",
    none: "Текста нет",
    /** `asked` is «артист — название», as it was looked up. */
    noneHint: (asked: string) =>
      `В LRCLIB нет слов этой песни. Искал «${asked}» — по настоящему имени, без «премьер» и «[HQ]».`,
    instrumental: "Это инструментал",
    instrumentalHint: "У этой песни нет слов — только музыка.",
    offline: "Нет сети",
    noAnswer: "LRCLIB не ответил",
    /** `why` is the error said as a sentence. */
    retryLater: (why: string) => `${why} Текст поищется снова, когда откроешь его в следующий раз.`,
    source: "Текст — LRCLIB, открытая база текстов",
    playFrom: "Слушать отсюда",
  },
  en: {
    name: "Lyrics",
    title: "Lyrics",
    closeHint: "Close (L)",
    nothingHint: "Play a song, and its lyrics will show up here.",
    synced: "in time with the song",
    plainOffTime: "no highlighting: this version is a different length",
    plainOnly: "no highlighting: LRCLIB only has the words",
    none: "No lyrics",
    noneHint: (asked: string) =>
      `LRCLIB doesn't have this song's lyrics. Searched for “${asked}” by its real name, without “premiere” and “[HQ]”.`,
    instrumental: "It's an instrumental",
    instrumentalHint: "This song has no words, only music.",
    offline: "No connection",
    noAnswer: "LRCLIB didn't answer",
    retryLater: (why: string) =>
      `${why} The lyrics will be looked up again the next time you open them.`,
    source: "Lyrics from LRCLIB, an open lyrics database",
    playFrom: "Play from here",
  },
});
