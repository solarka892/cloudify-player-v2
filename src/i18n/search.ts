import { area } from "@/i18n/area";
import { common } from "@/i18n/common";
import { countIn } from "@/i18n/numbers";
import { enPlural, ruPlural } from "@/i18n/plural";

// The words of src/features/search: the search page, its filters and its rows
// of tracks.

const people = {
  ru: (n: number) => `${countIn("ru", n)} ${ruPlural(n, ["человек", "человека", "человек"])}`,
  en: (n: number) => `${countIn("en", n)} ${enPlural(n, ["person", "people"])}`,
};
const playlists = {
  ru: (n: number) => `${countIn("ru", n)} ${ruPlural(n, ["плейлист", "плейлиста", "плейлистов"])}`,
  en: (n: number) => `${countIn("en", n)} ${enPlural(n, ["playlist", "playlists"])}`,
};

export const search = area({
  ru: {
    /** The way back to the results from something opened from them. */
    back: "Поиск",
    categories: {
      all: "Всё",
      tracks: "Треки",
      users: "Люди",
      playlists: "Плейлисты",
      albums: "Альбомы",
    },
    /** The top bar's field and the list under it. */
    field: {
      label: "Поиск",
      placeholder: "Трек, артист, плейлист",
      clear: "Стереть",
      recent: "Недавние",
      forget: "Забыть",
      suggestions: "Подсказки",
      recentSearches: "Недавние поиски",
      go: (query: string) => `Искать «${query}»`,
      openLink: "Открыть ссылку",
    },
    show: "Что показать",
    searching: "Ищу на SoundCloud…",
    /** SoundCloud's own estimates: «На SoundCloud 2 265 треков, 44 человека и 1 206 плейлистов.» */
    found: (tracks: number | null, users: number | null, sets: number | null) => {
      const parts = [
        tracks ? common.ru.tracks(tracks) : null,
        users ? people.ru(users) : null,
        sets ? playlists.ru(sets) : null,
      ].filter((part) => part !== null);
      const last = parts.pop();
      if (last === undefined) return "На SoundCloud ничего не нашлось.";
      return `На SoundCloud ${parts.length ? `${parts.join(", ")} и ${last}` : last}.`;
    },
    playTracks: "Слушать треки",
    artist: "Артист",
    verified: "подтверждённый",
    open: (name: string) => `Открыть ${name}`,
    artistRadio: "Радио артиста",
    playTop: "Слушать популярное",
    topFailed: "Популярное не включилось",
    topFailedWhy: (name: string) => `Популярное ${name} не загрузилось.`,
    nothing: (query: string) =>
      `По «${query}» на SoundCloud ничего нет. Проверь, как написано, или попробуй короче.`,
    bestTracks: "Лучшие треки",
    /** How many tracks the filters left. */
    foundCount: (n: number) => `нашлось ${countIn("ru", n)}`,
    noneFiltered: "С такими фильтрами ничего нет. Убери один из них слева.",
    /** The same on a phone, where the filters fold above the list. */
    noneFilteredAbove: "С такими фильтрами ничего нет. Убери один из них выше.",
    noTracks: (query: string) => `Треков по «${query}» нет.`,
    noPeople: "Людей с таким именем нет.",
    noAlbums: "Альбомов не нашлось.",
    noPlaylists: "Плейлистов не нашлось.",
    filters: {
      label: "Фильтры треков",
      /** The button that unfolds them on a phone. */
      toggle: "Фильтры",
      genre: "Жанр",
      anyGenre: "Любой",
      genresFailed: "Жанры не загрузились.",
      length: "Длина",
      anyLength: "Любая",
      lengths: { short: "до 2 мин", medium: "2–10 мин", long: "10–30 мин", epic: "30+ мин" },
      added: "Когда добавлен",
      anyTime: "Когда угодно",
      within: {
        "last-hour": "за час",
        "last-day": "за день",
        "last-week": "за неделю",
        "last-month": "за месяц",
        "last-year": "за год",
      },
      license: "Лицензия",
      anyLicense: "Любая",
      licenses: {
        "to-share": "Можно делиться",
        "to-use-commercially": "Можно в платных проектах",
        "to-modify-commercially": "Можно переделывать для платных",
      },
      goPlusOnly: "Только Go+",
      reset: "Сбросить фильтры",
    },
    rows: {
      /** A row's own button: what pressing it does, the track, and why it won't play in full. */
      play: (pause: boolean, title: string, badge: string | null) =>
        `${pause ? "Пауза" : "Слушать"}: ${title}${badge ? `, ${badge}` : ""}`,
      uploadedAs: (title: string, uploaded: string) => `${title} · загружено как «${uploaded}»`,
      like: "В лайки",
      unlike: "Убрать из лайков",
      likeOne: (title: string) => `В лайки: ${title}`,
      unlikeOne: (title: string) => `Убрать из лайков: ${title}`,
      more: "Ещё",
      moreOf: (title: string) => `Ещё: ${title}`,
      head: {
        track: "Трек",
        genre: "Жанр",
        plays: "Слушали",
        added: "Добавлен",
        length: "Длина",
      },
    },
  },
  en: {
    back: "Search",
    categories: {
      all: "All",
      tracks: "Tracks",
      users: "People",
      playlists: "Playlists",
      albums: "Albums",
    },
    /** The top bar's field and the list under it. */
    field: {
      label: "Search",
      placeholder: "Track, artist, playlist",
      clear: "Clear",
      recent: "Recent",
      forget: "Forget",
      suggestions: "Suggestions",
      recentSearches: "Recent searches",
      go: (query: string) => `Search for “${query}”`,
      openLink: "Open the link",
    },
    show: "What to show",
    searching: "Searching SoundCloud…",
    found: (tracks: number | null, users: number | null, sets: number | null) => {
      const parts = [
        tracks ? common.en.tracks(tracks) : null,
        users ? people.en(users) : null,
        sets ? playlists.en(sets) : null,
      ].filter((part) => part !== null);
      const last = parts.pop();
      if (last === undefined) return "Nothing found on SoundCloud.";
      // Two are joined by “and”; three get the serial comma too.
      const list =
        parts.length < 2 ? [...parts, last].join(" and ") : `${parts.join(", ")}, and ${last}`;
      return `Found on SoundCloud: ${list}.`;
    },
    playTracks: "Play tracks",
    artist: "Artist",
    verified: "verified",
    open: (name: string) => `Open ${name}`,
    artistRadio: "Artist radio",
    playTop: "Play popular tracks",
    topFailed: "Popular tracks didn't start",
    topFailedWhy: (name: string) => `Popular tracks by ${name} didn't load.`,
    nothing: (query: string) =>
      `Nothing on SoundCloud for “${query}”. Check the spelling or try something shorter.`,
    bestTracks: "Top tracks",
    foundCount: (n: number) => `${countIn("en", n)} found`,
    noneFiltered: "Nothing matches these filters. Remove one of them on the left.",
    noneFilteredAbove: "Nothing matches these filters. Remove one of them above.",
    noTracks: (query: string) => `No tracks for “${query}”.`,
    noPeople: "No people with that name.",
    noAlbums: "No albums found.",
    noPlaylists: "No playlists found.",
    filters: {
      label: "Track filters",
      toggle: "Filters",
      genre: "Genre",
      anyGenre: "Any",
      genresFailed: "Genres didn't load.",
      length: "Length",
      anyLength: "Any",
      lengths: { short: "under 2 min", medium: "2–10 min", long: "10–30 min", epic: "30+ min" },
      added: "When added",
      anyTime: "Any time",
      within: {
        "last-hour": "past hour",
        "last-day": "past day",
        "last-week": "past week",
        "last-month": "past month",
        "last-year": "past year",
      },
      license: "License",
      anyLicense: "Any",
      licenses: {
        "to-share": "OK to share",
        "to-use-commercially": "OK for paid projects",
        "to-modify-commercially": "OK to remix for paid projects",
      },
      goPlusOnly: "Go+ only",
      reset: "Clear filters",
    },
    rows: {
      play: (pause: boolean, title: string, badge: string | null) =>
        `${pause ? "Pause" : "Play"}: ${title}${badge ? `, ${badge}` : ""}`,
      uploadedAs: (title: string, uploaded: string) => `${title} · uploaded as “${uploaded}”`,
      like: "Like",
      unlike: "Unlike",
      likeOne: (title: string) => `Like: ${title}`,
      unlikeOne: (title: string) => `Unlike: ${title}`,
      more: "More",
      moreOf: (title: string) => `More: ${title}`,
      head: {
        track: "Track",
        genre: "Genre",
        plays: "Plays",
        added: "Added",
        length: "Length",
      },
    },
  },
});
