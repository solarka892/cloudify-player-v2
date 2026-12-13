import { common } from "@/i18n/common";
import { countIn } from "@/i18n/numbers";
import { enPlural, ruPlural } from "@/i18n/plural";

// The words a phone or a tablet says instead of the computer's: «this
// device» for «this computer», «the app» for «the window», no dragging files
// in. Laid over the usual words in the phone app only (`wordsIn` in index.ts);
// every language has the same keys (the others in `<lang>/phone.ts`). What a
// phone never shows (the mini window, keys, Discord, local AI, the browser
// sign-in) keeps the computer's words.

const ru = {
  session: {
    pitch:
      "Твои лайки, плейлисты и подборка из того, что ты слушаешь, — в отдельном приложении, без рекламы.",
  },
  ui: {
    errors: { storage: "Файл дневника на этом устройстве не открывается или не записывается." },
  },
  problems: {
    details: { storage: "SoundCloud ни при чём: файл на этом устройстве" },
    wholeApp: {
      text: "Что-то в Cloudify сломалось целиком. Перезапусти приложение: вход сохранится, а музыка продолжит с того же места.",
      restart: "Перезапустить",
    },
  },
  storage: {
    local: (total: string | null) =>
      `Всё это лежит на этом устройстве и никуда не отправляется, кроме облака, если включена синхронизация${total ? ` · всего ${total}` : ""}.`,
  },
  sync: {
    disconnectAsk:
      "Отключить? Всё на этом устройстве останется как есть, папка в облаке тоже. Подключишь снова — продолжится.",
    disconnected: "Синхронизация отключена — всё на этом устройстве осталось",
    settingsHint:
      "Тема, язык, звук и эквалайзер, подборка, настоящие имена и остальное с этой страницы. Громкость у каждого устройства своя.",
    laterHint: "Список у каждого аккаунта свой, удалённое на одном устройстве уходит и с других.",
    filesHint:
      "Файлы, у которых есть копия в Cloudify: звук, обложка, название и другие правки, как они звучат. Файлы, которые остались лежать там, где лежали, на другие устройства не переносятся.",
    diaryHint:
      "Каждое устройство дописывает свой файл, остальные подтягивают его, не повторяя записи. Стёртое на одном стирается и на других.",
    privacy:
      "Вход в SoundCloud и ключ нейросети в облако не попадают никогда — они лежат только в защищённом хранилище этого устройства.",
    devices: "Устройства",
    others: "Другие устройства",
    thisDevice: "Это устройство",
    noOthers: "Других устройств пока нет — подключи Cloudify к тому же облаку на другом.",
    reload: "Настройки пришли с другого устройства",
  },
  settings: {
    lead: "Как Cloudify выглядит, звучит и что хранит. Всё меняется сразу и запоминается на этом устройстве.",
    sections: { app: "Приложение" },
    look: {
      motionHint:
        "Панели появляются без полёта, обложки не едут, свет стоит на месте. «Как в системе» слушается настройки телефона.",
      motionSystemOn: "Сейчас телефон сам просит меньше движения.",
    },
    storage: {
      here: "На этом устройстве",
      whereToText:
        "Только в SoundCloud, в LRCLIB за текстами песен и — если ты сам включил — в Open-Meteo за погодой, в iTunes, Deezer и MusicBrainz за оригиналами перезаливов и в Last.fm за записью прослушиваний. Своего сервера у приложения нет, разработчику ничего не отправляется. С «Синхронизацией» настройки, свои файлы и дневник ещё лежат в облаке, которое ты выбрал. Через твой прокси — только за закрытым по стране треком и только если ты его указал и включил.",
    },
  },
  downloads: {
    never: { local: "Это твой файл — он уже на устройстве" },
    view: {
      savedCount: (n: number, size: string) =>
        `${common.ru.tracks(n)} · ${size} · только на этом устройстве`,
    },
  },
  library: {
    menu: {
      removedOwn: (title: string) =>
        `Убрал «${title}» из моих файлов — сам файл на устройстве не тронут`,
    },
  },
  later: {
    notSaved: "«Слушать позже» не сохранился: на устройстве нет места для него",
    empty:
      "Здесь будут треки, которые ты отложил: «…» у любого трека → «Слушать позже». Список хранится на этом устройстве — и в облаке, если включена синхронизация.",
  },
  local: {
    lead: "Музыка с этого устройства. Никуда не загружается — играет как обычный трек.",
    hint: "mp3, m4a, flac, wav, ogg",
    empty:
      "Здесь будет музыка с этого устройства: нажми «Добавить файлы…» и выбери песни. Они играют как обычные треки и никуда не загружаются.",
  },
  playlists: {
    ownFiles: {
      notSaved: "Свои файлы в плейлисте не сохранились: на устройстве нет места",
      onlyHere: "Свои файлы в плейлисте видно только в Cloudify на этом устройстве",
    },
  },
  diary: {
    onlyHere: "Только на этом устройстве",
    empty: {
      text: "Дневник пишется сам с первого звука: каждая строчка — час, трек, откуда он и чем закончился. Ночь, утро, день и вечер соберутся сами. Всё лежит только на этом устройстве.",
    },
    keepText:
      "Дневник лежит только на этом устройстве и никуда не отправляется. Что старше срока, стирается само.",
  },
  track: {
    original: { hint: "Файл артиста как есть — в папку «Загрузки» на устройстве" },
  },
  ai: {
    settings: {
      kept: (n: number) =>
        `На этом устройстве ${countIn("ru", n)} ${ruPlural(n, ["ответ", "ответа", "ответов"])} нейросети.`,
    },
    reasons: { storage: "Не получилось записать на это устройство." },
  },
  connect: {
    lastfm: {
      keysSaved:
        "Ключ и секрет сохранены в защищённом хранилище системы. Обратно в приложение они не приходят.",
    },
    proxy: {
      addressSaved: (shown: string) =>
        `Сохранён: ${shown}. Логин и пароль, если они есть, лежат в защищённом хранилище и обратно в приложение не приходят.`,
    },
  },
};

