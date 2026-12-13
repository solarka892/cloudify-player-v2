import { area } from "@/i18n/area";
import { enPlural, ruPlural } from "@/i18n/plural";

// The words of src/features/sync: «Синхронизация» in the settings — keeping
// the settings, «Слушать позже», own files and the diary alike on several
// computers through a cloud's folder.

export const sync = area({
  ru: {
    title: "Синхронизация",
    where: "Через какое облако",
    whereLead:
      "Cloudify сам в облако не входит и паролей не спрашивает: он кладёт свои файлы в папку, которую приложение облака уже синхронизирует, а оно переносит их на другие компьютеры.",
    /** On Android: Google Drive instead of a cloud's folder. */
    phoneLead:
      "Телефон входит в твой Google Диск и сверяет папку «Cloudify» в «Моём диске». На компьютере выбери в синхронизации Google Drive — и телефон увидит то же самое.",
    phoneFolder: "папка «Cloudify» в «Моём диске»",
    directName: "Google Drive без программы",
    directHint:
      "Cloudify сам ходит в твой Google Диск, как телефон, — программа Google Drive не нужна. Нужен свой ключ Google: на console.cloud.google.com включи Google Drive API, создай OAuth-клиент «Приложение для компьютера» и добавь себя в тестовые пользователи. Вставь сюда его ID и секрет — они лягут в связку ключей системы.",
    directReady:
      "Ключ сохранён. «Подключить» откроет Google в браузере — разреши доступ, и папка «Cloudify» в «Моём диске» начнёт синхронизироваться.",
    clientId: "ID клиента",
    clientSecret: "Секрет клиента",
    saveClient: "Сохранить",
    forgetClient: "Забыть ключ",
    waitingBrowser: "Жду ответа в браузере…",
    directFolder: "папка «Cloudify» в «Моём диске»",
    connect: "Подключить",
    connecting: "Подключаю…",
    notInstalled: (name: string) =>
      `Не установлен на этом компьютере. Поставь приложение «${name}» и войди в него — облако появится здесь.`,
    otherFolder: "Другая папка…",
    otherFolderHint:
      "Любая папка, которую что-то синхронизирует: Nextcloud, Syncthing, сетевой диск. Внутри появится папка Cloudify.",
    pickTitle: "Папка, которую синхронизирует облако",
    connectedTo: (name: string) => `Подключено: ${name}`,
    ownFolder: "своя папка",
    syncedAgo: (ago: string) => `Синхронизировано ${ago}`,
    never: "Ещё ни разу не синхронизировалось",
    running: "Синхронизирую…",
    progress: (part: string, done: number, total: number) =>
      total > 1 ? `Синхронизирую: ${part} — ${done} из ${total}` : `Синхронизирую: ${part}`,
    unreachable:
      "Папки нет на месте — облако вышло из аккаунта или диск отключён. Как только она вернётся, всё продолжится.",
    waiting: (count: number) =>
      `${count} ${ruPlural(count, ["файл", "файла", "файлов"])} облако ещё не скачало — подтянутся сами`,
    now: "Синхронизировать",
    show: "Показать папку",
    disconnect: "Отключить",
    disconnectAsk:
      "Отключить? Всё на этом компьютере останется как есть, папка в облаке тоже. Подключишь снова — продолжится.",
    dontDisconnect: "Не отключать",
    disconnected: "Синхронизация отключена — всё на этом компьютере осталось",
    connected: (name: string) => `Подключено: ${name}. Синхронизирую…`,
    what: "Что синхронизируется",
    parts: {
      folder: "папка",
      settings: "настройки",
      later: "«Слушать позже»",
      files: "мои файлы",
      diary: "дневник",
    },
    settingsRow: "Настройки",
    settingsHint:
      "Тема, язык, звук и эквалайзер, подборка, настоящие имена и остальное с этой страницы. Громкость у каждого компьютера своя.",
    laterRow: "Слушать позже",
    laterHint: "Список у каждого аккаунта свой, удалённое на одном компьютере уходит и с других.",
    filesRow: "Мои файлы",
    filesHint:
      "Файлы, у которых есть копия в Cloudify: звук, обложка, название и другие правки, как они звучат. Файлы, которые остались лежать там, где лежали, на другие компьютеры не переносятся.",
    diaryRow: "Дневник",
    diaryHint:
      "Каждый компьютер дописывает свой файл, остальные подтягивают его, не повторяя записи. Стёртое на одном стирается и на других.",
    privacyTitle: "Что не уходит никогда",
    privacy:
      "Вход в SoundCloud и ключ нейросети в облако не попадают никогда — они лежат только в связке ключей этого компьютера.",
    devices: "Компьютеры",
    others: "Другие компьютеры",
    thisDevice: "Этот компьютер",
    otherDevice: (ago: string) => `Синхронизировался ${ago}`,
    noOthers: "Других компьютеров пока нет — подключи Cloudify к той же папке на другом.",
    reload: "Настройки пришли с другого компьютера",
    reloadNow: "Применить",
    problem: {
      title: "Синхронизация не прошла",
      short: "Синхронизация",
      text: (parts: string, why: string) => `Не синхронизировалось: ${parts}. ${why}`,
      connect: "Не получилось подключить папку",
    },
  },
  en: {
    title: "Sync",
    where: "Through which cloud",
    whereLead:
      "Cloudify never signs in to a cloud or asks for passwords: it puts its files into a folder the cloud's app already syncs, and that app carries them to your other computers.",
    phoneLead:
      "The phone signs in to your Google Drive and keeps the «Cloudify» folder in My Drive in step. On a computer, pick Google Drive in Sync, and the phone sees the same.",
    phoneFolder: "the «Cloudify» folder in My Drive",
    directName: "Google Drive without its app",
    directHint:
      "Cloudify goes to your Google Drive itself, like the phone does — no Google Drive app needed. It takes a Google key of your own: at console.cloud.google.com turn on the Google Drive API, create an OAuth client of type “Desktop app” and add yourself as a test user. Paste its ID and secret here — they go to the system's keychain.",
    directReady:
      "The key is saved. “Connect” opens Google in your browser — allow access, and the «Cloudify» folder in My Drive starts syncing.",
    clientId: "Client ID",
    clientSecret: "Client secret",
    saveClient: "Save",
    forgetClient: "Forget the key",
    waitingBrowser: "Waiting for the browser…",
    directFolder: "the «Cloudify» folder in My Drive",
    connect: "Connect",
    connecting: "Connecting…",
    notInstalled: (name: string) =>
      `Not installed on this computer. Install the ${name} app and sign in — the cloud will show up here.`,
    otherFolder: "Another folder…",
    otherFolderHint:
      "Any folder something keeps in sync: Nextcloud, Syncthing, a network drive. A Cloudify folder will appear inside.",
    pickTitle: "A folder a cloud keeps in sync",
    connectedTo: (name: string) => `Connected: ${name}`,
    ownFolder: "own folder",
    syncedAgo: (ago: string) => `Synced ${ago}`,
    never: "Not synced yet",
    running: "Syncing…",
    progress: (part: string, done: number, total: number) =>
      total > 1 ? `Syncing ${part}: ${done} of ${total}` : `Syncing ${part}`,
    unreachable:
      "The folder is not there — the cloud signed out or the drive is unplugged. Everything goes on once it is back.",
    waiting: (count: number) =>
      `${count} ${enPlural(count, ["file", "files"])} not downloaded by the cloud yet — they will follow`,
    now: "Sync now",
    show: "Show folder",
    disconnect: "Disconnect",
    disconnectAsk:
      "Disconnect? Everything on this computer stays as it is, and so does the cloud folder. Connect again to go on.",
    dontDisconnect: "Keep syncing",
    disconnected: "Sync is off — everything on this computer stays",
    connected: (name: string) => `Connected: ${name}. Syncing…`,
    what: "What syncs",
    parts: {
      folder: "folder",
      settings: "settings",
      later: "Listen later",
      files: "my files",
      diary: "diary",
    },
    settingsRow: "Settings",
    settingsHint:
      "Theme, language, sound and equaliser, the selection, real names and the rest of this page. Each computer keeps its own volume.",
    laterRow: "Listen later",
    laterHint: "One list per account; removed on one computer, it goes on the others too.",
    filesRow: "My files",
    filesHint:
      "Files Cloudify keeps a copy of: the audio, the cover, the title and other edits, how they sound. Files left where they lie stay on this computer.",
    diaryRow: "Diary",
    diaryHint:
      "Each computer appends to its own file, the others take it in without repeating a play. Erased on one, erased on all.",
    privacyTitle: "What never leaves",
    privacy:
      "Your SoundCloud sign-in and AI key never go to the cloud — they live only in this computer's keychain.",
    devices: "Computers",
    others: "Other computers",
    thisDevice: "This computer",
    otherDevice: (ago: string) => `Synced ${ago}`,
    noOthers: "No other computers yet — connect Cloudify to the same folder on another one.",
    reload: "Settings came from another computer",
    reloadNow: "Apply",
    problem: {
      title: "Sync did not go through",
      short: "Sync",
      text: (parts: string, why: string) => `Not synced: ${parts}. ${why}`,
      connect: "The folder could not be connected",
    },
  },
});
