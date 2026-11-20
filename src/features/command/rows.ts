import {
  Blend,
  BookOpen,
  CornerDownLeft,
  Disc3,
  FastForward,
  Gauge,
  Heart,
  HeartOff,
  History,
  House,
  Keyboard,
  LibraryBig,
  Link,
  ListMusic,
  ListX,
  Maximize2,
  MicVocal,
  Moon,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Repeat2,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  SlidersVertical,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  ThumbsDown,
  ThumbsUp,
  UserRound,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PartOfDay, Track, User } from "@/api/types";
import type { Tab } from "@/app/TopBar";
import type { Numbered, Row } from "@/features/command/find";
import { groupDays, partTitle, todayKey } from "@/features/diary/days";
import { useDiaryPlays } from "@/features/diary/queries";
import { playPart } from "@/features/diary/replay";
import { useLikedIds, useToggleLike } from "@/features/library/likes";
import { SECTION_NAMES, type SectionId, useLibraryNav, useOpener } from "@/features/library/nav";
import { playInOrder, playRadio, shuffleLikes } from "@/features/library/play";
import {
  useAllFollowings,
  useAllLikedPlaylists,
  useAllLikes,
  useAllPlaylists,
  useRecentPlays,
} from "@/features/library/queries";
import { onMac } from "@/features/player/hotkeys";
import { usePanels } from "@/features/player/panels";
import {
  currentTrack,
  type QueueSource,
  type Repeat as RepeatMode,
  usePlayer,
} from "@/features/player/store";
import { bestArtist } from "@/features/search/best";
import { useQuickHits, useSuggestions } from "@/features/search/queries";
import { useSearch } from "@/features/search/store";
import { canPlay } from "@/features/selection/engine";
import { MOODS } from "@/features/selection/moods";
import { build, chooseMood, moreLikeThis, notThis, start } from "@/features/selection/session";
import { useSelection } from "@/features/selection/useSelection";
import { PRESETS, useSound } from "@/features/sound/settings";
import { formatCount, formatSeconds, plural } from "@/ui/format";

// Every row the command line can offer, made from what the app holds: its own
// commands (named as the player and the screens name them, saying how things
// stand), its places, the person's tracks, and SoundCloud's answers.

/** Where the shell can go: a tab, or a section of the library. */
export interface Nav {
  tab: (tab: Tab) => void;
  section: (section: SectionId) => void;
}

const MOD = onMac ? "⌘" : "Ctrl";

/** Why a row needs the network, in words the foot shows when there is none. */
const NEEDS = {
  play: "Без сети не включится: треки играют с SoundCloud, а скачанных пока нет",
  like: "Без сети лайк не поставить: его ставит SoundCloud",
  radio: "Без сети радио не соберётся: его подбирает SoundCloud",
  search: "Поиск SoundCloud без сети не работает. Своё ищется и так",
} as const;

const REPEAT_STATE: Record<RepeatMode, string> = {
  off: "сейчас выключен",
  all: "сейчас вся очередь",
  one: "сейчас один трек",
};

const PART_ICON: Record<PartOfDay, typeof Moon> = {
  night: Moon,
  morning: Sunrise,
  day: Sun,
  evening: Sunset,
};

const SECTIONS: readonly { id: SectionId; icon: typeof Heart; aliases: readonly string[] }[] = [
  { id: "likes", icon: Heart, aliases: ["likes", "любимое"] },
  { id: "playlists", icon: ListMusic, aliases: ["playlists"] },
  { id: "albums", icon: Disc3, aliases: ["albums"] },
  { id: "reposts", icon: Repeat2, aliases: ["reposts"] },
  { id: "followings", icon: UserRound, aliases: ["followings", "артисты"] },
  { id: "stations", icon: Radio, aliases: ["stations", "радио"] },
  { id: "history", icon: History, aliases: ["history", "недавнее"] },
];

const tracksWord = (n: number) => `${formatCount(n)} ${plural(n, ["трек", "трека", "треков"])}`;
const followersWord = (n: number) =>
  `${formatCount(n)} ${plural(n, ["подписчик", "подписчика", "подписчиков"])}`;