/** The phone's words, the same keys in every language. */
export type PhoneWords = typeof ru;

const en: PhoneWords = {
  session: {
    pitch:
      "Your likes, your playlists and a mix of what you listen to — in an app of its own, with no ads.",
  },
  ui: {
    errors: { storage: "The diary file on this device can't be opened or written to." },
  },
  problems: {
    details: { storage: "Not SoundCloud's fault: a file on this device" },
    wholeApp: {
      text: "Something in Cloudify crashed completely. Restart the app: you'll stay signed in, and the music will pick up right where it left off.",
      restart: "Restart",
    },
  },
  storage: {
    local: (total: string | null) =>
      `All of this stays on this device and goes nowhere but your cloud, if Sync is on${total ? ` · ${total} in all` : ""}.`,
  },
  sync: {
    disconnectAsk:
      "Disconnect? Everything on this device stays as it is, and so does the cloud folder. Connect again to go on.",
    disconnected: "Sync is off — everything on this device stays",
    settingsHint:
      "Theme, language, sound and equaliser, the selection, real names and the rest of this page. Each device keeps its own volume.",
    laterHint: "One list per account; removed on one device, it goes on the others too.",
    filesHint:
      "Files Cloudify keeps a copy of: the audio, the cover, the title and other edits, how they sound. Files left where they lie stay on this device.",
    diaryHint:
      "Each device appends to its own file, the others take it in without repeating a play. Erased on one, erased on all.",
    privacy:
      "Your SoundCloud sign-in and AI key never go to the cloud — they live only in this device's secure storage.",
    devices: "Devices",
    others: "Other devices",
    thisDevice: "This device",
    noOthers: "No other devices yet — connect Cloudify to the same cloud on another one.",
    reload: "Settings came from another device",
  },
  settings: {
    lead: "How Cloudify looks, sounds and what it keeps. Everything changes at once and is remembered on this device.",
    sections: { app: "App" },
    look: {
      motionHint:
        "Panels appear without flying in, covers don't slide, the light stands still. “System” follows the phone's own setting.",
      motionSystemOn: "The phone itself asks for less motion right now.",
    },
    storage: {
      here: "On this device",
      whereToText:
        "Only to SoundCloud, to LRCLIB for lyrics and — if you turn them on yourself — to Open-Meteo for the weather, to iTunes, Deezer and MusicBrainz for the originals of re-uploads and to Last.fm to record your plays. The app has no server of its own; nothing is sent to the developer. With Sync on, settings, your files and the diary also go to the cloud you chose. Through your own proxy — only for a track closed by country, and only if you gave and turned on one.",
    },
  },
  downloads: {
    never: { local: "This is your own file: it's already on this device" },
    view: {
      savedCount: (n: number, size: string) =>
        `${common.en.tracks(n)} · ${size} · only on this device`,
    },
  },
  library: {
    menu: {
      removedOwn: (title: string) =>
        `Removed “${title}” from My files — the file itself is untouched`,
    },
  },
  later: {
    notSaved: "Listen later was not saved: there is no room for it on this device",
    empty:
      "Tracks you put aside show up here: «…» on any track → Listen later. The list is kept on this device — and in your cloud, if Sync is on.",
  },
  local: {
    lead: "Music from this device. Never uploaded anywhere — plays like any other track.",
    hint: "mp3, m4a, flac, wav, ogg",
    empty:
      "Music from this device goes here: tap “Add files…” and pick your songs. They play like any other track and are never uploaded anywhere.",
  },
  playlists: {
    ownFiles: {
      notSaved: "Own files in the playlist were not saved: there is no room on this device",
      onlyHere: "Own files in a playlist show only in Cloudify on this device",
    },
  },
  diary: {
    onlyHere: "Only on this device",
    empty: {
      text: "The diary writes itself from the first sound: each line is the hour, the track, where it came from and how it ended. Night, morning, afternoon and evening sort themselves out. It all stays on this device.",
    },
    keepText:
      "The diary stays on this device and is never sent anywhere. Anything older than the chosen time is erased on its own.",
  },
  track: {
    original: { hint: "The artist's own file, as it is — into your Downloads folder" },
  },
  ai: {
    settings: {
      kept: (n: number) =>
        `${countIn("en", n)} AI ${enPlural(n, ["answer", "answers"])} kept on this device.`,
    },
    reasons: { storage: "Couldn't write to this device." },
  },
  connect: {
    lastfm: {
      keysSaved:
        "The key and secret are kept in the system's secure storage. They never come back to the app.",
    },
    proxy: {
      addressSaved: (shown: string) =>
        `Saved: ${shown}. The user name and password, if any, are kept in the secure storage and never come back to the app.`,
    },
  },
};

export const phone = { ru, en };
