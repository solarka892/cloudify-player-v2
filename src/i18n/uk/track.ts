import type { Words } from "@/i18n";
import { ruPlural } from "@/i18n/plural";

/**
 * A count already said short («1,2 млн», «34»), with its word. After «тис.»
 * and «млн» the word is always in its «many» form: «1,1 тис. репостів».
 */
const ukCounted =
  (forms: readonly [string, string, string]) =>
  (n: number, shown: string): string =>
    `${shown} ${n >= 1000 ? forms[2] : ruPlural(n, forms)}`;

export const track: Words["track"] = {
  stats: {
    plays: ukCounted(["прослуховування", "прослуховування", "прослуховувань"]),
    likes: ukCounted(["лайк", "лайки", "лайків"]),
    reposts: ukCounted(["репост", "репости", "репостів"]),
    comments: ukCounted(["коментар", "коментарі", "коментарів"]),
  },
  onSoundCloud: "Трек на SoundCloud",
  uploadedAs: (title: string) => `Завантажено як «${title}»`,
  shownAsUploaded: "Показано як завантажено",
  foundOriginal: (artist: string, title: string, album: string | null) =>
    `Оригінал: ${artist} — ${title}${album ? ` · ${album}` : ""}`,
  originalFrom: (source: string) => `за даними ${source}`,
  originalCover: "Обкладинка оригіналу",
  ownCover: "Власна обкладинка",
  showUploaded: "показати як завантажено",
  showReal: "показати справжнє ім'я",
  play: "Слухати",
  pause: "Пауза",
  like: "У лайки",
  unlike: "Прибрати з лайків",
  repost: "Зробити репост",
  unrepost: "Прибрати репост",
  radio: "Радіо за треком",
  copyLink: "Скопіювати посилання",
  original: {
    button: "Завантажити оригінал",
    hint: "Власний файл артиста, як він є — у твою папку «Завантаження»",
    saving: (title: string) => `Завантажую оригінал «${title}»…`,
    saved: (name: string) => `Оригінал у «Завантаженнях»: ${name}`,
    show: "Показати",
    failed: (title: string, why: string) => `Оригінал «${title}» не завантажився: ${why}`,
  },
  linkCopied: "Посилання на трек скопійовано",
  linkFailed: "Не вдалося скопіювати посилання",
  station: (title: string) => `«${title}» і схожі`,
  cantPlay: (title: string, why: string | null) => `«${title}» тут не грає${why ? `: ${why}` : ""}`,
  wave: "Хвиля",
  about: "Про трек",
  showAll: "Показати все",
  showLess: "Згорнути",
  tags: "Теги",
  related: "Схожі треки",
  relatedName: "Схожі треки",
  noRelated: "SoundCloud не знайшов схожого.",
  relatedTo: (title: string) => `Схожі на «${title}»`,
  inPlaylists: "У плейлистах",
  playlistsName: "Плейлисти",
  playlistsWith: (title: string) => `Плейлисти з «${title}»`,
  likedBy: "Вподобали",
  likersName: "Ті, хто вподобав",
  whoLiked: (title: string) => `Хто вподобав «${title}»`,
  repostedBy: "Репостнули",
  repostersName: "Ті, хто зробив репост",
  whoReposted: (title: string) => `Хто зробив репост «${title}»`,

  comments: "Коментарі",
  noComments: "Коментарів поки немає.",
  someone: "Хтось",
  openPerson: (name: string) => `Відкрити ${name}`,
  playFrom: (at: string) => `Слухати з ${at}`,
  at: (at: string) => `на ${at}`,
  waveComments: "Коментарі на хвилі",
  waveComment: (name: string, at: string, text: string) => `${name} на ${at}: ${text}`,
  playFromWave: "Слухати з точки на хвилі",

  write: {
    label: "Твій коментар",
    placeholder: "Написати коментар…",
    send: "Надіслати",
    hint: "Enter — надіслати, Shift + Enter — новий рядок",
    timedOn: (at: string) =>
      `Коментар стане на ${at} на хвилі. Натисни, щоб залишити його без часу`,
    timedOff: (at: string) => `Поставити коментар на ${at} на хвилі`,
    left: (n: number) => `Залишилося ${n} ${ruPlural(n, ["знак", "знаки", "знаків"])}`,
    over: (n: number) =>
      `Довше на ${n} ${ruPlural(n, ["знак", "знаки", "знаків"])} — так SoundCloud не прийме`,
    sending: "Надсилаю…",
  },
  remove: "Видалити",
  removeOne: "Видалити коментар",
  removed: "Коментар видалено",
  undo: "Повернути",
  failed: {
    post: {
      title: "Коментар не надіслався",
      what: (title: string) => `Твій коментар до «${title}» не з'явився; текст повернувся в поле.`,
    },
    remove: {
      title: "Коментар не видалився",
      what: (title: string) => `Твій коментар до «${title}» залишився на місці.`,
    },
  },
};
