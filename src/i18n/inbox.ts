import { area } from "@/i18n/area";

// The inbox: the bell and the speech bubble in the top bar, «Уведомления»
// with what each one says happened, and «Сообщения» with its conversations.

/** What a notification or a message is about. */
export type Thing = "track" | "playlist" | "album";

export const inbox = area({
  ru: {
    notifications: "Уведомления",
    messages: "Сообщения",
    /** The round in the top bar while something there is new. */
    hasNew: (what: string) => `${what}: есть новое`,
    today: "Сегодня",
    yesterday: "Вчера",
    undated: "Без даты",
    /** A person SoundCloud's entry does not name. */
    someone: "Кто-то",
    openPage: (name: string) => `Открыть страницу ${name}`,
    /** A title quoted after what was done to it. */
    quote: (title: string) => `«${title}»`,

    // What a notification says happened.
    said: {
      /** `null`: SoundCloud did not say what was liked. */
      liked: (thing: Thing | null) =>
        thing
          ? `лайкнул твой ${{ track: "трек", playlist: "плейлист", album: "альбом" }[thing]}`
          : "лайкнул — SoundCloud не сказал что",
      reposted: (named: boolean): string =>
        named ? "репостнул" : "репостнул — SoundCloud не сказал что",
      followed: "подписался на тебя",
      /** Followed by the track's title when SoundCloud named it. */
      commented: (named: boolean): string =>
        named ? "прокомментировал" : "прокомментировал твой трек",
      posted: (thing: Thing | null) =>
        thing
          ? `выложил новый ${{ track: "трек", playlist: "плейлист", album: "альбом" }[thing]}`
          : "выложил что-то — SoundCloud не сказал что",
    },
    /** The whole notification, for a label read aloud: «lena.wav лайкнул твой трек «дуб OAK»». */
    sentence: (who: string, did: string, title: string | null, comment: string | null) =>
      `${who} ${did}${title ? ` «${title}»` : ""}${comment ? `: ${comment}` : ""}`,
    quiet: "Пока тихо",
    quietText:
      "Тут появятся лайки, репосты и комментарии к твоим трекам, новые подписчики и новые треки тех, на кого ты подписан.",
    fresh: "новое",
    /** What pressing a notification does, said after it. */
    act: {
      pause: "пауза",
      play: "слушать",
      open: (album: boolean) => `открыть ${album ? "альбом" : "плейлист"}`,
      openPage: "открыть страницу",
      cantPlay: "не играет здесь",
    },
    actLabel: (sentence: string, act: string) => `${sentence} — ${act}`,

    // Messages.
    noReply:
      "Ответить можно только на soundcloud.com — SoundCloud не даёт сторонним приложениям отправлять сообщения.",
    chatWith: (name: string) => `Переписка с ${name}`,
    noMessages: "Сообщений нет",
    noMessagesText:
      "Когда тебе напишут на SoundCloud, переписка появится здесь. Ответить можно только на soundcloud.com.",
    /** A message that carries a track or a playlist and says nothing: «Трек «дуб OAK»». */
    shared: (thing: Thing, title: string) =>
      `${{ track: "Трек", playlist: "Плейлист", album: "Альбом" }[thing]} «${title}»`,
    mine: (text: string) => `Ты: ${text}`,
    chatLabel: (name: string, unread: boolean, preview: string) =>
      `Переписка с ${name}${unread ? ", не прочитано" : ""}${preview ? `: ${preview}` : ""}`,
    nobody: "SoundCloud не сказал, с кем эта переписка: её не открыть",
    openToRead: "Открой, чтобы прочитать",
    unread: "не прочитано",
    emptyChat: "Здесь пусто",
    emptyChatText: "SoundCloud не отдал ни одного сообщения из этой переписки.",
    back: "Назад к сообщениям",
    loadingEarlier: "Загружаю раньше",
    chatStart: "Начало переписки",
    /** What pressing a shared track or playlist does. */
    item: {
      pause: "Пауза",
      play: "Слушать",
      open: (album: boolean) => `Открыть ${album ? "альбом" : "плейлист"}`,
    },
    itemLabel: (act: string, title: string, badge: string | null) =>
      `${act}: ${title}${badge ? ` — ${badge}` : ""}`,
  },
  en: {
    notifications: "Notifications",
    messages: "Messages",
    hasNew: (what: string) => `${what}: something new`,
    today: "Today",
    yesterday: "Yesterday",
    undated: "No date",
    someone: "Someone",
    openPage: (name: string) => `Open ${name}'s page`,
    quote: (title: string) => `“${title}”`,

    said: {
      liked: (thing: Thing | null) =>
        thing
          ? `liked your ${{ track: "track", playlist: "playlist", album: "album" }[thing]}`
          : "liked something — SoundCloud didn't say what",
      reposted: (named: boolean): string =>
        named ? "reposted" : "reposted something — SoundCloud didn't say what",
      followed: "followed you",
      commented: (named: boolean): string => (named ? "commented on" : "commented on your track"),
      posted: (thing: Thing | null) =>
        thing
          ? `posted a new ${{ track: "track", playlist: "playlist", album: "album" }[thing]}`
          : "posted something — SoundCloud didn't say what",
    },
    sentence: (who: string, did: string, title: string | null, comment: string | null) =>
      `${who} ${did}${title ? ` “${title}”` : ""}${comment ? `: ${comment}` : ""}`,
    quiet: "All quiet for now",
    quietText:
      "Likes, reposts and comments on your tracks, new followers, and new tracks from people you follow will show up here.",
    fresh: "new",
    act: {
      pause: "pause",
      play: "play",
      open: (album: boolean) => `open ${album ? "album" : "playlist"}`,
      openPage: "open their page",
      cantPlay: "doesn't play here",
    },
    actLabel: (sentence: string, act: string) => `${sentence} — ${act}`,

    noReply:
      "You can only reply on soundcloud.com — SoundCloud doesn't let other apps send messages.",
    chatWith: (name: string) => `Chat with ${name}`,
    noMessages: "No messages",
    noMessagesText:
      "When someone writes to you on SoundCloud, the chat shows up here. You can only reply on soundcloud.com.",
    shared: (thing: Thing, title: string) =>
      `${{ track: "Track", playlist: "Playlist", album: "Album" }[thing]} “${title}”`,
    mine: (text: string) => `You: ${text}`,
    chatLabel: (name: string, unread: boolean, preview: string) =>
      `Chat with ${name}${unread ? ", unread" : ""}${preview ? `: ${preview}` : ""}`,
    nobody: "SoundCloud didn't say who this chat is with, so it can't be opened",
    openToRead: "Open to read",
    unread: "unread",
    emptyChat: "Nothing here",
    emptyChatText: "SoundCloud didn't send a single message from this chat.",
    back: "Back to messages",
    loadingEarlier: "Loading earlier messages",
    chatStart: "Start of the chat",
    item: {
      pause: "Pause",
      play: "Play",
      open: (album: boolean) => `Open ${album ? "album" : "playlist"}`,
    },
    itemLabel: (act: string, title: string, badge: string | null) =>
      `${act}: ${title}${badge ? ` — ${badge}` : ""}`,
  },
});