/** The app's commands and places, rebuilt when what they would do changes. */
export function useCommandRows(nav: Nav, online: boolean): { all: Row[]; now: Row[] } {
  const playing = usePlayer((s) => s.playing);
  const track = usePlayer(currentTrack);
  const repeat = usePlayer((s) => s.repeat);
  const shuffled = usePlayer((s) => s.original !== null);
  const endless = usePlayer((s) => Boolean(s.options.refill));
  const muted = usePlayer((s) => s.muted);
  const volume = usePlayer((s) => s.volume);
  const ahead = usePlayer((s) => Math.max(0, s.queue.length - s.index - 1));
  const fromSelection = usePlayer((s) => s.source?.kind === "selection" && s.index >= 0);
  const soundSettings = useSound((s) => s.settings);
  const liked = useLikedIds();
  const opener = useOpener();
  const selection = useSelection();
  const toggleLike = useToggleLike();
  // Made afresh on every render; the rows read the latest through this.
  const latest = useRef({ toggleLike, startSelection: selection.start });
  latest.current = { toggleLike, startSelection: selection.start };
  const likes = useAllLikes();
  const diary = useDiaryPlays("");
  const playlists = useAllPlaylists(online);
  const likedPlaylists = useAllLikedPlaylists(online);
  const followings = useAllFollowings(online);

  const parts = useMemo(() => {
    const today = todayKey();
    return groupDays(diary.items)
      .flatMap((day) => day.parts)
      .slice(0, 6)
      .map((part) => ({ part, today, title: partTitle(part.part, part.day, today) }));
  }, [diary.items]);

  return useMemo(() => {
    const all: Row[] = [];
    const player = () => usePlayer.getState();
    const say = (text: string) => player().say(text);

    if (track) {
      const isLiked = liked.has(track.id);
      const name = `«${track.title}»`;
      all.push(
        {
          id: "toggle",
          kind: "command",
          title: playing ? "Пауза" : "Играть",
          aliases: ["пауза", "стоп", "играть", "продолжить", "play", "pause", "плей"],
          icon: playing ? Pause : Play,
          keys: ["Пробел"],
          run: () => player().toggle(),
        },
        {
          id: "next",
          kind: "command",
          title: "Следующий трек",
          aliases: ["дальше", "скип", "пропустить", "next", "skip"],
          icon: SkipForward,
          keys: ["Shift", "right"],
          net: NEEDS.play,
          run: () => player().next("skip"),
        },
        {
          id: "previous",
          kind: "command",
          title: "Предыдущий трек",
          aliases: ["назад", "прошлый", "previous", "back"],
          icon: SkipBack,
          keys: ["Shift", "left"],
          net: NEEDS.play,
          run: () => player().previous(),
        },
      );
      if (!endless) {
        all.push({
          id: "shuffle",
          kind: "command",
          title: shuffled ? "Вернуть порядок" : "Перемешать очередь",
          aliases: ["перемешать", "вперемешку", "шафл", "рандом", "shuffle", "порядок"],
          icon: Shuffle,
          keys: ["S"],
          state: shuffled ? "сейчас вперемешку" : "сейчас по порядку",
          run: () => player().toggleShuffle(),
        });
      }
      const modes: readonly [RepeatMode, string, readonly string[]][] = [
        [
          "one",
          "Повтор: один трек",
          ["повтор трека", "зациклить", "по кругу", "repeat one", "loop"],
        ],
        ["all", "Повтор: вся очередь", ["повтор очереди", "repeat all"]],
        ["off", "Повтор: выключить", ["без повтора", "repeat off"]],
      ];
      for (const [mode, title, aliases] of modes) {
        // An endless queue never ends, so it has nothing to start again.
        if (mode === repeat || (mode === "all" && endless)) continue;
        all.push({
          id: `repeat-${mode}`,
          kind: "command",
          title,
          aliases: ["повтор", "repeat", ...aliases],
          icon: mode === "one" ? Repeat1 : Repeat,
          keys: ["R"],
          state: REPEAT_STATE[repeat],
          run: () => player().setRepeat(mode),
        });
      }
      const percent = Math.round((muted ? 0 : volume) * 100);
      all.push(
        {
          id: "mute",
          kind: "command",
          title: muted ? "Вернуть звук" : "Без звука",
          aliases: ["тихо", "звук", "mute", "unmute"],
          icon: muted ? Volume2 : VolumeX,
          keys: ["M"],
          run: () => player().toggleMute(),
        },
        {
          id: "louder",
          kind: "command",
          title: "Громче",
          aliases: ["громкость", "louder", "volume up"],
          icon: Volume2,
          keys: ["up"],
          state: `${percent} %`,
          keepOpen: true,
          run: () => player().setVolume((muted ? 0 : volume) + 0.1),
        },
        {
          id: "quieter",
          kind: "command",
          title: "Тише",
          aliases: ["громкость", "quieter", "volume down"],
          icon: Volume1,
          keys: ["down"],
          state: `${percent} %`,
          keepOpen: true,
          run: () => player().setVolume((muted ? 0 : volume) - 0.1),
        },
        {
          id: "like",
          kind: "command",
          title: isLiked ? `Убрать из лайков ${name}` : `Лайкнуть ${name}`,
          aliases: ["лайк", "сердечко", "нравится", "like", isLiked ? "убрать" : "лайкнуть"],
          icon: Heart,
          net: NEEDS.like,
          weight: 0.85,
          run: () => latest.current.toggleLike(track, isLiked),
        },
        {
          id: "radio",
          kind: "command",
          title: `Радио по треку ${name}`,
          aliases: ["радио", "станция", "похожие", "radio"],
          icon: Radio,
          net: NEEDS.radio,
          weight: 0.85,
          run: () => void playRadio(track),
        },
      );
      if (fromSelection) {
        all.push(
          {
            id: "more",
            kind: "command",
            title: "Больше такого",
            aliases: ["нравится", "ещё такого", "похожее", "more like this"],
            icon: ThumbsUp,
            run: () => moreLikeThis(),
          },
          {
            id: "not-this",
            kind: "command",
            title: "Не то",
            aliases: ["не нравится", "не то", "dislike"],
            icon: ThumbsDown,
            net: NEEDS.play,
            run: () => notThis(),
          },
        );
      }
      all.push({
        id: "full",
        kind: "command",
        title: "Во весь экран",
        line: "Большая обложка, текст или визуализатор",
        aliases: ["во весь экран", "полный экран", "сейчас играет", "fullscreen", "визуализатор"],
        icon: Maximize2,
        keys: ["F"],
        run: () => usePanels.getState().showFull(true),
      });
      all.push({
        id: "lyrics",
        kind: "command",
        title: "Текст песни",
        aliases: ["текст", "слова", "lyrics", "караоке"],
        icon: MicVocal,
        keys: ["L"],
        run: () => usePanels.getState().showLyrics(true),
      });
      all.push({
        id: "queue",
        kind: "command",
        title: "Открыть очередь",
        aliases: ["очередь", "дальше что", "queue", "up next"],
        icon: ListMusic,
        keys: ["Q"],
        run: () => usePanels.getState().showQueue(true),
      });
      if (ahead > 0) {
        all.push({
          id: "clear-ahead",
          kind: "command",
          title: "Очистить очередь дальше",
          aliases: ["очистить", "clear queue"],
          icon: ListX,
          state: tracksWord(ahead),
          run: () => player().clearAhead(),
        });
      }
      const link = track.permalinkUrl;
      if (link) {
        all.push({
          id: "link",
          kind: "command",
          title: "Скопировать ссылку на трек",
          aliases: ["ссылка", "поделиться", "link", "share"],
          icon: Link,
          weight: 0.85,
          run: () =>
            void navigator.clipboard.writeText(link).then(
              () => say("Ссылка на трек скопирована"),
              () => say("Не получилось скопировать ссылку"),
            ),
        });
      }
      const artist = track.user;
      if (artist) {
        all.push({
          id: "artist-now",
          kind: "place",
          title: artist.username,
          line: "Артист того, что играет",
          aliases: ["артист", "исполнитель", "artist"],
          art: artist.avatarUrl,
          round: true,
          weight: 0.85,
          run: () => opener.artist(artist),
        });
      }
    }

    // «Звук»: the desk, and its switches by name, so the line can set them without opening it.
    const sound = useSound.getState();
    const { equaliser, night, level, crossfade } = soundSettings;
    all.push(
      {
        id: "sound",
        kind: "command",
        title: "Звук: эквалайзер и переходы",
        aliases: ["звук", "эквалайзер", "эквалайзер настроить", "equalizer", "eq", "sound"],
        icon: SlidersVertical,
        keys: ["E"],
        run: () => usePanels.getState().showSound(true),
      },
      {
        id: "equaliser",
        kind: "command",
        title: equaliser.on ? "Выключить эквалайзер" : "Включить эквалайзер",
        aliases: ["эквалайзер", "equalizer", "eq"],
        icon: SlidersVertical,
        state: equaliser.on ? "включён" : "выключен",
        run: () => {
          sound.setEqualiserOn(!equaliser.on);
          say(equaliser.on ? "Эквалайзер выключен" : "Эквалайзер включён");
        },
      },
      {
        id: "night",
        kind: "command",
        title: night ? "Выключить ночной режим" : "Ночной режим",
        line: "Тихое громче, громкое тише",
        aliases: ["ночной режим", "ночь", "компрессор", "night mode"],
        icon: Moon,
        ...(night ? { state: "включён" } : {}),
        run: () => {
          sound.setNight(!night);
          say(night ? "Ночной режим выключен" : "Ночной режим: тихое громче, громкое тише");
        },
      },
      {
        id: "level",
        kind: "command",
        title: level ? "Выключить одинаковую громкость" : "Одинаковая громкость",
        aliases: ["одинаковая громкость", "выравнивание", "нормализация", "normalize", "loudness"],
        icon: Gauge,
        ...(level ? { state: "включена" } : {}),
        run: () => {
          sound.setLevel(!level);
          say(level ? "Треки звучат как есть" : "Каждый трек — одинаково громко");
        },
      },
      {
        id: "crossfade",
        kind: "command",
        title: crossfade > 0 ? "Выключить плавный переход" : "Плавный переход",
        line: crossfade > 0 ? `Сейчас ${crossfade} с` : "Треки перетекают друг в друга",
        aliases: ["плавный переход", "кроссфейд", "crossfade", "переход"],
        icon: Blend,
        ...(crossfade > 0 ? { state: `${crossfade} с` } : {}),
        run: () => {
          sound.setCrossfade(crossfade > 0 ? 0 : 6);
          say(crossfade > 0 ? "Плавный переход выключен" : "Плавный переход: 6 секунд");
        },
      },
      ...PRESETS.filter((preset) => preset.id !== "flat").map(
        (preset): Row => ({
          id: `preset-${preset.id}`,
          kind: "command",
          title: `Эквалайзер: ${preset.name}`,
          aliases: [preset.name.toLowerCase(), "эквалайзер", "equalizer"],
          icon: SlidersVertical,
          weight: 0.7,
          ...(equaliser.on && equaliser.preset === preset.id ? { state: "сейчас" } : {}),
          run: () => {
            sound.pickPreset(preset.id);
            say(`Эквалайзер: ${preset.name}`);
          },
        }),
      ),
    );

    if (!fromSelection && selection.status === "ready") {
      all.push({
        id: "selection",
        kind: "command",
        title: "Слушать подборку",
        line: "Бесконечно, из лайков и того, что ты слушаешь",
        aliases: ["подборка", "поток", "волна", "selection"],
        icon: Sparkles,
        net: NEEDS.play,
        run: () => latest.current.startSelection(),
      });
    }
    for (const mood of MOODS) {
      all.push({
        id: `mood-${mood.id}`,
        kind: "command",
        title: `Подборка: ${mood.label}`,
        aliases: ["подборка", "настроение", "mood"],
        icon: Sparkles,
        net: NEEDS.play,
        ...(selection.mood === mood.id ? { state: "сейчас" } : {}),
        run: () => {
          chooseMood(mood.id);
          // Played straight away; a playing selection only changes what follows.
          if (usePlayer.getState().source?.kind !== "selection") {
            const fresh = build({});
            if (fresh) start(fresh);
          }
        },
      });
    }
    all.push({
      id: "desk",
      kind: "command",
      title: "Настроить подборку",
      aliases: ["знакомое", "новое", "баланс", "источники", "настройки подборки"],
      icon: SlidersHorizontal,
      run: () => usePanels.getState().showDesk(true),
    });
    const likeTracks = likes.items.map((like) => like.track);
    if (likeTracks.length > 0) {
      const count = likes.complete ? likeTracks.length : null;
      all.push(
        {
          id: "shuffle-likes",
          kind: "command",
          title: "Перемешать лайки",
          line: count
            ? `Все ${tracksWord(count)}, а не последние двадцать`
            : "Все, а не последние двадцать",
          aliases: [
            "перемешать лайки",
            "шафл лайков",
            "вперемешку",
            "рандом",
            "shuffle likes",
            "все лайки",
          ],
          icon: Shuffle,
          net: NEEDS.play,
          run: () => shuffleLikes(likeTracks, "", likes.complete),
        },
        {
          id: "likes-in-order",
          kind: "command",
          title: "Слушать лайки по порядку",
          line: "С последнего лайка",
          aliases: ["лайки", "по порядку", "likes"],
          icon: Heart,
          net: NEEDS.play,
          run: () => void playInOrder(likeTracks, { kind: "likes" }),
        },
        {
          id: "likes-cleanup",
          kind: "place",
          title: "Чистка лайков",
          line: "Лайки, которые ты почти всегда пропускаешь",
          aliases: ["чистка", "почистить лайки", "убрать лайки", "cleanup"],
          icon: HeartOff,
          run: () => {
            nav.section("likes");
            useLibraryNav.getState().open({ kind: "cleanup", from: "likes" });
          },
        },
      );
    }
    for (const { part, today, title } of parts) {
      all.push({
        id: `again:${part.key}`,
        kind: "command",
        title: `Включить снова: ${title}`,
        line: `Из дневника · ${tracksWord(part.plays.length)} · ${part.span}`,
        aliases: ["включить снова", "ещё раз", "дневник", "again"],
        icon: PART_ICON[part.part],
        net: NEEDS.play,
        run: () => playPart(part, today),
      });
    }

    // Places.
    const tabs: readonly [Tab, string, typeof House, readonly string[]][] = [
      ["home", "Главная", House, ["домой", "home", "подборка"]],
      ["library", "Библиотека", LibraryBig, ["library", "медиатека", "моё"]],
      ["diary", "Дневник", BookOpen, ["diary", "что играло", "история прослушиваний"]],
    ];
    for (const [tab, title, icon, aliases] of tabs) {
      all.push({
        id: `tab:${tab}`,
        kind: "place",
        title,
        line: "Раздел",
        aliases,
        icon,
        run: () => nav.tab(tab),
      });
    }
    for (const section of SECTIONS) {
      all.push({
        id: `section:${section.id}`,
        kind: "place",
        title: `Библиотека: ${SECTION_NAMES[section.id]}`,
        aliases: section.aliases,
        icon: section.icon,
        run: () => nav.section(section.id),
      });
    }
    const seen = new Set<number>();
    for (const playlist of [...playlists.items, ...likedPlaylists.items]) {
      if (seen.has(playlist.id)) continue;
      seen.add(playlist.id);
      all.push({
        id: `playlist:${playlist.id}`,
        kind: "place",
        title: playlist.title,
        line: `${playlist.isAlbum ? "Альбом" : "Плейлист"}${playlist.user ? ` · ${playlist.user.username}` : ""} · ${tracksWord(playlist.trackCount)}`,
        aliases: [playlist.isAlbum ? "альбом" : "плейлист", playlist.user?.username ?? ""],
        art: playlist.artworkUrl,
        run: () => opener.playlist(playlist),
      });
    }
    for (const user of followings.items) {
      all.push({
        id: `artist:${user.id}`,
        kind: "place",
        title: user.username,
        line:
          user.followersCount != null ? `Артист · ${followersWord(user.followersCount)}` : "Артист",
        aliases: ["артист", "подписка", user.fullName ?? ""],
        art: user.avatarUrl,
        round: true,
        run: () => opener.artist(user),
      });
    }
    all.push({
      id: "keys",
      kind: "place",
      title: "Горячие клавиши",
      line: "Что делает каждая клавиша",
      aliases: ["клавиши", "справка", "помощь", "hotkeys", "help", "keyboard"],
      icon: Keyboard,
      keys: ["?"],
      run: () => usePanels.getState().showKeys(true),
    });

    // What fits now, for the empty line.
    const byId = new Map(all.map((row) => [row.id, row]));
    const nowIds = track
      ? playing
        ? ["toggle", "next", "repeat-one", "shuffle", "like"]
        : ["toggle", "selection", "shuffle-likes"]
      : ["selection", "shuffle-likes", "tab:diary"];
    const now = nowIds.flatMap((id) => byId.get(id) ?? []);
    return { all, now };
  }, [
    track,
    playing,
    repeat,
    shuffled,
    endless,
    muted,
    volume,
    ahead,
    fromSelection,
    liked,
    opener,
    selection.status,
    selection.mood,
    likes.items,
    likes.complete,
    parts,
    playlists.items,
    likedPlaylists.items,
    followings.items,
    nav,
    soundSettings,
  ]);
}

