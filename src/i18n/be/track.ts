import type { Words } from "@/i18n";
import { ruPlural } from "@/i18n/plural";

// A count already said short («1,2 млн», «34»), with its word. After «тыс.»
// and «млн» the word is always in its «many» form: «1,1 тыс. рэпостаў».
const beCounted =
  (forms: readonly [string, string, string]) =>
  (n: number, shown: string): string =>
    `${shown} ${n >= 1000 ? forms[2] : ruPlural(n, forms)}`;

export const track: Words["track"] = {
  stats: {
    plays: beCounted(["праслухоўванне", "праслухоўванні", "праслухоўванняў"]),
    likes: beCounted(["лайк", "лайкі", "лайкаў"]),
    reposts: beCounted(["рэпост", "рэпосты", "рэпостаў"]),
    comments: beCounted(["каментарый", "каментарыі", "каментарыяў"]),
  },
  onSoundCloud: "Трэк на SoundCloud",
  uploadedAs: (title: string) => `Загружана як «${title}»`,
  shownAsUploaded: "Паказана як загружана",
  foundOriginal: (artist: string, title: string, album: string | null) =>
    `Арыгінал: ${artist} — ${title}${album ? ` · ${album}` : ""}`,
  originalFrom: (source: string) => `паводле ${source}`,
  originalCover: "Вокладка арыгінала",
  ownCover: "Свая вокладка",
  showUploaded: "паказаць як загружана",
  showReal: "паказаць сапраўднае імя",
  play: "Слухаць",
  pause: "Паўза",
  like: "У лайкі",
  unlike: "Прыбраць з лайкаў",
  repost: "Рэпостнуць",
  unrepost: "Прыбраць рэпост",
  radio: "Радыё па трэку",
  copyLink: "Скапіяваць спасылку",
  original: {
    button: "Спампаваць арыгінал",
    hint: "Файл артыста як ёсць — у папку «Спампоўкі» на камп'ютары",
    saving: (title: string) => `Спампоўваю арыгінал «${title}»…`,
    saved: (name: string) => `Арыгінал у «Спампоўках»: ${name}`,
    show: "Паказаць",
    failed: (title: string, why: string) => `Арыгінал «${title}» не спампаваўся: ${why}`,
  },
  linkCopied: "Спасылка на трэк скапіявана",
  linkFailed: "Не атрымалася скапіяваць спасылку",
  station: (title: string) => `«${title}» і падобныя`,
  cantPlay: (title: string, why: string | null) => `«${title}» тут не грае${why ? `: ${why}` : ""}`,
  wave: "Хваля",
  about: "Пра трэк",
  showAll: "Паказаць усё",
  showLess: "Згарнуць",
  tags: "Тэгі",
  related: "Падобныя",
  relatedName: "Падобныя",
  noRelated: "SoundCloud не знайшоў падобных.",
  relatedTo: (title: string) => `Падобныя на «${title}»`,
  inPlaylists: "У плэйлістах",
  playlistsName: "Плэйлісты",
  playlistsWith: (title: string) => `Плэйлісты з «${title}»`,
  likedBy: "Лайкнулі",
  likersName: "Лайкі трэка",
  whoLiked: (title: string) => `Хто лайкнуў «${title}»`,
  repostedBy: "Рэпостнулі",
  repostersName: "Рэпосты трэка",
  whoReposted: (title: string) => `Хто рэпостнуў «${title}»`,

  comments: "Каментарыі",
  noComments: "Каментарыяў пакуль няма.",
  someone: "Нехта",
  openPerson: (name: string) => `Адкрыць ${name}`,
  playFrom: (at: string) => `Слухаць з ${at}`,
  at: (at: string) => `на ${at}`,
  waveComments: "Каментарыі на хвалі",
  waveComment: (name: string, at: string, text: string) => `${name} на ${at}: ${text}`,
  playFromWave: "Слухаць з месца на хвалі",

  write: {
    label: "Твой каментарый",
    placeholder: "Напісаць каментарый…",
    send: "Адправіць",
    hint: "Enter — адправіць, Shift + Enter — новы радок",
    timedOn: (at: string) =>
      `Каментарый стане на ${at} на хвалі. Націсні, каб пакінуць яго без часу`,
    timedOff: (at: string) => `Паставіць каментарый на ${at} на хвалі`,
    left: (n: number) => `Засталося ${n} ${ruPlural(n, ["знак", "знакі", "знакаў"])}`,
    over: (n: number) =>
      `Даўжэй на ${n} ${ruPlural(n, ["знак", "знакі", "знакаў"])} — так SoundCloud не прыме`,
    sending: "Адпраўляю…",
  },
  remove: "Выдаліць",
  removeOne: "Выдаліць каментарый",
  removed: "Каментарый выдалены",
  undo: "Вярнуць",
  failed: {
    post: {
      title: "Каментарый не адправіўся",
      what: (title: string) => `Каментарый да «${title}» не з'явіўся, тэкст вярнуўся ў поле.`,
    },
    remove: {
      title: "Каментарый не выдаліўся",
      what: (title: string) => `Твой каментарый да «${title}» застаўся на месцы.`,
    },
  },
};
