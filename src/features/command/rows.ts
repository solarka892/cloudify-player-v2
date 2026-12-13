import {
  Blend,
  BookOpen,
  Clock,
  CornerDownLeft,
  Disc3,
  FastForward,
  FileMusic,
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
  PictureInPicture2,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Repeat2,
  Search,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  SlidersVertical,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Tag,
  ThumbsDown,
  ThumbsUp,
  UserRound,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { isMobileApp } from "@/api/app";
import { hasMini } from "@/api/mini";
import type { PartOfDay, Track, User } from "@/api/types";
import type { Tab } from "@/app/TopBar";
import { type Numbered, names, type Row } from "@/features/command/find";
import { groupDays, partTitle, todayKey } from "@/features/diary/days";
import { useDiaryPlays } from "@/features/diary/queries";
import { playPart } from "@/features/diary/replay";
import { GENRES, genreAliases } from "@/features/genres/catalog";
import { useLikedIds, useToggleLike } from "@/features/library/likes";
import { type SectionId, useLibraryNav, useOpener } from "@/features/library/nav";
import { playInOrder, playRadio, shuffleLikes } from "@/features/library/play";
import {
  useAllFollowings,
  useAllLikedPlaylists,
  useAllLikes,
  useAllPlaylists,
  useRecentPlays,
} from "@/features/library/queries";
import { toggleMini, useMini } from "@/features/mini/link";
import { uploaderName } from "@/features/names/store";
import { MINI_KEYS, onMac, SETTINGS_KEYS } from "@/features/player/hotkeys";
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
import { useSettingsNav } from "@/features/settings/nav";
import { useSettingsSections } from "@/features/settings/sections";
import { PRESETS, useSound } from "@/features/sound/settings";
import { useT, type Words } from "@/i18n";
import { formatSeconds } from "@/ui/format";
import { isPhone } from "@/ui/phone";

// Every row the command line can offer, made from what the app holds: its own
// commands (named as the player and the screens name them, saying how things
// stand), its places, the person's tracks, and SoundCloud's answers.

/** Where the shell can go: a tab, or a section of the library. */
export interface Nav {
  tab: (tab: Tab) => void;
  section: (section: SectionId) => void;
}

const MOD = onMac ? "⌘" : "Ctrl";

/** The crossfade the line's switch turns on, in seconds. */
const CROSSFADE = 6;

const PART_ICON: Record<PartOfDay, typeof Moon> = {
  night: Moon,
  morning: Sunrise,
  day: Sun,
  evening: Sunset,
};

/** The library's sections the line goes to, and the other words each answers to. */
const SECTIONS: readonly { id: SectionId; icon: typeof Heart; aliases: readonly string[] }[] = [
  { id: "likes", icon: Heart, aliases: ["likes", "любимое", "favorites"] },
  { id: "playlists", icon: ListMusic, aliases: ["playlists"] },
  { id: "albums", icon: Disc3, aliases: ["albums"] },
  { id: "reposts", icon: Repeat2, aliases: ["reposts"] },
  { id: "followings", icon: UserRound, aliases: ["followings", "артисты", "artists"] },
  { id: "stations", icon: Radio, aliases: ["stations", "радио", "radio"] },
  { id: "history", icon: History, aliases: ["history", "недавнее", "recent"] },
  { id: "later", icon: Clock, aliases: ["later", "watch later", "слушать позже", "отложенное"] },
];

/** A preset's name in these words; the sound settings know a preset by its id. */
function presetName(words: Words, id: string): string {
  const known: Partial<Record<string, string>> = words.sound.presets;
  return known[id] ?? id;
}

/** The app's commands and places, rebuilt when what they would do changes. */
export function useCommandRows(nav: Nav, online: boolean): { all: Row[]; now: Row[] } {
  const t = useT();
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
  const miniOpen = useMini((s) => s.open);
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
  const settingsSections = useSettingsSections();

  const parts = useMemo(() => {
    const today = todayKey();
    return groupDays(diary.items)
      .flatMap((day) => day.parts)
      .slice(0, 6)
      .map((part) => ({ part, today }));
  }, [diary.items]);

  return useMemo(() => {
    const words = t.command;
    const all: Row[] = [];
    const player = () => usePlayer.getState();
    const say = (text: string) => player().say(text);

    if (track) {
      const isLiked = liked.has(track.id);
      const name = track.title;
      all.push(
        {
          id: "toggle",
          kind: "command",
          title: playing ? words.player.pause : words.player.play,
          aliases: [
            ...names((w) => w.command.player.pause),
            ...names((w) => w.command.player.play),
            "пауза",
            "стоп",
            "играть",
            "продолжить",
            "play",
            "pause",
            "плей",
            "stop",
            "resume",
          ],
          icon: playing ? Pause : Play,
          // The key help draws the space bar by its name in the chosen language.
          keys: ["space"],
          run: () => player().toggle(),
        },
        {
          id: "next",
          kind: "command",
          title: words.player.next,
          aliases: [
            ...names((w) => w.command.player.next),
            "дальше",
            "скип",
            "пропустить",
            "next",
            "skip",
          ],
          icon: SkipForward,
          keys: ["Shift", "right"],
          net: words.offline.play,
          run: () => player().next("skip"),
        },
        {
          id: "previous",
          kind: "command",
          title: words.player.previous,
          aliases: [
            ...names((w) => w.command.player.previous),
            "назад",
            "прошлый",
            "previous",
            "back",
            "prev",
          ],
          icon: SkipBack,
          keys: ["Shift", "left"],
          net: words.offline.play,
          run: () => player().previous(),
        },
      );
      if (!endless) {
        all.push({
          id: "shuffle",
          kind: "command",
          title: shuffled ? words.player.unshuffle : words.player.shuffle,
          aliases: [
            ...names((w) => (shuffled ? w.command.player.unshuffle : w.command.player.shuffle)),
            "перемешать",
            "вперемешку",
            "шафл",
            "рандом",
            "shuffle",
            "порядок",
            "random",
            "order",
          ],
          icon: Shuffle,
          keys: ["S"],
          state: shuffled ? words.player.shuffledNow : words.player.inOrderNow,
          run: () => player().toggleShuffle(),
        });
      }
      const modes: readonly [RepeatMode, readonly string[]][] = [
        ["one", ["повтор трека", "зациклить", "по кругу", "repeat one", "loop", "repeat track"]],
        ["all", ["повтор очереди", "repeat all", "repeat queue"]],
        ["off", ["без повтора", "repeat off", "no repeat"]],
      ];
      for (const [mode, aliases] of modes) {
        // An endless queue never ends, so it has nothing to start again.
        if (mode === repeat || (mode === "all" && endless)) continue;
        all.push({
          id: `repeat-${mode}`,
          kind: "command",
          title: words.player.repeat[mode],
          aliases: [...names((w) => w.command.player.repeat[mode]), "повтор", "repeat", ...aliases],
          icon: mode === "one" ? Repeat1 : Repeat,
          keys: ["R"],
          state: words.player.repeatNow[repeat],
          run: () => player().setRepeat(mode),
        });
      }
      const percent = Math.round((muted ? 0 : volume) * 100);
      all.push(
        {
          id: "mute",
          kind: "command",
          title: muted ? words.player.unmute : words.player.mute,
          aliases: [
            ...names((w) => (muted ? w.command.player.unmute : w.command.player.mute)),
            "тихо",
            "звук",
            "mute",
            "unmute",
            "sound",
          ],
          icon: muted ? Volume2 : VolumeX,
          keys: ["M"],
          run: () => player().toggleMute(),
        },
        {
          id: "louder",
          kind: "command",
          title: words.player.louder,
          aliases: [
            ...names((w) => w.command.player.louder),
            "громкость",
            "louder",
            "volume up",
            "volume",
          ],
          icon: Volume2,
          keys: ["up"],
          state: words.percent(percent),
          keepOpen: true,
          run: () => player().setVolume((muted ? 0 : volume) + 0.1),
        },
        {
          id: "quieter",
          kind: "command",
          title: words.player.quieter,
          aliases: [
            ...names((w) => w.command.player.quieter),
            "громкость",
            "quieter",
            "volume down",
            "volume",
          ],
          icon: Volume1,
          keys: ["down"],
          state: words.percent(percent),
          keepOpen: true,
          run: () => player().setVolume((muted ? 0 : volume) - 0.1),
        },
        {
          id: "like",
          kind: "command",
          title: isLiked ? words.player.unlike(name) : words.player.like(name),
          aliases: [
            ...names((w) =>
              isLiked ? w.command.player.unlike(name) : w.command.player.like(name),
            ),
            "лайк",
            "сердечко",
            "нравится",
            "like",
            isLiked ? "убрать" : "лайкнуть",
            "heart",
          ],
          icon: Heart,
          net: words.offline.like,
          weight: 0.85,
          run: () => latest.current.toggleLike(track, isLiked),
        },
        {
          id: "radio",
          kind: "command",
          title: words.player.radio(name),
          aliases: [
            ...names((w) => w.command.player.radio(name)),
            "радио",
            "станция",
            "похожие",
            "radio",
            "station",
            "similar",
          ],
          icon: Radio,
          net: words.offline.radio,
          weight: 0.85,
          run: () => void playRadio(track),
        },
      );
      if (fromSelection) {
        all.push(
          {
            id: "more",
            kind: "command",
            title: words.player.more,
            aliases: [
              ...names((w) => w.command.player.more),
              "нравится",
              "ещё такого",
              "похожее",
              "more like this",
              "similar",
            ],
            icon: ThumbsUp,
            run: () => moreLikeThis(),
          },
          {
            id: "not-this",
            kind: "command",
            title: words.player.notThis,
            aliases: [
              ...names((w) => w.command.player.notThis),
              "не нравится",
              "не то",
              "dislike",
              "not for me",
            ],
            icon: ThumbsDown,
            net: words.offline.play,
            run: () => notThis(),
          },
        );
      }
      all.push({
        id: "full",
        kind: "command",
        title: words.player.full,
        line: words.player.fullLine,
        aliases: [
          ...names((w) => w.command.player.full),
          "во весь экран",
          "полный экран",
          "сейчас играет",
          "fullscreen",
          "визуализатор",
          "now playing",
          "visualizer",
        ],
        icon: Maximize2,
        keys: ["F"],
        run: () => usePanels.getState().showFull(true),
      });
      all.push({
        id: "lyrics",
        kind: "command",
        title: words.player.lyrics,
        aliases: [
          ...names((w) => w.command.player.lyrics),
          "текст",
          "слова",
          "lyrics",
          "караоке",
          "words",
          "karaoke",
        ],
        icon: MicVocal,
        keys: ["L"],
        run: () => usePanels.getState().showLyrics(true),
      });
      all.push({
        id: "queue",
        kind: "command",
        title: words.player.queue,
        aliases: [
          ...names((w) => w.command.player.queue),
          "очередь",
          "дальше что",
          "queue",
          "up next",
        ],
        icon: ListMusic,
        keys: ["Q"],
        run: () => usePanels.getState().showQueue(true),
      });
      if (ahead > 0) {
        all.push({
          id: "clear-ahead",
          kind: "command",
          title: words.player.clearAhead,
          aliases: [
            ...names((w) => w.command.player.clearAhead),
            "очистить",
            "clear queue",
            "clear",
          ],
          icon: ListX,
          state: t.common.tracks(ahead),
          run: () => player().clearAhead(),
        });
      }
      const link = track.permalinkUrl;
      if (link) {
        all.push({
          id: "link",
          kind: "command",
          title: words.player.copyLink,
          aliases: [
            ...names((w) => w.command.player.copyLink),
            "ссылка",
            "поделиться",
            "link",
            "share",
            "copy",
          ],
          icon: Link,
          weight: 0.85,
          run: () =>
            void navigator.clipboard.writeText(link).then(
              () => say(words.player.linkCopied),
              () => say(words.player.linkNotCopied),
            ),
        });
      }
      const artist = track.user;
      if (artist) {
        all.push({
          id: "artist-now",
          kind: "place",
          title: artist.username,
          line: words.player.artistNow,
          aliases: ["артист", "исполнитель", "artist", "performer"],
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
        title: words.sound.desk,
        aliases: [
          ...names((w) => w.command.sound.desk),
          "звук",
          "эквалайзер",
          "эквалайзер настроить",
          "equalizer",
          "eq",
          "sound",
        ],
        icon: SlidersVertical,
        keys: ["E"],
        run: () => usePanels.getState().showSound(true),
      },
      {
        id: "equaliser",
        kind: "command",
        title: equaliser.on ? words.sound.eqOff : words.sound.eqOn,
        aliases: [
          ...names((w) => (equaliser.on ? w.command.sound.eqOff : w.command.sound.eqOn)),
          "эквалайзер",
          "equalizer",
          "eq",
        ],
        icon: SlidersVertical,
        state: equaliser.on ? words.sound.on : words.sound.off,
        run: () => {
          sound.setEqualiserOn(!equaliser.on);
          say(equaliser.on ? words.sound.eqTurnedOff : words.sound.eqTurnedOn);
        },
      },
      {
        id: "night",
        kind: "command",
        title: night ? words.sound.nightOff : words.sound.night,
        line: words.sound.nightLine,
        aliases: [
          ...names((w) => (night ? w.command.sound.nightOff : w.command.sound.night)),
          "ночной режим",
          "ночь",
          "компрессор",
          "night mode",
          "compressor",
        ],
        icon: Moon,
        ...(night ? { state: words.sound.on } : {}),
        run: () => {
          sound.setNight(!night);
          say(night ? words.sound.nightTurnedOff : words.sound.nightTurnedOn);
        },
      },
      {
        id: "level",
        kind: "command",
        title: level ? words.sound.levelOff : words.sound.level,
        aliases: [
          ...names((w) => (level ? w.command.sound.levelOff : w.command.sound.level)),
          "одинаковая громкость",
          "выравнивание",
          "нормализация",
          "normalize",
          "loudness",
          "normalization",
        ],
        icon: Gauge,
        ...(level ? { state: words.sound.levelIsOn } : {}),
        run: () => {
          sound.setLevel(!level);
          say(level ? words.sound.levelTurnedOff : words.sound.levelTurnedOn);
        },
      },
      {
        id: "crossfade",
        kind: "command",
        title: crossfade > 0 ? words.sound.crossfadeOff : words.sound.crossfade,
        line: crossfade > 0 ? words.sound.crossfadeNow(crossfade) : words.sound.crossfadeLine,
        aliases: [
          ...names((w) =>
            crossfade > 0 ? w.command.sound.crossfadeOff : w.command.sound.crossfade,
          ),
          "плавный переход",
          "кроссфейд",
          "crossfade",
          "переход",
          "transition",
          "fade",
        ],
        icon: Blend,
        ...(crossfade > 0 ? { state: words.sound.seconds(crossfade) } : {}),
        run: () => {
          sound.setCrossfade(crossfade > 0 ? 0 : CROSSFADE);
          say(
            crossfade > 0
              ? words.sound.crossfadeTurnedOff
              : words.sound.crossfadeTurnedOn(CROSSFADE),
          );
        },
      },
      ...PRESETS.filter((preset) => preset.id !== "flat").map((preset): Row => {
        const title = words.sound.preset(presetName(t, preset.id));
        return {
          id: `preset-${preset.id}`,
          kind: "command",
          title,
          aliases: [
            ...names((w) => w.command.sound.preset(presetName(w, preset.id))),
            "эквалайзер",
            "equalizer",
          ],
          icon: SlidersVertical,
          weight: 0.7,
          ...(equaliser.on && equaliser.preset === preset.id ? { state: words.current } : {}),
          run: () => {
            sound.pickPreset(preset.id);
            say(title);
          },
        };
      }),
    );

    if (!fromSelection && selection.status === "ready") {
      all.push({
        id: "selection",
        kind: "command",
        title: words.mix.play,
        line: words.mix.playLine,
        aliases: [
          ...names((w) => w.command.mix.play),
          "подборка",
          "поток",
          "волна",
          "selection",
          "mix",
        ],
        icon: Sparkles,
        net: words.offline.play,
        run: () => latest.current.startSelection(),
      });
    }
    for (const mood of MOODS) {
      all.push({
        id: `mood-${mood.id}`,
        kind: "command",
        title: words.mix.mood(t.selection.moods[mood.id]),
        aliases: [
          ...names((w) => w.command.mix.mood(w.selection.moods[mood.id])),
          "подборка",
          "настроение",
          "mood",
          "mix",
        ],
        icon: Sparkles,
        net: words.offline.play,
        ...(selection.mood === mood.id ? { state: words.current } : {}),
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
      title: words.mix.tune,
      aliases: [
        ...names((w) => w.command.mix.tune),
        "знакомое",
        "новое",
        "баланс",
        "источники",
        "настройки подборки",
        "familiar",
        "new",
        "balance",
        "sources",
        "mix settings",
      ],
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
          title: words.likes.shuffle,
          line: words.likes.shuffleLine(count),
          aliases: [
            ...names((w) => w.command.likes.shuffle),
            "перемешать лайки",
            "шафл лайков",
            "вперемешку",
            "рандом",
            "shuffle likes",
            "все лайки",
            "random",
            "all likes",
          ],
          icon: Shuffle,
          net: words.offline.play,
          run: () => shuffleLikes(likeTracks, "", likes.complete),
        },
        {
          id: "likes-in-order",
          kind: "command",
          title: words.likes.inOrder,
          line: words.likes.inOrderLine,
          aliases: [
            ...names((w) => w.command.likes.inOrder),
            "лайки",
            "по порядку",
            "likes",
            "in order",
          ],
          icon: Heart,
          net: words.offline.play,
          run: () => void playInOrder(likeTracks, { kind: "likes" }),
        },
        {
          id: "likes-cleanup",
          kind: "place",
          title: words.likes.cleanup,
          line: words.likes.cleanupLine,
          aliases: [
            ...names((w) => w.command.likes.cleanup),
            "чистка",
            "почистить лайки",
            "убрать лайки",
            "cleanup",
            "clean up likes",
          ],
          icon: HeartOff,
          run: () => {
            nav.section("likes");
            useLibraryNav.getState().open({ kind: "cleanup", from: "likes" });
          },
        },
      );
    }
    for (const { part, today } of parts) {
      // The diary names the part in the chosen language: «вечер 3 ноября».
      const title = partTitle(part.part, part.day, today);
      all.push({
        id: `again:${part.key}`,
        kind: "command",
        title: words.again(title),
        line: words.againLine(part.plays.length, part.span),
        aliases: [
          ...names((w) => w.command.again(title)),
          "включить снова",
          "ещё раз",
          "дневник",
          "again",
          "diary",
        ],
        icon: PART_ICON[part.part],
        net: words.offline.play,
        run: () => playPart(part, today),
      });
    }

    // Places.
    const tabs: readonly [Tab, typeof House, readonly string[]][] = [
      ["home", House, ["домой", "home", "подборка", "mix"]],
      ["library", LibraryBig, ["library", "медиатека", "моё", "mine"]],
      [
        "files",
        FileMusic,
        ["files", "свои файлы", "mp3", "с компьютера", "own files", "local files", "my music"],
      ],
      [
        "diary",
        BookOpen,
        ["diary", "что играло", "история прослушиваний", "what played", "listening history"],
      ],
    ];
    for (const [tab, icon, aliases] of tabs) {
      all.push({
        id: `tab:${tab}`,
        kind: "place",
        title: t.shell.tabs[tab],
        line: words.places.section,
        aliases: [...names((w) => w.shell.tabs[tab]), ...aliases],
        icon,
        run: () => nav.tab(tab),
      });
    }
    // «Настройки», and each of its sections by name («эквалайзер» finds «Звук и воспроизведение»).
    all.push({
      id: "tab:settings",
      kind: "place",
      title: t.shell.tabs.settings,
      line: words.places.section,
      aliases: [
        ...names((w) => w.shell.tabs.settings),
        "settings",
        "preferences",
        "настройки",
        "параметры",
        "опции",
      ],
      icon: Settings,
      keys: SETTINGS_KEYS,
      run: () => nav.tab("settings"),
    });
    for (const section of settingsSections) {
      all.push({
        id: `settings:${section.id}`,
        kind: "place",
        title: t.settings.inSettings(section.title(t)),
        line: t.settings.placeLine,
        aliases: [...names((w) => section.title(w)), ...(section.aliases ?? [])],
        icon: section.icon,
        run: () => {
          useSettingsNav.getState().open(section.id);
          nav.tab("settings");
        },
      });
    }
    for (const section of SECTIONS) {
      all.push({
        id: `section:${section.id}`,
        kind: "place",
        title: words.places.library(t.library.sections[section.id]),
        aliases: [
          ...names((w) => w.command.places.library(w.library.sections[section.id])),
          ...section.aliases,
        ],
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
        line: words.places.playlist(
          playlist.isAlbum,
          playlist.user?.username ?? null,
          playlist.trackCount,
        ),
        aliases: [
          playlist.isAlbum ? "альбом" : "плейлист",
          playlist.isAlbum ? "album" : "playlist",
          playlist.user?.username ?? "",
        ],
        art: playlist.artworkUrl,
        run: () => opener.playlist(playlist),
      });
    }
    for (const user of followings.items) {
      all.push({
        id: `artist:${user.id}`,
        kind: "place",
        title: user.username,
        line: words.places.artist(user.followersCount ?? null),
        aliases: ["артист", "подписка", "artist", "following", user.fullName ?? ""],
        art: user.avatarUrl,
        round: true,
        run: () => opener.artist(user),
      });
    }
    for (const genre of GENRES) {
      const name = t.genres.names[genre.id];
      all.push({
        id: `genre:${genre.id}`,
        kind: "place",
        title: name,
        line: t.genres.place,
        aliases: [...genreAliases(genre), ...names((w) => w.genres.place)],
        icon: Tag,
        run: () => opener.genre({ tag: genre.tag }),
      });
    }
    // A phone has no keyboard to learn.
    if (!isPhone() && !isMobileApp()) {
      all.push({
        id: "keys",
        kind: "place",
        title: words.places.keys,
        line: words.places.keysLine,
        aliases: [
          ...names((w) => w.command.places.keys),
          "клавиши",
          "справка",
          "помощь",
          "hotkeys",
          "help",
          "keyboard",
          "shortcuts",
        ],
        icon: Keyboard,
        keys: ["?"],
        run: () => usePanels.getState().showKeys(true),
      });
    }
    // A small window above all the others (the app on a computer only).
    if (hasMini()) {
      all.push({
        id: "mini",
        kind: "command",
        title: miniOpen ? words.player.miniClose : words.player.mini,
        ...(miniOpen ? {} : { line: words.player.miniLine }),
        aliases: [
          ...names((w) => w.command.player.mini),
          "мини",
          "маленькое окно",
          "поверх окон",
          "картинка в картинке",
          "mini",
          "miniplayer",
          "small window",
          "always on top",
          "picture in picture",
        ],
        icon: PictureInPicture2,
        keys: MINI_KEYS,
        run: () => toggleMini(),
      });
    }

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
    miniOpen,
    settingsSections,
    t,
  ]);
}

/** How a track is the person's, in a few words: «дослушал 5 из 6 · из лайков». */
function whereOf(
  words: Words["command"]["yours"],
  heard: { plays: number; finished: number } | undefined,
  liked: boolean,
  played: boolean,
) {
  const parts: string[] = [];
  if (heard && heard.finished >= 2) parts.push(words.finished(heard.finished, heard.plays));
  else if (heard) parts.push(heard.finished ? words.inDiaryFinished : words.inDiary);
  if (liked) parts.push(words.fromLikes);
  else if (played) parts.push(words.fromHistory);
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
  const t = useT();
  const likes = useAllLikes();
  const history = useRecentPlays(online);
  const diary = useDiaryPlays("");
  return useMemo(() => {
    const words = t.command;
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
        artist: uploaderName(track.user),
        line: whereOf(
          words.yours,
          heard.get(track.id),
          likedAt.has(track.id),
          played.has(track.id),
        ),
        track,
        art: track.artworkUrl,
        net: words.offline.play,
        ...(canPlay(track) ? {} : { blocked: words.yours.blocked }),
        run: (next) => {
          if (next) usePlayer.getState().playNext(track, source);
          else playInOrder(list, source, track);
        },
      });
    };
    for (const track of likeTracks) add(track, likeTracks, { kind: "likes" });
    for (const track of historyTracks) add(track, historyTracks, { kind: "history" });
    // The source's title is recorded in the diary as it is said now.
    for (const play of diary.items)
      add(play.track, [play.track], { kind: "diary", title: words.yours.diary });
    return { rows, heard, likedAt };
  }, [likes.items, history.items, diary.items, t]);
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
  const t = useT();
  const settled = useSettled(meant, 150);
  const asked = online ? settled : "";
  const suggestions = useSuggestions(asked);
  const hits = useQuickHits(asked);
  return useMemo(() => {
    if (!meant) return [];
    const words = t.command;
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
          net: words.offline.search,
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
          line: words.places.artist(artist.followersCount ?? null),
          art: artist.avatarUrl,
          round: true,
          net: words.offline.search,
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
          artist: uploaderName(track.user),
          line: words.online.track(uploaderName(track.user)),
          track,
          art: track.artworkUrl,
          net: words.offline.play,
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
      title: words.online.search(meant),
      icon: CornerDownLeft,
      net: words.offline.search,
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
    t,
  ]);
}

