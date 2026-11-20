import { area } from "@/i18n/area";
import { common } from "@/i18n/common";

// The words of the home screen (src/features/home): «Подборка» under its
// light, «Продолжить», your likes and playlists, SoundCloud's own rows and
// the feed.

export const home = area({
  ru: {
    /** Each block of the page, named for a sentence about it breaking. */
    parts: {
      mix: "Подборка",
      resume: "«Продолжить»",
      likes: "Лайки",
      playlists: "Плейлисты",
      shelves: "Подборки SoundCloud",
      feed: "Лента",
    },
    /** «Подборка»: the endless selection, its light and its moods. */
    hero: {
      title: "Подборка",
      offline: "Подборка соберётся, как только появится сеть.",
      signedOut: "Подборка соберётся, когда ты снова войдёшь.",
      failed: "Подборка не собралась: лайки не загрузились.",
      /** «Как обычно» says honestly how the selection picks: by its rules, or by what it has learned. */
      rules:
        "Пока по правилам: два лайка, потом трек со станции. Тебя ещё не выучил — учусь с каждым треком, который дослушаешь или пропустишь.",
      learning: (plays: number, of: number) =>
        `Учусь на твоём дневнике: ${plays} из ${of} прослушиваний. Пока правила главнее того, что я выучил.`,
      learned: (plays: number) =>
        `Подбираю по твоему дневнику — ${common.ru.plays(plays)}. Скипнутое сюда не вернётся.`,
      unreadable:
        "Дневник сейчас не читается, поэтому по правилам: два лайка, потом трек со станции.",
      noLikes: "Пока не из чего собрать: поставь пару лайков на SoundCloud — и подборка появится.",
      /** `activity`: its name, as on its chip. */
      needsMeasured: (activity: string) =>
        `Для «${activity}» нужны треки с измеренным темпом и громкостью — пока таких мало. Приложение меряет каждый трек, который играет.`,
      noneWhilePlaying:
        "Такого не нашлось среди твоих лайков и похожих треков — подборка играет как раньше.",
      none: "Не нашлось такого среди твоих лайков и похожих треков. Попробуй другое настроение.",
      gathering: "Собираю из твоих лайков и истории…",
      pause: "Пауза",
      play: "Слушать подборку",
      next: "Дальше",
      notThis: "Не то — больше не предлагать",
      notThisHint: "Не то — больше не предлагать, и похожего меньше",
      tune: "Настроить подборку",
      moods: "Настроение подборки",
      mood: "Настроение…",
      moodHint: "Настроение и чем занят — в «Настроить подборку»",
    },
    /** «Продолжить»: the track in the player, or the last one SoundCloud says you played. */
    resume: {
      title: "Продолжить",
      /** `at`: the place in the track, «1:23». */
      nowPlaying: (at: string) => `Сейчас играет · ${at}`,
      /** `day`: «сегодня», «вчера», «3 дня назад», «12 октября». */
      stopped: (day: string, at: string) => `Остановился ${day} на ${at}`,
      played: (day: string) => `Слушал ${day}`,
      pause: (title: string) => `Пауза: ${title}`,
      resume: (title: string) => `Продолжить: ${title}`,
      empty: "Здесь будет трек, на котором ты остановился.",
    },
    likes: {
      title: "Лайки",
      empty: "Пока нет лайков. Поставь сердечко треку на SoundCloud — он появится здесь.",
      /** `note`: why it may not play here, if anything. */
      play: (title: string, note: string | null) => `Слушать: ${title}${note ? `, ${note}` : ""}`,
    },
    playlists: {
      title: "Плейлисты",
      empty: "Своих плейлистов пока нет. Собери первый на SoundCloud — он появится здесь.",
      nothingPlays: (title: string) => `В «${title}» нет треков, которые здесь играют`,
      didNotStart: "Плейлист не включился",
      didNotLoad: (title: string) => `«${title}» не загрузился.`,
    },
    /** «Лента»: what the people you follow posted and reposted. */
    feed: {
      title: "Лента",
      empty:
        "Лента пока пустая. Подпишись на кого-нибудь на SoundCloud — и здесь появятся их новые треки и репосты.",
      /** «репост от Маши и Пети», «репост от Маши и ещё 2»: the names in between are buttons. */
      repostedBy: "репост от",
      and: "и",
      andMore: (n: number) => `и ещё ${n}`,
      playlist: "Плейлист",
      album: "Альбом",
      openPlaylist: (title: string) => `Открыть плейлист «${title}»`,
      openAlbum: (title: string) => `Открыть альбом «${title}»`,
    },
    /**
     * SoundCloud's own rows, by what they are. SoundCloud names them in
     * English; a row nobody has seen yet keeps SoundCloud's own title.
     */
    rows: {
      buzzing: "Артисты, за которыми стоит следить",
      curated: "Кураторские подборки",
      trending: "Тренды по жанрам",
      more: "Ещё того, что тебе нравится",
      madeFor: "Собрано для тебя",
      mixedFor: "Миксы для тебя",
      stations: "Станции SoundCloud",
    },
    /** A row SoundCloud sent without a title. */
    fromSoundCloud: "От SoundCloud",
  },
  en: {
    parts: {
      mix: "Mix",
      resume: "“Continue listening”",
      likes: "Likes",
      playlists: "Playlists",
      shelves: "SoundCloud picks",
      feed: "Feed",
    },
    hero: {
      title: "Mix",
      offline: "The mix comes together as soon as you're back online.",
      signedOut: "The mix comes together once you sign in again.",
      failed: "The mix didn't come together: your likes didn't load.",
      rules:
        "By the rules for now: two likes, then a track from a station. I don't know you yet — I learn from every track you play to the end or skip.",
      learning: (plays: number, of: number) =>
        `Learning from your diary: ${plays} of ${of} plays. For now the rules outweigh what I've learned.`,
      learned: (plays: number) =>
        `Picking by your diary — ${common.en.plays(plays)}. Skipped tracks won't come back.`,
      unreadable:
        "The diary can't be read right now, so it's by the rules: two likes, then a track from a station.",
      noLikes:
        "Nothing to build from yet: like a couple of tracks on SoundCloud and the mix will appear.",
      needsMeasured: (activity: string) =>
        `“${activity}” needs tracks with a measured tempo and loudness — there are few so far. The app measures every track that plays.`,
      noneWhilePlaying:
        "Nothing like that among your likes and similar tracks — the mix plays as before.",
      none: "Nothing like that among your likes and similar tracks. Try another mood.",
      gathering: "Gathering from your likes and history…",
      pause: "Pause",
      play: "Play the mix",
      next: "Next",
      notThis: "Not this — don't suggest it again",
      notThisHint: "Not this — don't suggest it again, and less like it",
      tune: "Tune the mix",
      moods: "Mix mood",
      mood: "Mood…",
      moodHint: "Mood and what you're doing — in “Tune the mix”",
    },
    resume: {
      title: "Continue listening",
      nowPlaying: (at: string) => `Now playing · ${at}`,
      stopped: (day: string, at: string) => `Stopped ${day} at ${at}`,
      played: (day: string) => `Played ${day}`,
      pause: (title: string) => `Pause: ${title}`,
      resume: (title: string) => `Resume: ${title}`,
      empty: "The track you stopped on will show up here.",
    },
    likes: {
      title: "Likes",
      empty: "No likes yet. Heart a track on SoundCloud and it will show up here.",
      play: (title: string, note: string | null) => `Play: ${title}${note ? `, ${note}` : ""}`,
    },
    playlists: {
      title: "Playlists",
      empty:
        "No playlists of your own yet. Make your first one on SoundCloud and it will show up here.",
      nothingPlays: (title: string) => `“${title}” has no tracks that play here`,
      didNotStart: "Playlist didn't start",
      didNotLoad: (title: string) => `“${title}” didn't load.`,
    },
    feed: {
      title: "Feed",
      empty:
        "Your feed is empty for now. Follow someone on SoundCloud and their new tracks and reposts will show up here.",
      repostedBy: "reposted by",
      and: "and",
      andMore: (n: number) => `and ${n} more`,
      playlist: "Playlist",
      album: "Album",
      openPlaylist: (title: string) => `Open playlist “${title}”`,
      openAlbum: (title: string) => `Open album “${title}”`,
    },
    rows: {
      buzzing: "Artists to watch out for",
      curated: "Curated by SoundCloud",
      trending: "Trending by genre",
      more: "More of what you like",
      madeFor: "Made for you",
      mixedFor: "Mixed for you",
      stations: "SoundCloud stations",
    },
    fromSoundCloud: "From SoundCloud",
  },
});