/** How a track is the person's, in a few words: «дослушал 5 из 6 · из лайков». */
function whereOf(
  heard: { plays: number; finished: number } | undefined,
  liked: boolean,
  played: boolean,
) {
  const parts: string[] = [];
  if (heard && heard.finished >= 2) parts.push(`дослушал ${heard.finished} из ${heard.plays}`);
  else if (heard) parts.push(heard.finished ? "в дневнике · дослушал" : "в дневнике");
  if (liked) parts.push("из лайков");
  else if (played) parts.push("из истории");
  return parts.join(" · ");
}

export interface TrackRows {
  rows: Row[];
  /** Plays per track in the diary's latest page: the line ranks what you finish higher. */
  heard: ReadonlyMap<number, { plays: number; finished: number }>;
  /** A like's place, newest first. */
  likedAt: ReadonlyMap<number, number>;
}

/**
 * The person's tracks the line can find without asking anyone: every like, the
 * play history and the diary, each track once, played from the list it is in.
 */
export function useTrackRows(online: boolean): TrackRows {
  const likes = useAllLikes();
  const history = useRecentPlays(online);
  const diary = useDiaryPlays("");
  return useMemo(() => {
    const heard = new Map<number, { plays: number; finished: number }>();
    for (const play of diary.items) {
      const count = heard.get(play.track.id) ?? { plays: 0, finished: 0 };
      count.plays += 1;
      if (play.outcome === "finished" || play.outcome === "again") count.finished += 1;
      heard.set(play.track.id, count);
    }
    const likeTracks = likes.items.map((like) => like.track);
    const historyTracks = history.items.map((play) => play.track);
    const likedAt = new Map(likeTracks.map((track, i) => [track.id, i]));
    const played = new Set(historyTracks.map((track) => track.id));
    const rows: Row[] = [];
    const seen = new Set<number>();
    const add = (track: Track, list: readonly Track[], source: QueueSource) => {
      if (seen.has(track.id)) return;
      seen.add(track.id);
      rows.push({
        id: `track:${track.id}`,
        kind: "track",
        title: track.title,
        artist: track.user?.username ?? "",
        line: whereOf(heard.get(track.id), likedAt.has(track.id), played.has(track.id)),
        track,
        art: track.artworkUrl,
        net: NEEDS.play,
        ...(canPlay(track) ? {} : { blocked: "Этот трек не играет в этом приложении" }),
        run: (next) => {
          if (next) usePlayer.getState().playNext(track, source);
          else playInOrder(list, source, track);
        },
      });
    };
    for (const track of likeTracks) add(track, likeTracks, { kind: "likes" });
    for (const track of historyTracks) add(track, historyTracks, { kind: "history" });
    for (const play of diary.items)
      add(play.track, [play.track], { kind: "diary", title: "дневник" });
    return { rows, heard, likedAt };
  }, [likes.items, history.items, diary.items]);
}

