import { area } from "@/i18n/area";

// The words of src/features/settings: the «Настройки» page, its sections and
// every setting's plain explanation. The settings each part keeps itself
// (the sound desk, «Хранилище») bring their own words.

export const settings = area({
  ru: {
    title: "Настройки",
    lead: "Как Cloudify выглядит, звучит и что хранит. Всё меняется сразу и запоминается на этом компьютере.",
    sectionsLabel: "Разделы настроек",
    whatIs: (name: string) => `Что это: ${name}`,
    openSettings: "Настройки",
    /** The command line's line under a section's row. */
    placeLine: "Раздел настроек",
    inSettings: (section: string) => `Настройки · ${section}`,
    /** A section as «Что не так» names it when it breaks («Раздел «ИИ» сломался»). */
    sectionPart: (section: string) => `Раздел «${section}»`,
    sections: {
      look: "Внешний вид",
      sound: "Звук и воспроизведение",
      storage: "Хранилище и приватность",
      app: "Окно и клавиши",
      /** The same section in the Android app, where only the reset is left in it. */
      appAndroid: "Сброс",
      hearing: "Слух",
      about: "О приложении",
    },
    hearing: {
      lead: "Маленькая нейросеть прямо на этом компьютере слушает треки, которые ты включаешь, — и «Подборка» может приносить треки, которые звучат похоже на то, что ты дослушиваешь. С компьютера ничего не уходит. Это эксперимент.",
      /** The button, with the size: «Скачать нейросеть (34 МБ)». */
      download: (size: string) => `Скачать нейросеть (${size})`,
      downloading: "Скачиваю нейросеть",
      cancel: "Отменить",
      failed: "Не получилось скачать.",
      retry: "Попробовать ещё раз",
      damaged: "Файл нейросети испорчен — лучше скачать его заново.",
      redownload: "Скачать заново",
      remove: "Удалить нейросеть",
      removeFailed: "Не получилось удалить.",
      note: (host: string, licence: string) => `Скачивается с ${host}, лицензия ${licence}.`,
    },
    look: {
      themeAndLanguage: "Тема и язык",
      themeHint: "Светлая — та же комната со светом, только днём. «Сейчас играет» всегда тёмное.",
      languageHint:
        "Меняется сразу. То, что уже записано, — дневник, названия очередей — остаётся на своём языке.",
      icon: "Иконка в Доке",
      light: "Свет",
      pageLight: "Свет на страницах",
      pageLightHint:
        "Полоса света за большим словом на главной, в библиотеке, поиске, дневнике и здесь. Цвета всё равно берутся с обложки.",
      pageLights: { soft: "Тихий", medium: "Средний", full: "Яркий" },
      fullLight: "Свет в «Сейчас играет»",
      fullLightHint:
        "Свечение — три цвета обложки; обложка — сама картинка, размытая во весь экран.",
      fullLights: { glow: "Свечение", cover: "Обложка" },
      fullStrength: "Сила света",
      fullStrengthHint: "Только для того света, что выбран выше.",
      quiet: "тише",
      bright: "ярче",
      fullSide: "Справа в «Сейчас играет»",
      fullSideHint: "Что стоит рядом с обложкой, когда окно во весь экран.",
      fullSides: { lyrics: "Текст", visualizer: "Визуализатор" },
      motionAndNames: "Движение и названия",
      motion: "Уменьшить движение",
      motionHint:
        "Панели появляются без полёта, обложки не едут, свет стоит на месте. «Как в системе» слушается настройки компьютера.",
      motionSystemOn: "Сейчас компьютер сам просит меньше движения.",
      haptics: "Вибрация",
      hapticsHint: "Лёгкий отклик под пальцем: кнопки, свайпы, лайк.",
      trackView: "Треки",
      trackViewHint:
        "Как показывать списки треков: стеной обложек или строками, как в приложении SoundCloud.",
      trackViews: { covers: "Обложками", list: "Списком" },
      motions: { system: "Как в системе", reduce: "Всегда меньше" },
      drawing: "Отрисовка",
      drawingHint:
        "Лёгкая — без живого света, размытия под панелями и зерна: для компьютеров, где окно рисует медленно. «Сама решает» включает её, если окно заметно тормозит.",
      drawingFound: "Окно рисовало слишком медленно — сейчас включена лёгкая.",
      drawings: { auto: "Сама решает", full: "Полная", light: "Лёгкая" },
      percent: (value: number) => `${Math.round(value * 100)} %`,
    },
    sound: {
      playback: "Воспроизведение",
      speed: "Скорость",
      speedHint:
        "Быстрее — значит и выше, как пластинка. Скорость запоминается до следующего запуска.",
      sleep: "Таймер сна",
      sleepHint:
        "Музыка сама встанет на паузу — через время или в конце трека. Таймер не переживает перезапуск.",
      sleepLeft: (minutes: number) => `Осталось ${minutes} мин`,
      sleepLeftTrack: "Встанет в конце этого трека",
      intoSelection: "Когда очередь кончилась — подборка",
      intoSelectionHint:
        "Лайки, плейлист или альбом доиграли — дальше сама включится подборка из того, что ты только что слушал. Выключи — и музыка просто остановится.",
      selection: "«Подборка»",
      selectionHint: "Сколько знакомого и нового и откуда брать треки.",
      openSelection: "Настроить подборку",
      soundKey: "Те же ручки открываются из плеера — кнопкой «Звук» или клавишей E.",
    },
    storage: {
      here: "На этом компьютере",
      diary: "Дневник",
      diaryUnread: "Дневник не читается — настройки появятся, когда он откроется.",
      privacy: "Приватность",
      whereTo: "Куда ходит Cloudify",
      whereToText:
        "Только в SoundCloud, в LRCLIB за текстами песен и — если ты сам включил — в Open-Meteo за погодой и в iTunes, Deezer и MusicBrainz за оригиналами перезаливов, в Last.fm за записью прослушиваний и (через приложение Discord на этом компьютере) в Discord. Своего сервера у приложения нет, разработчику ничего не отправляется. С «Синхронизацией» настройки, свои файлы и дневник ещё лежат в папке облака, которое ты выбрал. Через твой прокси — только за закрытым по стране треком и только если ты его указал и включил. Нейросеть для «Слуха» — один раз с huggingface.co, и только если ты сам нажал «Скачать».",
      catalog: "Искать оригинал перезаливов",
      catalogHint:
        "Для перезалива спрашивает каталоги iTunes (Apple), Deezer и MusicBrainz: настоящее имя, альбом и обложку. Уходят только название, артист и длина трека — без тебя и без твоего аккаунта. Выключено, пока не включишь.",
      signIn: "Вход",
      signInText:
        "Ключ входа лежит в защищённом хранилище системы (на Mac — в Связке ключей), а не в файлах. Выход из аккаунта его стирает.",
    },
    app: {
      mini: "Мини-плеер",
      miniOnMinimize: "Сворачивать в мини-плеер",
      miniOnMinimizeHint:
        "Свернул окно, пока есть трек, — вместо него появится маленький плеер поверх всех окон. Кнопка «Вернуться» в нём разворачивает большое окно.",
      keys: "Клавиши",
      globalKeys: "Клавиши везде",
      globalKeysHint:
        "Играть и пауза, треки и мини-плеер — даже когда Cloudify не на переднем плане. Выключи, если эти сочетания нужны другой программе.",
      allKeys: "Все горячие клавиши",
      allKeysHint: "Пробел, стрелки, буквы — справка по всем клавишам окна.",
      showKeys: "Показать",
      settingsKey: "Эта страница",
      settingsKeyHint: "Открывается из меню аккаунта, из командной строки и клавишами.",
      reset: "Сбросить настройки",
      resetHint:
        "Тема, свет, звук, скорость, подборка и всё на этой странице — как при первом запуске. Язык, дневник, скачанное и вход останутся.",
      resetAsk: "Вернуть все настройки как было?",
      resetYes: "Сбросить",
      resetNo: "Не надо",
      resetDone: "Настройки — как при первом запуске",
    },
    about: {
      drawTitle: "Как рисует окно",
      drawText: "Если свет или окно тормозит, пришли эти строки — по ним видно, где беда.",
      gpu: "Видеокарта",
      fps: "Кадров в секунду",
      fpsHidden: "Окно скрыто — не считается",
      unknown: "не говорит",
      measuring: "Считаю…",
      measureAgain: "Измерить ещё раз",
      liteOn: "Лёгкая отрисовка включена",
      version: (version: string) => `Версия ${version}`,
      versionUnknown: "Версия неизвестна",
      openSource: "Открытый код",
      openSourceText:
        "Cloudify пишется в открытую: код, список дел и всё, что сломалось, — на GitHub. Лицензия MIT.",
      home: "Страница проекта",
      issues: "Сообщить о проблеме",
      license: "Лицензия",
      openFailed: "Браузер не открылся",
      thanks: "Спасибо",
      thanksText:
        "Шрифты Unbounded и Manrope (SIL Open Font License) лежат внутри приложения. Тексты песен — LRCLIB, погода — Open-Meteo. Музыка и всё о ней — SoundCloud.",
    },
  },
  en: {
    title: "Settings",
    lead: "How Cloudify looks, sounds and what it keeps. Everything changes at once and is remembered on this computer.",
    sectionsLabel: "Settings sections",
    whatIs: (name: string) => `What this is: ${name}`,
    openSettings: "Settings",
    placeLine: "Settings section",
    inSettings: (section: string) => `Settings · ${section}`,
    sectionPart: (section: string) => `The “${section}” section`,
    sections: {
      look: "Appearance",
      sound: "Sound and playback",
      storage: "Storage and privacy",
      app: "Window and keys",
      appAndroid: "Reset",
      hearing: "Hearing",
      about: "About",
    },
    hearing: {
      lead: "A small neural network right on this computer listens to the tracks you play, so the Mix can bring tracks that sound like the ones you hear out. Nothing leaves the computer. It's an experiment.",
      /** The button, with the size: «Скачать нейросеть (34 МБ)». */
      download: (size: string) => `Download the neural network (${size})`,
      downloading: "Downloading the neural network",
      cancel: "Cancel",
      failed: "The download didn't work.",
      retry: "Try again",
      damaged: "The neural network's file is damaged — better download it again.",
      redownload: "Download again",
      remove: "Delete the neural network",
      removeFailed: "Couldn't delete it.",
      note: (host: string, licence: string) => `Downloaded from ${host}, licence ${licence}.`,
    },
    look: {
      themeAndLanguage: "Theme and language",
      themeHint:
        "Light is the same room with its light, only by day. “Now playing” is always dark.",
      languageHint:
        "Changes at once. What is already written — the diary, queue names — stays in its own language.",
      icon: "Dock icon",
      light: "Light",
      pageLight: "Light on the pages",
      pageLightHint:
        "The band of light behind the big word on Home, in the library, search, the diary and here. Its colours still come from the cover.",
      pageLights: { soft: "Soft", medium: "Medium", full: "Bright" },
      fullLight: "Light in “Now playing”",
      fullLightHint:
        "Glow is the cover's three colours; cover is the picture itself, blurred across the screen.",
      fullLights: { glow: "Glow", cover: "Cover" },
      fullStrength: "Strength",
      fullStrengthHint: "Only for the light chosen above.",
      quiet: "softer",
      bright: "brighter",
      fullSide: "Right side of “Now playing”",
      fullSideHint: "What stands beside the cover when the window is full screen.",
      fullSides: { lyrics: "Lyrics", visualizer: "Visualizer" },
      motionAndNames: "Motion and names",
      motion: "Reduce motion",
      motionHint:
        "Panels appear without flying in, covers don't slide, the light stands still. “System” follows the computer's own setting.",
      motionSystemOn: "The computer itself asks for less motion right now.",
      haptics: "Haptics",
      hapticsHint: "A light tap under your finger: buttons, swipes, likes.",
      trackView: "Tracks",
      trackViewHint:
        "How lists of tracks look: a wall of covers, or rows as in the SoundCloud app.",
      trackViews: { covers: "Covers", list: "List" },
      motions: { system: "System", reduce: "Always less" },
      drawing: "Drawing",
      drawingHint:
        "Light: no moving light, no blur under panels, no grain — for computers where the window draws slowly. “Auto” turns it on when the window visibly lags.",
      drawingFound: "The window drew too slowly, so light drawing is on now.",
      drawings: { auto: "Auto", full: "Full", light: "Light" },
      percent: (value: number) => `${Math.round(value * 100)}%`,
    },
    sound: {
      playback: "Playback",
      speed: "Speed",
      speedHint:
        "Faster also sounds higher, like a record. The speed is remembered until the next start.",
      sleep: "Sleep timer",
      sleepHint:
        "The music pauses by itself — after a while or at the end of the track. The timer does not survive a restart.",
      sleepLeft: (minutes: number) => `${minutes} min left`,
      sleepLeftTrack: "Stops at the end of this track",
      intoSelection: "When a queue ends — the mix",
      intoSelectionHint:
        "Likes, a playlist or an album played out — the mix carries on from what you just heard. Turn it off and the music simply stops.",
      selection: "“Mix”",
      selectionHint: "How much familiar and new, and where the tracks come from.",
      openSelection: "Tune the mix",
      soundKey: "The same controls open from the player — the “Sound” button or the E key.",
    },
    storage: {
      here: "On this computer",
      diary: "Diary",
      diaryUnread: "The diary can't be read — its settings appear once it opens.",
      privacy: "Privacy",
      whereTo: "Where Cloudify goes",
      whereToText:
        "Only to SoundCloud, to LRCLIB for lyrics and — if you turn them on yourself — to Open-Meteo for the weather and to iTunes, Deezer and MusicBrainz for the originals of re-uploads, to Last.fm to record your plays and (through the Discord app on this computer) to Discord. The app has no server of its own; nothing is sent to the developer. With Sync on, settings, your files and the diary also go to the folder of the cloud you chose. Through your own proxy — only for a track closed by country, and only if you gave and turned on one. The neural network for Hearing — once, from huggingface.co, and only if you press “Download” yourself.",
      catalog: "Look up the original of re-uploads",
      catalogHint:
        "For a re-upload, asks the catalogs of iTunes (Apple), Deezer and MusicBrainz for the real name, album and cover. Only the title, the artist and the length go out — nothing about you or your account. Off until you turn it on.",
      signIn: "Sign-in",
      signInText:
        "The sign-in key is kept in the system's secure storage (the Keychain on a Mac), not in files. Signing out erases it.",
    },
    app: {
      mini: "Mini player",
      miniOnMinimize: "Minimize to the mini player",
      miniOnMinimizeHint:
        "Minimize the window while a track is on — a small player appears over every window instead. Its “Back” button brings the big window back.",
      keys: "Keys",
      globalKeys: "Keys from anywhere",
      globalKeysHint:
        "Play and pause, tracks and the mini player — even when Cloudify is not in front. Turn it off if another app needs these keys.",
      allKeys: "All keyboard shortcuts",
      allKeysHint: "Space, arrows, letters — help for every key of the window.",
      showKeys: "Show",
      settingsKey: "This page",
      settingsKeyHint: "Opens from the account menu, the command line and with these keys.",
      reset: "Reset settings",
      resetHint:
        "Theme, light, sound, speed, the mix and everything on this page — as at the first start. Language, the diary, downloads and sign-in stay.",
      resetAsk: "Put every setting back as it was?",
      resetYes: "Reset",
      resetNo: "Don't",
      resetDone: "Settings are as at the first start",
    },
    about: {
      drawTitle: "How the window draws",
      drawText:
        "If the light or the window lags, send these lines — they show where the trouble is.",
      gpu: "Graphics card",
      fps: "Frames per second",
      fpsHidden: "The window is hidden — not counted",
      unknown: "won’t say",
      measuring: "Counting…",
      measureAgain: "Measure again",
      liteOn: "Light drawing is on",
      version: (version: string) => `Version ${version}`,
      versionUnknown: "Version unknown",
      openSource: "Open source",
      openSourceText:
        "Cloudify is written in the open: the code, the to-do list and everything that broke are on GitHub. MIT licence.",
      home: "Project page",
      issues: "Report a problem",
      license: "Licence",
      openFailed: "The browser did not open",
      thanks: "Thanks",
      thanksText:
        "The Unbounded and Manrope fonts (SIL Open Font License) ship inside the app. Lyrics come from LRCLIB, weather from Open-Meteo. The music and everything about it — SoundCloud.",
    },
  },
});
