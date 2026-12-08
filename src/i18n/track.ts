import { area } from "@/i18n/area";
import { enPlural, ruPlural } from "@/i18n/plural";

// A track's own page: its buttons, what SoundCloud counted, the waveform with
// its comments, and the shelves of who it reached.

/**
 * A count already said short (`shown`: «1,2 млн», «34»), with its word. After
 * «тыс.» and «млн» the word is always in its «many» form: «1,1 тыс. репостов».
 */
const ruCounted =
  (forms: readonly [string, string, string]) =>
  (n: number, shown: string): string =>
    `${shown} ${n >= 1000 ? forms[2] : ruPlural(n, forms)}`;

/** "1.2M plays", "34K likes", "1 comment". */
const enCounted =
  (forms: readonly [string, string]) =>
  (n: number, shown: string): string =>
    `${shown} ${n >= 1000 ? forms[1] : enPlural(n, forms)}`;

export const track = area({
  ru: {
    stats: {
      plays: ruCounted(["прослушивание", "прослушивания", "прослушиваний"]),
      likes: ruCounted(["лайк", "лайка", "лайков"]),
      reposts: ruCounted(["репост", "репоста", "репостов"]),
      comments: ruCounted(["комментарий", "комментария", "комментариев"]),
    },
    onSoundCloud: "Трек на SoundCloud",
    uploadedAs: (title: string) => `Загружено как «${title}»`,
    shownAsUploaded: "Показано как загружено",
    /** The original the catalogs found, `album` may be empty; `source` is «iTunes» and so on. */
    foundOriginal: (artist: string, title: string, album: string | null) =>
      `Оригинал: ${artist} — ${title}${album ? ` · ${album}` : ""}`,
    originalFrom: (source: string) => `по данным ${source}`,
    originalCover: "Обложка оригинала",
    ownCover: "Своя обложка",
    showUploaded: "показать как загружено",
    showReal: "показать настоящее имя",
    play: "Слушать",
    pause: "Пауза",
    like: "В лайки",
    unlike: "Убрать из лайков",
    repost: "Репостнуть",
    unrepost: "Убрать репост",
    radio: "Радио по треку",
    copyLink: "Скопировать ссылку",
    original: {
      button: "Скачать оригинал",
      hint: "Файл артиста как есть — в папку «Загрузки» на компьютере",
      saving: (title: string) => `Скачиваю оригинал «${title}»…`,
      saved: (name: string) => `Оригинал в «Загрузках»: ${name}`,
      show: "Показать",
      failed: (title: string, why: string) => `Оригинал «${title}» не скачался: ${why}`,
    },
    linkCopied: "Ссылка на трек скопирована",
    linkFailed: "Не получилось скопировать ссылку",
    /** The queue the page plays: the track, then tracks like it. */
    station: (title: string) => `«${title}» и похожие`,
    cantPlay: (title: string, why: string | null) =>
      `«${title}» здесь не играет${why ? `: ${why}` : ""}`,
    wave: "Волна",
    about: "О треке",
    showAll: "Показать всё",
    showLess: "Свернуть",
    tags: "Теги",
    related: "Похожие",
    relatedName: "Похожие",
    noRelated: "SoundCloud не нашёл похожих.",
    relatedTo: (title: string) => `Похожие на «${title}»`,
    inPlaylists: "В плейлистах",
    playlistsName: "Плейлисты",
    playlistsWith: (title: string) => `Плейлисты с «${title}»`,
    likedBy: "Лайкнули",
    likersName: "Лайкнувшие",
    whoLiked: (title: string) => `Кто лайкнул «${title}»`,
    repostedBy: "Репостнули",
    repostersName: "Репостнувшие",
    whoReposted: (title: string) => `Кто репостнул «${title}»`,

    // Comments.
    comments: "Комментарии",
    noComments: "Комментариев пока нет.",
    someone: "Кто-то",
    openPerson: (name: string) => `Открыть ${name}`,
    playFrom: (at: string) => `Слушать с ${at}`,
    at: (at: string) => `на ${at}`,
    waveComments: "Комментарии на волне",
    waveComment: (name: string, at: string, text: string) => `${name} на ${at}: ${text}`,
    playFromWave: "Слушать с места на волне",

    // Writing a comment, and deleting your own.
    write: {
      label: "Твой комментарий",
      placeholder: "Написать комментарий…",
      send: "Отправить",
      hint: "Enter — отправить, Shift + Enter — новая строка",
      timedOn: (at: string) =>
        `Комментарий встанет на ${at} на волне. Нажми, чтобы оставить его без времени`,
      timedOff: (at: string) => `Поставить комментарий на ${at} на волне`,
      left: (n: number) => `Осталось ${n} ${ruPlural(n, ["знак", "знака", "знаков"])}`,
      over: (n: number) =>
        `Длиннее на ${n} ${ruPlural(n, ["знак", "знака", "знаков"])} — так SoundCloud не примет`,
      sending: "Отправляю…",
    },
    remove: "Удалить",
    removeOne: "Удалить комментарий",
    removed: "Комментарий удалён",
    undo: "Вернуть",
    failed: {
      post: {
        title: "Комментарий не отправился",
        what: (title: string) => `Комментарий к «${title}» не появился, текст вернулся в поле.`,
      },
      remove: {
        title: "Комментарий не удалился",
        what: (title: string) => `Твой комментарий к «${title}» остался на месте.`,
      },
    },
  },
  en: {
    stats: {
      plays: enCounted(["play", "plays"]),
      likes: enCounted(["like", "likes"]),
      reposts: enCounted(["repost", "reposts"]),
      comments: enCounted(["comment", "comments"]),
    },
    onSoundCloud: "A track on SoundCloud",
    uploadedAs: (title: string) => `Uploaded as “${title}”`,
    shownAsUploaded: "Shown as uploaded",
    foundOriginal: (artist: string, title: string, album: string | null) =>
      `Original: ${artist} — ${title}${album ? ` · ${album}` : ""}`,
    originalFrom: (source: string) => `from ${source}`,
    originalCover: "Original's cover",
    ownCover: "Upload's cover",
    showUploaded: "show as uploaded",
    showReal: "show the real name",
    play: "Play",
    pause: "Pause",
    like: "Like",
    unlike: "Unlike",
    repost: "Repost",
    unrepost: "Remove repost",
    radio: "Track radio",
    copyLink: "Copy link",
    original: {
      button: "Download the original",
      hint: "The artist's own file, as it is — into your Downloads folder",
      saving: (title: string) => `Downloading the original of “${title}”…`,
      saved: (name: string) => `The original is in Downloads: ${name}`,
      show: "Show",
      failed: (title: string, why: string) => `The original of “${title}” did not download: ${why}`,
    },
    linkCopied: "Track link copied",
    linkFailed: "Couldn't copy the link",
    station: (title: string) => `“${title}” and similar`,
    cantPlay: (title: string, why: string | null) =>
      `“${title}” doesn't play here${why ? `: ${why}` : ""}`,
    wave: "Waveform",
    about: "About the track",
    showAll: "Show all",
    showLess: "Show less",
    tags: "Tags",
    related: "Related tracks",
    relatedName: "Related tracks",
    noRelated: "SoundCloud found nothing similar.",
    relatedTo: (title: string) => `Similar to “${title}”`,
    inPlaylists: "In playlists",
    playlistsName: "Playlists",
    playlistsWith: (title: string) => `Playlists with “${title}”`,
    likedBy: "Liked by",
    likersName: "Likers",
    whoLiked: (title: string) => `Who liked “${title}”`,
    repostedBy: "Reposted by",
    repostersName: "Reposters",
    whoReposted: (title: string) => `Who reposted “${title}”`,

    comments: "Comments",
    noComments: "No comments yet.",
    someone: "Someone",
    openPerson: (name: string) => `Open ${name}`,
    playFrom: (at: string) => `Play from ${at}`,
    at: (at: string) => `at ${at}`,
    waveComments: "Comments on the waveform",
    waveComment: (name: string, at: string, text: string) => `${name} at ${at}: ${text}`,
    playFromWave: "Play from a point on the waveform",

    write: {
      label: "Your comment",
      placeholder: "Write a comment…",
      send: "Send",
      hint: "Enter to send, Shift + Enter for a new line",
      timedOn: (at: string) =>
        `The comment goes at ${at} on the waveform. Press to leave it untimed`,
      timedOff: (at: string) => `Put the comment at ${at} on the waveform`,
      left: (n: number) => `${n} ${enPlural(n, ["character", "characters"])} left`,
      over: (n: number) =>
        `${n} ${enPlural(n, ["character", "characters"])} too long for SoundCloud`,
      sending: "Sending…",
    },
    remove: "Delete",
    removeOne: "Delete the comment",
    removed: "Comment deleted",
    undo: "Undo",
    failed: {
      post: {
        title: "The comment wasn't sent",
        what: (title: string) =>
          `Your comment on “${title}” didn't appear; the text is back in the field.`,
      },
      remove: {
        title: "The comment wasn't deleted",
        what: (title: string) => `Your comment on “${title}” stayed where it was.`,
      },
    },
  },
});
