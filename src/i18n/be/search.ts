import type { Words } from "@/i18n";
import { common } from "@/i18n/be/common";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

const people = (n: number) =>
  `${countIn("be", n)} ${ruPlural(n, ["чалавек", "чалавекі", "чалавек"])}`;

const playlists = (n: number) =>
  `${countIn("be", n)} ${ruPlural(n, ["плэйліст", "плэйлісты", "плэйлістаў"])}`;

export const search: Words["search"] = {
  back: "Пошук",
  categories: {
    all: "Усё",
    tracks: "Трэкі",
    users: "Людзі",
    playlists: "Плэйлісты",
    albums: "Альбомы",
  },
  /** The top bar's field and the list under it. */
  field: {
    label: "Пошук",
    placeholder: "Трэк, артыст, плэйліст",
    clear: "Сцерці",
    recent: "Нядаўнія",
    forget: "Забыць",
    suggestions: "Падказкі",
    recentSearches: "Нядаўнія пошукі",
    go: (query: string) => `Шукаць «${query}»`,
    openLink: "Адкрыць спасылку",
  },
  show: "Што паказаць",
  searching: "Шукаю на SoundCloud…",
  found: (tracks: number | null, users: number | null, sets: number | null) => {
    const parts = [
      tracks ? common.tracks(tracks) : null,
      users ? people(users) : null,
      sets ? playlists(sets) : null,
    ].filter((part) => part !== null);
    const last = parts.pop();
    if (last === undefined) return "На SoundCloud нічога не знайшлося.";
    return `На SoundCloud ${parts.length ? `${parts.join(", ")} і ${last}` : last}.`;
  },
  playTracks: "Слухаць трэкі",
  artist: "Артыст",
  verified: "пацверджаны",
  open: (name: string) => `Адкрыць ${name}`,
  artistRadio: "Радыё артыста",
  playTop: "Слухаць папулярнае",
  topFailed: "Папулярнае не ўключылася",
  topFailedWhy: (name: string) => `Папулярнае ${name} не загрузілася.`,
  nothing: (query: string) =>
    `Па «${query}» на SoundCloud нічога няма. Правер, як напісана, або паспрабуй карацей.`,
  bestTracks: "Лепшыя трэкі",
  foundCount: (n: number) => `знайшлося ${countIn("be", n)}`,
  noneFiltered: "З такімі фільтрамі нічога няма. Прыбяры адзін з іх злева.",
  noneFilteredAbove: "З такімі фільтрамі нічога няма. Прыбяры адзін з іх вышэй.",
  noTracks: (query: string) => `Трэкаў па «${query}» няма.`,
  noPeople: "Людзей з такім імем няма.",
  noAlbums: "Альбомаў не знайшлося.",
  noPlaylists: "Плэйлістаў не знайшлося.",
  filters: {
    label: "Фільтры трэкаў",
    toggle: "Фільтры",
    genre: "Жанр",
    anyGenre: "Любы",
    genresFailed: "Жанры не загрузіліся.",
    length: "Даўжыня",
    anyLength: "Любая",
    lengths: { short: "да 2 хв", medium: "2–10 хв", long: "10–30 хв", epic: "30+ хв" },
    added: "Калі дададзены",
    anyTime: "Калі заўгодна",
    within: {
      "last-hour": "за гадзіну",
      "last-day": "за дзень",
      "last-week": "за тыдзень",
      "last-month": "за месяц",
      "last-year": "за год",
    },
    license: "Ліцэнзія",
    anyLicense: "Любая",
    licenses: {
      "to-share": "Можна дзяліцца",
      "to-use-commercially": "Можна ў платных праектах",
      "to-modify-commercially": "Можна перарабляць для платных",
    },
    goPlusOnly: "Толькі Go+",
    reset: "Скінуць фільтры",
  },
  rows: {
    play: (pause: boolean, title: string, badge: string | null) =>
      `${pause ? "Паўза" : "Слухаць"}: ${title}${badge ? `, ${badge}` : ""}`,
    uploadedAs: (title: string, uploaded: string) => `${title} · загружана як «${uploaded}»`,
    like: "У лайкі",
    unlike: "Прыбраць з лайкаў",
    likeOne: (title: string) => `У лайкі: ${title}`,
    unlikeOne: (title: string) => `Прыбраць з лайкаў: ${title}`,
    more: "Яшчэ",
    moreOf: (title: string) => `Яшчэ: ${title}`,
    head: {
      track: "Трэк",
      genre: "Жанр",
      plays: "Слухалі",
      added: "Дададзены",
      length: "Даўжыня",
    },
  },
};