/** `value`, once it has stopped changing for `ms`. */
function useSettled(value: string, ms: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const wait = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(wait);
  }, [value, ms]);
  return value ? settled : "";
}

/**
 * SoundCloud's answers for what was meant: its completions, the artist it
 * names and a couple of tracks while there is a network, and always the way
 * into the search itself, last.
 */
export function useOnlineRows(meant: string, online: boolean): Row[] {
  const settled = useSettled(meant, 150);
  const asked = online ? settled : "";
  const suggestions = useSuggestions(asked);
  const hits = useQuickHits(asked);
  return useMemo(() => {
    if (!meant) return [];
    const search = useSearch.getState();
    const rows: Row[] = [];
    // Only answers to what is typed now: an older answer kept while the next is asked would
    // name things the line no longer means.
    const fresh = online && settled === meant;
    const lines = fresh && !suggestions.isPlaceholderData ? (suggestions.data ?? []) : [];
    const found = fresh && !hits.isPlaceholderData ? (hits.data?.items ?? []) : [];
    if (fresh) {
      for (const s of lines.slice(0, 3)) {
        rows.push({
          id: `suggest:${s.query}`,
          kind: "online",
          title: s.output,
          typed: settled,
          icon: Search,
          net: NEEDS.search,
          run: () => search.run(s.query),
        });
      }
      const people = found.flatMap((r) => (r.kind === "user" ? [r as User] : []));
      const artist = bestArtist(people, settled, { prefix: true });
      if (artist) {
        rows.push({
          id: `found-artist:${artist.id}`,
          kind: "online",
          title: artist.username,
          line:
            artist.followersCount != null
              ? `Артист · ${followersWord(artist.followersCount)}`
              : "Артист",
          art: artist.avatarUrl,
          round: true,
          net: NEEDS.search,
          run: () => search.run(artist.username, { kind: "artist", user: artist }),
        });
      }
      const tracks = found
        .flatMap((r) => (r.kind === "track" ? [r as Track] : []))
        .filter(canPlay)
        .slice(0, artist ? 2 : 3);
      for (const track of tracks) {
        rows.push({
          id: `found-track:${track.id}`,
          kind: "online",
          title: track.title,
          artist: track.user?.username ?? "",
          line: `Трек · ${track.user?.username ?? ""}`,
          track,
          art: track.artworkUrl,
          net: NEEDS.play,
          run: (next) => {
            const source: QueueSource = { kind: "search", title: settled };
            if (next) usePlayer.getState().playNext(track, source);
            else playInOrder(tracks, source, track);
          },
        });
      }
    }
    rows.push({
      id: "search",
      kind: "online",
      title: `Искать «${meant}» на SoundCloud`,
      icon: CornerDownLeft,
      net: NEEDS.search,
      run: () => search.run(meant),
    });
    return rows;
  }, [
    meant,
    online,
    settled,
    suggestions.data,
    suggestions.isPlaceholderData,
    hits.data,
    hits.isPlaceholderData,
  ]);
}