/** The recent searches as rows of the empty line. */
/**
 * The recent searches as rows of the empty line, and a row that forgets them:
 * a row, not a button in the group's name, so the keyboard reaches it too.
 */
export function searchRows(recent: readonly string[], t: Words): Row[] {
  if (recent.length === 0) return [];
  const words = t.command;
  const rows: Row[] = recent.slice(0, 3).map((query) => ({
    id: `recent-search:${query}`,
    kind: "online",
    title: query,
    icon: History,
    net: words.offline.search,
    run: () => useSearch.getState().run(query),
  }));
  rows.push({
    id: "forget-searches",
    kind: "command",
    title: words.searches.forget,
    line: words.searches.forgetLine,
    icon: X,
    keepOpen: true,
    run: () => useSearch.getState().forget(),
  });
  return rows;
}

/** A number's own command: the volume set, or a place in the playing track. */
export function numberRow(
  number: Numbered | null,
  duration: number,
  volume: number,
  t: Words,
): Row[] {
  if (!number) return [];
  const words = t.command.numbers;
  if (number.kind === "volume") {
    return [
      {
        id: "number:volume",
        kind: "command",
        title: words.volume(number.percent),
        icon: Volume2,
        state: words.volumeNow(Math.round(volume * 100)),
        run: () => {
          usePlayer.getState().setVolume(number.percent / 100);
          usePlayer.getState().say(words.volume(number.percent));
        },
      },
    ];
  }
  if (duration <= 0) return [];
  const fits = number.seconds < duration;
  const length = formatSeconds(duration);
  return [
    {
      id: "number:seek",
      kind: "command",
      title: words.seek(number.clock),
      icon: FastForward,
      state: words.length(length),
      ...(fits ? {} : { blocked: words.shorter(length) }),
      run: () => usePlayer.getState().seek(number.seconds),
    },
  ];
}

export { MOD };
