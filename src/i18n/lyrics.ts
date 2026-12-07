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
    /** After the song's name, when the timed lines were stretched to this upload; `ratio` is «1,25». */
    stretched: (ratio: string) => `подогнано под эту версию (×${ratio})`,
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
    /** The nudge under the heading: lines come too late or too early. */
    offBeat: "Не в такт?",
    earlier: "Раньше",
    earlierHint: "Строки раньше на полсекунды",
    later: "Позже",
    laterHint: "Строки позже на полсекунды",
    /** `seconds` is signed, «+1,5». */
    shifted: (seconds: string) => `${seconds} с`,
    unshift: "Как было",
    unshiftHint: "Вернуть строки на место",
  },
  en: {
    name: "Lyrics",
    title: "Lyrics",
    closeHint: "Close (L)",
    nothingHint: "Play a song, and its lyrics will show up here.",
    synced: "in time with the song",
    stretched: (ratio: string) => `fitted to this version (×${ratio})`,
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
    offBeat: "Out of time?",
    earlier: "Earlier",
    earlierHint: "Lines half a second earlier",
    later: "Later",
    laterHint: "Lines half a second later",
    shifted: (seconds: string) => `${seconds} s`,
    unshift: "As it was",
    unshiftHint: "Put the lines back",
  },
});