/** The recent searches as rows of the empty line. */
/**
 * The recent searches as rows of the empty line, and a row that forgets them:
 * a row, not a button in the group's name, so the keyboard reaches it too.
 */
export function searchRows(recent: readonly string[]): Row[] {
  if (recent.length === 0) return [];
  const rows: Row[] = recent.slice(0, 3).map((query) => ({
    id: `recent-search:${query}`,
    kind: "online",
    title: query,
    icon: History,
    net: NEEDS.search,
    run: () => useSearch.getState().run(query),
  }));
  rows.push({
    id: "forget-searches",
    kind: "command",
    title: "Забыть недавние поиски",
    line: "Они хранятся только на этом компьютере",
    icon: X,
    keepOpen: true,
    run: () => useSearch.getState().forget(),
  });
  return rows;
}

/** A number's own command: the volume set, or a place in the playing track. */
export function numberRow(number: Numbered | null, duration: number, volume: number): Row[] {
  if (!number) return [];
  if (number.kind === "volume") {
    return [
      {
        id: "number:volume",
        kind: "command",
        title: `Громкость ${number.percent} %`,
        icon: Volume2,
        state: `сейчас ${Math.round(volume * 100)} %`,
        run: () => {
          usePlayer.getState().setVolume(number.percent / 100);
          usePlayer.getState().say(`Громкость ${number.percent} %`);
        },
      },
    ];
  }
  if (duration <= 0) return [];
  const fits = number.seconds < duration;
  return [
    {
      id: "number:seek",
      kind: "command",
      title: `Перемотать на ${number.clock}`,
      icon: FastForward,
      state: `трек идёт ${formatSeconds(duration)}`,
      ...(fits ? {} : { blocked: `Трек короче: он идёт ${formatSeconds(duration)}` }),
      run: () => usePlayer.getState().seek(number.seconds),
    },
  ];
}

export { MOD };
