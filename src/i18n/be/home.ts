import type { Words } from "@/i18n";
import { common } from "@/i18n/be/common";

export const home: Words["home"] = {
  parts: {
    mix: "Падборка",
    resume: "«Працягнуць»",
    likes: "Лайкі",
    playlists: "Плэйлісты",
    shelves: "Падборкі SoundCloud",
    feed: "Стужка",
  },
  hero: {
    title: "Падборка",
    offline: "Падборка збярэцца, як толькі з'явіцца сетка.",
    signedOut: "Падборка збярэцца, калі ты зноў увойдзеш.",
    failed: "Падборка не сабралася: лайкі не загрузіліся.",
    rules:
      "Пакуль па правілах: два лайкі, потым трэк са станцыі. Цябе яшчэ не вывучыў — вучуся з кожным трэкам, які даслухаеш або прапусціш.",
    learning: (plays: number, of: number) =>
      `Вучуся на тваім дзённіку: ${plays} з ${of} праслухоўванняў. Пакуль правілы важнейшыя за тое, што я вывучыў.`,
    learned: (plays: number) =>
      `Падбіраю па тваім дзённіку — ${common.plays(plays)}. Прапушчанае сюды не вернецца.`,
    unreadable: "Дзённік зараз не чытаецца, таму па правілах: два лайкі, потым трэк са станцыі.",
    noLikes: "Пакуль няма з чаго сабраць: пастаў пару лайкаў на SoundCloud — і падборка з'явіцца.",
    needsMeasured: (activity: string) =>
      `Для «${activity}» патрэбныя трэкі з вымераным тэмпам і гучнасцю — пакуль такіх мала. Праграма мерае кожны трэк, які грае.`,
    noneWhilePlaying:
      "Такога не знайшлося сярод тваіх лайкаў і падобных трэкаў — падборка грае як раней.",
    none: "Не знайшлося такога сярод тваіх лайкаў і падобных трэкаў. Паспрабуй іншы настрой.",
    gathering: "Збіраю з тваіх лайкаў і гісторыі…",
    pause: "Паўза",
    play: "Слухаць падборку",
    next: "Далей",
    notThis: "Не тое — больш не прапаноўваць",
    notThisHint: "Не тое — больш не прапаноўваць, і падобнага менш",
    tune: "Наладзіць падборку",
    moods: "Настрой падборкі",
    mood: "Настрой…",
    moodHint: "Настрой і чым заняты — у «Наладзіць падборку»",
  },
  resume: {
    title: "Працягнуць",
    nowPlaying: (at: string) => `Зараз грае · ${at}`,
    stopped: (day: string, at: string) => `Спыніўся ${day} на ${at}`,
    played: (day: string) => `Слухаў ${day}`,
    pause: (title: string) => `Паўза: ${title}`,
    resume: (title: string) => `Працягнуць: ${title}`,
    empty: "Тут будзе трэк, на якім ты спыніўся.",
  },
  likes: {
    title: "Лайкі",
    empty: "Пакуль няма лайкаў. Пастаў сардэчка трэку на SoundCloud — ён з'явіцца тут.",
    play: (title: string, note: string | null) => `Слухаць: ${title}${note ? `, ${note}` : ""}`,
  },
  playlists: {
    title: "Плэйлісты",
    empty: "Сваіх плэйлістаў пакуль няма. Збяры першы на SoundCloud — ён з'явіцца тут.",
    nothingPlays: (title: string) => `У «${title}» няма трэкаў, якія тут граюць`,
    didNotStart: "Плэйліст не ўключыўся",
    didNotLoad: (title: string) => `«${title}» не загрузіўся.`,
  },
  feed: {
    title: "Стужка",
    empty:
      "Стужка пакуль пустая. Падпішыся на каго-небудзь на SoundCloud — і тут з'явяцца іх новыя трэкі і рэпосты.",
    repostedBy: "рэпост ад",
    and: "і",
    andMore: (n: number) => `і яшчэ ${n}`,
    playlist: "Плэйліст",
    album: "Альбом",
    openPlaylist: (title: string) => `Адкрыць плэйліст «${title}»`,
    openAlbum: (title: string) => `Адкрыць альбом «${title}»`,
  },
  rows: {
    buzzing: "Артысты, за якімі варта сачыць",
    curated: "Кураторскія падборкі",
    trending: "Трэнды па жанрах",
    more: "Яшчэ таго, што табе падабаецца",
    madeFor: "Сабрана для цябе",
    mixedFor: "Міксы для цябе",
    stations: "Станцыі SoundCloud",
  },
  fromSoundCloud: "Ад SoundCloud",
};
