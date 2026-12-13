import { area } from "@/i18n/area";
import { common } from "@/i18n/common";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

// The library: its sections and their chips, the stage every section shares
// (the stuck actions, the filter, the round to the far end), the walls and
// tiles, a track's «…» menu, an opened playlist, and «Чистка лайков».

const ru = (n: number) => countIn("ru", n);
const en = (n: number) => countIn("en", n);
const ruTracks = common.ru.tracks;
const enTracks = common.en.tracks;
/** «4 раза»: the number and its word never part at a line's end. */
const ruTimes = (n: number) => `${n}\u00a0${ruPlural(n, ["раз", "раза", "раз"])}`;

const RU_MONTHS = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];
const EN_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const library = area({
  ru: {
    /** Each section by its id; `all` is also the page's own big name. */
    sections: {
      all: "Библиотека",
      likes: "Лайки",
      playlists: "Плейлисты",
      albums: "Альбомы",
      reposts: "Репосты",
      followings: "Подписки",
      stations: "Станции",
      history: "История",
      downloads: "Загрузки",
      files: "Мои файлы",
      later: "Позже",
    },
    chips: { label: "Разделы библиотеки", all: "Всё" },
    /** What an opened page is called when it breaks: «Страница артиста сломалась». */
    parts: { artist: "Страница артиста", track: "Страница трека" },
    stage: {
      toStart: "В начало списка",
      toEnd: "В конец списка",
      /** The round's hint while the list still arrives. */
      toEndLoading: (done: number, total: number) =>
        `В конец списка — загружено ${ru(done)} из ${ru(total)}`,
      /** How much matched, inside the filter field: «120 из 1 312». */
      found: (shown: number, total: number) => `${ru(shown)} из ${ru(total)}`,
      clear: "Очистить",
      noMatch: (query: string) => `Ничего не нашлось по «${query}». Попробуй часть слова.`,
    },
    sort: {
      label: "Порядок",
      options: {
        added: "Как добавлено",
        oldest: "Сначала старые",
        title: "По названию",
        artist: "По артисту",
        duration: "По длине",
        size: "По числу треков",
        name: "По имени",
      },
    },
    shuffle: {
      all: (count: number | null) => (count ? `Перемешать все ${ru(count)}` : "Перемешать все"),
      found: "Перемешать найденное",
    },
    /** A wall's count beside its title. */
    wall: {
      found: (n: number) => `нашлось ${ru(n)}`,
      loaded: (done: number, total: number) => `загружено ${ru(done)} из ${ru(total)}`,
    },
    tiles: {
      open: (title: string) => `Открыть «${title}»`,
      play: (title: string) => `Слушать «${title}»`,
      radio: (name: string) => `Включить радио ${name}`,
    },
    /** A track's tile on a wall or a row. */
    tile: {
      play: (title: string, playing: boolean, badge: string | null) =>
        `${playing ? "Пауза" : "Слушать"}: ${title}${badge ? `, ${badge}` : ""}`,
      preview: "Go+ · 30 с",
      like: "В лайки",
      unlike: "Убрать из лайков",
      likeTrack: (title: string) => `В лайки: ${title}`,
      unlikeTrack: (title: string) => `Убрать из лайков: ${title}`,
      more: "Ещё",
      moreFor: (title: string) => `Ещё: ${title}`,
      uploadedAs: (shown: string, uploaded: string) => `${shown} · загружено как «${uploaded}»`,
    },
    /** The month handle at a long wall's edge. */
    handle: {
      label: (list: string) => `${list} по времени`,
      month: (month: number, year: number) => `${RU_MONTHS[month]} ${year}`,
    },
    /** A track's «…» menu. */
    menu: {
      label: (title: string) => `Действия с треком ${title}`,
      playNext: "Играть следующим",
      removeOwn: "Убрать из «Моих файлов»",
      removedOwn: (title: string) =>
        `Убрал «${title}» из моих файлов — твой файл на компьютере не тронут`,
      openTrack: "Открыть трек",
      addToPlaylist: "Добавить в плейлист…",
      deleteDownload: "Удалить скачанное",
      pauseRunning: (percent: number) => `Пауза · скачано ${percent} %`,
      pauseQueued: "Пауза · ждёт очереди",
      resume: "Продолжить загрузку",
      again: "Скачать снова",
      download: "Скачать",
      cancel: "Отменить загрузку",
      asUploaded: "Как загружено",
      realName: "Настоящее имя",
      radio: "Радио по треку",
      fromTrack: "Подборка по треку",
      fromTrackWait: "Подборка ещё собирается — попробуй через пару секунд",
      toArtist: "Перейти к артисту",
      copied: "Ссылка на трек скопирована",
    },
    copyLink: "Скопировать ссылку",
    copyFailed: "Не получилось скопировать ссылку",
    nothingToPlay: "Здесь нечего включить: ни один трек не играет в этом приложении",
    /** What did not start, and what did not load (the reason is added after it). */
    failed: {
      trackRadio: {
        title: "Радио по треку не включилось",
        what: (title: string) => `Радио по «${title}» не загрузилось.`,
      },
      artistRadio: {
        title: "Радио артиста не включилось",
        what: (name: string) => `Радио ${name} не загрузилось.`,
      },
      playlist: {
        title: "Плейлист не включился",
        what: (title: string) => `«${title}» не загрузился.`,
      },
    },
    playlistsAndAlbums: "Плейлисты и альбомы",
    overview: {
      find: "Найти у себя",
      foundPlaylists: "Найденные плейлисты",
      foundPeople: "Найденные подписки",
      foundLikes: "Найденные лайки",
      latestLikes: "Последние лайки",
      latestReposts: "Последние репосты",
      saved: "Скачанные треки",
    },
    likes: {
      find: "Найти в лайках",
      empty: "Пока нет лайков. Поставь сердечко треку на SoundCloud — он появится здесь.",
      /** The way into «Чистка лайков» above the wall. */
      cleanup: (n: number) => `Чистка лайков: ${ruTracks(n)} ты почти всегда пропускаешь`,
      removed: (title: string) => `Убрал из лайков: ${title}`,
      removedMany: (n: number) => `Убрал из лайков ${ruTracks(n)}`,
      undo: "Вернуть",
      added: (title: string) => `В лайках: ${title}`,
    },
    playlists: {
      find: "Найти плейлист",
      empty: "Плейлистов пока нет: ни своих, ни лайкнутых. Создай первый — кнопка выше.",
    },
    albums: {
      find: "Найти альбом",
      empty: "Альбомов пока нет. Лайкни альбом на SoundCloud — он появится здесь.",
    },
    reposts: {
      shuffle: "Перемешать репосты",
      find: "Найти в репостах",
      empty: "Репостов пока нет. Сделай репост трека на SoundCloud — он появится здесь.",
      tracks: "Треки",
      tracksLabel: "Репосты: треки",
      playlistsLabel: "Репосты: плейлисты",
    },
    followings: {
      find: "Найти в подписках",
      empty: "Ты пока ни на кого не подписан.",
    },
    stations: {
      find: "Найти станцию",
      title: "Радио твоих артистов",
      gathering: "Собираю станции из лайков…",
      empty: "Станции появятся, когда в лайках будет хотя бы два трека одного артиста.",
      line: (n: number) => `${ruTracks(n)} в лайках`,
    },
    history: {
      shuffle: "Перемешать историю",
      find: "Найти в истории",
      title: "Недавно играло",
      empty: "История пуста: SoundCloud пока не помнит, что ты слушал.",
    },
    /** One playlist or album, opened. */
    playlist: {
      album: "Альбом",
      playlist: "Плейлист",
      play: "Слушать",
      shuffle: "Перемешать",
      /** Where a download comes from, for the player's notice: «Скачиваю 12 треков из «…»». */
      from: (title: string) => `из «${title}»`,
      like: "В библиотеку",
      unlike: "Убрать из библиотеки",
      repost: "Репостнуть",
      unrepost: "Убрать репост",
      albumLinkCopied: "Ссылка на альбом скопирована",
      playlistLinkCopied: "Ссылка на плейлист скопирована",
      findInAlbum: "Найти в альбоме",
      findInPlaylist: "Найти в плейлисте",
      empty: (title: string) => `В «${title}» пока нет треков, которые SoundCloud отдаёт.`,
    },
    cleanup: {
      title: "Чистка лайков",
      lead: "Что ты лайкнул, но почти всегда пропускаешь — по твоему дневнику. По одному: слушай кусочек и решай. Стрелки ← → или смахни карточку.",
      nothing:
        "Чистить нечего: лайки, которые ты слушал, ты дослушиваешь. Как только какой-то начнёшь бросать в первые секунды, он появится здесь.",
      /** «3 из 12» over the card. */
      place: (at: number, of: number) => `${ru(at)} из ${ru(of)}`,
      remove: "Убрать",
      keep: "Оставить",
      skip: "Решу потом",
      removeTitle: "Убрать из лайков (←)",
      keepTitle: "Оставить в лайках (→)",
      skipTitle: "Не решать сейчас (↓)",
      /** «Вернуть» for the last card decided. */
      undo: "Вернуть",
      undoTitle: "Вернуть прошлую карточку (⌘Z)",
      undoTitleOther: "Вернуть прошлую карточку (Ctrl+Z)",
      /** The last card's like is already off on SoundCloud: «Вернуть» likes it anew. */
      undoRelike: "Лайк уже снят на SoundCloud: «Вернуть» поставит его заново, и он встанет первым",
      /** The round on the cover. */
      piece: {
        play: "Слушать кусочек (пробел)",
        pause: "Пауза (пробел)",
        again: "Ещё раз (пробел)",
        loading: "Загружаю кусочек",
        failed: "Кусочек не играет",
      },
      /** Under the cover, what one decision does, honestly. */
      honest: "«Убрать» снимает лайк на SoundCloud через 7 секунд — до этого его можно вернуть.",
      done: {
        title: "Готово",
        line: (removed: number, kept: number, skipped: number) =>
          [
            removed > 0 || kept === 0 ? `убрал ${ru(removed)}` : null,
            kept > 0 ? `оставил ${ru(kept)}` : null,
            skipped > 0 ? `отложил ${ru(skipped)}` : null,
          ]
            .filter(Boolean)
            .join(", "),
        stayed: (n: number) =>
          `${ruTracks(n)} ${ruPlural(n, ["остался", "остались", "остались"])} в лайках: SoundCloud не дал убрать (смотри «Что не так») или ты нажал «Вернуть».`,
        rest: "Оставленные не предложу ещё три месяца.",
        back: "Вернуться в лайки",
      },
      /** Why a like is offered: «пропускал в первые секунды 4 раза из 5, ни разу не дослушал». */
      why: (plays: number, early: number, rejected: number) =>
        [
          early > 0 ? `пропускал в первые секунды ${ruTimes(early)} из ${plays}` : null,
          rejected === 1 ? "нажимал «не то»" : null,
          rejected > 1 ? `«не то» ${ruTimes(rejected)}` : null,
          "ни разу не дослушал",
        ]
          .filter(Boolean)
          .join(", "),
    },
  },
  en: {
    sections: {
      all: "Library",
      likes: "Likes",
      playlists: "Playlists",
      albums: "Albums",
      reposts: "Reposts",
      followings: "Following",
      stations: "Stations",
      history: "History",
      downloads: "Downloads",
      files: "My files",
      later: "Later",
    },
    chips: { label: "Library sections", all: "All" },
    parts: { artist: "Artist page", track: "Track page" },
    stage: {
      toStart: "To the start of the list",
      toEnd: "To the end of the list",
      toEndLoading: (done: number, total: number) =>
        `To the end of the list — ${en(done)} of ${en(total)} loaded`,
      found: (shown: number, total: number) => `${en(shown)} of ${en(total)}`,
      clear: "Clear",
      noMatch: (query: string) => `Nothing found for “${query}”. Try part of a word.`,
    },
    sort: {
      label: "Order",
      options: {
        added: "As added",
        oldest: "Oldest first",
        title: "By title",
        artist: "By artist",
        duration: "By length",
        size: "By number of tracks",
        name: "By name",
      },
    },
    shuffle: {
      all: (count: number | null) => (count ? `Shuffle all ${en(count)}` : "Shuffle all"),
      found: "Shuffle results",
    },
    wall: {
      found: (n: number) => `${en(n)} found`,
      loaded: (done: number, total: number) => `${en(done)} of ${en(total)} loaded`,
    },
    tiles: {
      open: (title: string) => `Open “${title}”`,
      play: (title: string) => `Play “${title}”`,
      radio: (name: string) => `Start ${name} radio`,
    },
    tile: {
      play: (title: string, playing: boolean, badge: string | null) =>
        `${playing ? "Pause" : "Play"}: ${title}${badge ? `, ${badge}` : ""}`,
      preview: "Go+ · 30 s",
      like: "Like",
      unlike: "Unlike",
      likeTrack: (title: string) => `Like: ${title}`,
      unlikeTrack: (title: string) => `Unlike: ${title}`,
      more: "More",
      moreFor: (title: string) => `More: ${title}`,
      uploadedAs: (shown: string, uploaded: string) => `${shown} · uploaded as “${uploaded}”`,
    },
    handle: {
      label: (list: string) => `${list} by date`,
      month: (month: number, year: number) => `${EN_MONTHS[month]} ${year}`,
    },
    menu: {
      label: (title: string) => `Actions for ${title}`,
      playNext: "Play next",
      removeOwn: "Remove from My files",
      removedOwn: (title: string) =>
        `Removed “${title}” from My files — your own file is untouched`,
      openTrack: "Open track",
      addToPlaylist: "Add to playlist…",
      deleteDownload: "Delete download",
      pauseRunning: (percent: number) => `Pause · ${percent}% downloaded`,
      pauseQueued: "Pause · queued",
      resume: "Resume download",
      again: "Download again",
      download: "Download",
      cancel: "Cancel download",
      asUploaded: "As uploaded",
      realName: "Real name",
      radio: "Track radio",
      fromTrack: "Mix from this track",
      fromTrackWait: "The mix is still gathering — try again in a moment",
      toArtist: "Go to artist",
      copied: "Track link copied",
    },
    copyLink: "Copy link",
    copyFailed: "Couldn't copy the link",
    nothingToPlay: "Nothing to play here: none of these tracks play in this app",
    failed: {
      trackRadio: {
        title: "Track radio didn't start",
        what: (title: string) => `Radio for “${title}” didn't load.`,
      },
      artistRadio: {
        title: "Artist radio didn't start",
        what: (name: string) => `${name} radio didn't load.`,
      },
      playlist: {
        title: "Playlist didn't start",
        what: (title: string) => `“${title}” didn't load.`,
      },
    },
    playlistsAndAlbums: "Playlists and albums",
    overview: {
      find: "Find in your library",
      foundPlaylists: "Found playlists",
      foundPeople: "Found people you follow",
      foundLikes: "Found likes",
      latestLikes: "Latest likes",
      latestReposts: "Latest reposts",
      saved: "Downloaded tracks",
    },
    likes: {
      find: "Find in likes",
      empty: "No likes yet. Heart a track on SoundCloud and it will show up here.",
      cleanup: (n: number) => `Likes cleanup: ${enTracks(n)} you almost always skip`,
      removed: (title: string) => `Removed from likes: ${title}`,
      removedMany: (n: number) => `Removed ${enTracks(n)} from likes`,
      undo: "Undo",
      added: (title: string) => `Added to likes: ${title}`,
    },
    playlists: {
      find: "Find a playlist",
      empty:
        "No playlists yet, neither yours nor liked ones. Make your first one with the button above.",
    },
    albums: {
      find: "Find an album",
      empty: "No albums yet. Like an album on SoundCloud and it will show up here.",
    },
    reposts: {
      shuffle: "Shuffle reposts",
      find: "Find in reposts",
      empty: "No reposts yet. Repost a track on SoundCloud and it will show up here.",
      tracks: "Tracks",
      tracksLabel: "Reposts: tracks",
      playlistsLabel: "Reposts: playlists",
    },
    followings: {
      find: "Find someone you follow",
      empty: "You don't follow anyone yet.",
    },
    stations: {
      find: "Find a station",
      title: "Radio from your artists",
      gathering: "Gathering stations from your likes…",
      empty: "Stations show up once your likes have at least two tracks by the same artist.",
      line: (n: number) => `${enTracks(n)} in your likes`,
    },
    history: {
      shuffle: "Shuffle history",
      find: "Find in history",
      title: "Recently played",
      empty: "History is empty: SoundCloud doesn't remember what you've played yet.",
    },
    playlist: {
      album: "Album",
      playlist: "Playlist",
      play: "Play",
      shuffle: "Shuffle",
      from: (title: string) => `from “${title}”`,
      like: "Add to library",
      unlike: "Remove from library",
      repost: "Repost",
      unrepost: "Remove repost",
      albumLinkCopied: "Album link copied",
      playlistLinkCopied: "Playlist link copied",
      findInAlbum: "Find in album",
      findInPlaylist: "Find in playlist",
      empty: (title: string) => `“${title}” has no tracks that SoundCloud shares yet.`,
    },
    cleanup: {
      title: "Likes cleanup",
      lead: "What you liked but almost always skip, going by your diary. One at a time: hear a piece and decide. Arrows ← → or swipe the card.",
      nothing:
        "Nothing to clean up: the likes you play, you play to the end. Once you start dropping one in its first seconds, it will show up here.",
      place: (at: number, of: number) => `${en(at)} of ${en(of)}`,
      remove: "Remove",
      keep: "Keep",
      skip: "Decide later",
      removeTitle: "Remove from likes (←)",
      keepTitle: "Keep in likes (→)",
      skipTitle: "Don't decide now (↓)",
      undo: "Undo",
      undoTitle: "Bring back the last card (⌘Z)",
      undoTitleOther: "Bring back the last card (Ctrl+Z)",
      undoRelike:
        "The like is already off on SoundCloud: “Undo” likes it again, and it goes to the top",
      piece: {
        play: "Hear a piece (space)",
        pause: "Pause (space)",
        again: "Again (space)",
        loading: "Loading the piece",
        failed: "The piece won't play",
      },
      honest:
        "“Remove” takes the like off on SoundCloud after 7 seconds; until then you can undo it.",
      done: {
        title: "Done",
        line: (removed: number, kept: number, skipped: number) =>
          [
            removed > 0 || kept === 0 ? `removed ${en(removed)}` : null,
            kept > 0 ? `kept ${en(kept)}` : null,
            skipped > 0 ? `left ${en(skipped)} for later` : null,
          ]
            .filter(Boolean)
            .join(", "),
        stayed: (n: number) =>
          `${enTracks(n)} stayed in your likes: SoundCloud refused (see “What's wrong”) or you pressed “Undo”.`,
        rest: "I won't offer the ones you kept for another three months.",
        back: "Back to likes",
      },
      why: (plays: number, early: number, rejected: number) =>
        [
          early > 0 ? `skipped within seconds ${common.en.times(early)} out of ${plays}` : null,
          rejected === 1 ? "pressed “Not this”" : null,
          rejected > 1 ? `“Not this” ${common.en.times(rejected)}` : null,
          "never played to the end",
        ]
          .filter(Boolean)
          .join(", "),
    },
  },
});
