import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";
import { common } from "@/i18n/uk/common";

const people = (n: number) => `${countIn("uk", n)} ${ruPlural(n, ["людина", "людини", "людей"])}`;

const playlists = (n: number) =>
  `${countIn("uk", n)} ${ruPlural(n, ["плейлист", "плейлисти", "плейлистів"])}`;

export const search: Words["search"] = {
  back: "Пошук",
  categories: {
    all: "Усе",
    tracks: "Треки",
    users: "Люди",
    playlists: "Плейлисти",
    albums: "Альбоми",
  },
  /** The top bar's field and the list under it. */
  field: {
    label: "Пошук",
    placeholder: "Трек, артист, плейлист",
    clear: "Стерти",
    recent: "Нещодавні",
    forget: "Забути",
    suggestions: "Підказки",
    recentSearches: "Нещодавні пошуки",
    go: (query: string) => `Шукати «${query}»`,
    openLink: "Відкрити посилання",
  },
  show: "Що показати",
  searching: "Шукаю на SoundCloud…",
  found: (tracks: number | null, users: number | null, sets: number | null) => {
    const parts = [
      tracks ? common.tracks(tracks) : null,
      users ? people(users) : null,
      sets ? playlists(sets) : null,
    ].filter((part) => part !== null);
    const last = parts.pop();
    if (last === undefined) return "На SoundCloud нічого не знайшлося.";
    return `На SoundCloud ${parts.length ? `${parts.join(", ")} і ${last}` : last}.`;
  },
  playTracks: "Слухати треки",
  artist: "Артист",
  verified: "підтверджений",
  open: (name: string) => `Відкрити ${name}`,
  artistRadio: "Радіо артиста",
  playTop: "Слухати популярне",
  topFailed: "Популярне не ввімкнулося",
  topFailedWhy: (name: string) => `Популярне ${name} не завантажилося.`,
  nothing: (query: string) =>
    `За «${query}» на SoundCloud нічого немає. Перевір, як написано, або спробуй коротше.`,
  bestTracks: "Найкращі треки",
  foundCount: (n: number) => `знайшлося ${countIn("uk", n)}`,
  noneFiltered: "З такими фільтрами нічого немає. Прибери один із них ліворуч.",
  noneFilteredAbove: "З такими фільтрами нічого немає. Прибери один із них вище.",
  noTracks: (query: string) => `Треків за «${query}» немає.`,
  noPeople: "Людей з таким іменем немає.",
  noAlbums: "Альбомів не знайшлося.",
  noPlaylists: "Плейлистів не знайшлося.",
  filters: {
    label: "Фільтри треків",
    toggle: "Фільтри",
    genre: "Жанр",
    anyGenre: "Будь-який",
    genresFailed: "Жанри не завантажилися.",
    length: "Тривалість",
    anyLength: "Будь-яка",
    lengths: { short: "до 2 хв", medium: "2–10 хв", long: "10–30 хв", epic: "30+ хв" },
    added: "Коли додано",
    anyTime: "Коли завгодно",
    within: {
      "last-hour": "за годину",
      "last-day": "за день",
      "last-week": "за тиждень",
      "last-month": "за місяць",
      "last-year": "за рік",
    },
    license: "Ліцензія",
    anyLicense: "Будь-яка",
    licenses: {
      "to-share": "Можна ділитися",
      "to-use-commercially": "Можна в платних проєктах",
      "to-modify-commercially": "Можна переробляти для платних",
    },
    goPlusOnly: "Лише Go+",
    reset: "Скинути фільтри",
  },
  rows: {
    play: (pause: boolean, title: string, badge: string | null) =>
      `${pause ? "Пауза" : "Слухати"}: ${title}${badge ? `, ${badge}` : ""}`,
    uploadedAs: (title: string, uploaded: string) => `${title} · завантажено як «${uploaded}»`,
    like: "У лайки",
    unlike: "Прибрати з лайків",
    likeOne: (title: string) => `У лайки: ${title}`,
    unlikeOne: (title: string) => `Прибрати з лайків: ${title}`,
    more: "Ще",
    moreOf: (title: string) => `Ще: ${title}`,
    head: {
      track: "Трек",
      genre: "Жанр",
      plays: "Слухали",
      added: "Додано",
      length: "Тривалість",
    },
  },
};
