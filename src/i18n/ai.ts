import type { AiReason, AiTask } from "@/api/ai";
import type { AiProvider } from "@/features/ai/providers";
import { area } from "@/i18n/area";
import { countIn } from "@/i18n/numbers";
import { enPlural, ruPlural } from "@/i18n/plural";

// «Нейросеть»: the optional AI layer by the person's own key or a local
// Ollama — its settings, «Подборка по словам», and «Распознать по звуку».

const ru = (n: number) => countIn("ru", n);
const en = (n: number) => countIn("en", n);
const money = (usd: number) => `$${usd < 0.01 && usd > 0 ? usd.toFixed(4) : usd.toFixed(2)}`;

export const ai = area({
  ru: {
    settings: {
      title: "Нейросеть",
      lead: "Своя нейросеть — по твоему ключу или Ollama прямо на этом компьютере. Она только разбирает слова и описывает треки, а что играть, решают обычные правила. Без неё всё работает как раньше.",
      /** The same on a phone: no AI of its own there. */
      leadPhone:
        "Своя нейросеть — по твоему ключу. Она только разбирает слова и описывает треки, а что играть, решают обычные правила. Без неё всё работает как раньше.",
      provider: "Кто отвечает",
      off: "Выключена",
      providers: {
        off: "Выключена",
        ollama: "Ollama",
        lmstudio: "LM Studio",
        llamacpp: "llama.cpp",
        gemini: "Gemini",
        openrouter: "OpenRouter",
        deepseek: "DeepSeek",
        mistral: "Mistral",
        groq: "Groq",
        moonshot: "Kimi",
        qwen: "Qwen",
        yandex: "YandexGPT",
        anthropic: "Claude",
        openai: "Свой адрес",
      } satisfies Record<AiProvider, string>,
      providerHints: {
        ollama:
          "Работает на этом компьютере и бесплатно. Поставь Ollama с ollama.com, а модель скачай прямо здесь, ниже.",
        lmstudio:
          "Бесплатно, на этом компьютере. Скачай в LM Studio модель (Qwen 3, Bonsai или любую другую) и включи сервер: Developer → Start server.",
        llamacpp:
          "Бесплатно, на этом компьютере: запусти llama-server с моделью. Для 1-битных Bonsai от PrismML нужна их сборка llama.cpp.",
        gemini: "Google. Ключ — на aistudio.google.com, у маленьких моделей есть бесплатный лимит.",
        openrouter:
          "Один ключ — модели всех компаний: Qwen, Kimi, Llama, GPT, Claude. Ключ — на openrouter.ai. Цены подставляются сами.",
        deepseek: "Дёшево. Ключ — на platform.deepseek.com.",
        mistral: "Ключ — на console.mistral.ai.",
        groq: "Отвечает очень быстро: Llama, Qwen, Kimi. Умеет слушать звук (Whisper). Ключ — на console.groq.com.",
        moonshot:
          "Kimi от Moonshot AI. Ключ — на platform.moonshot.ai. Kimi слишком большая для домашнего компьютера, поэтому только в облаке.",
        qwen: "Qwen в облаке Alibaba (Model Studio, международный). Маленькие Qwen 3 работают и бесплатно на этом компьютере — через Ollama или LM Studio.",
        yandex:
          "Работает из России без VPN. Нужны API-ключ сервисного аккаунта и ID каталога из Yandex Cloud (AI Studio). Платно, по токенам.",
        anthropic: "Claude по ключу из консоли Anthropic. Платно, по токенам.",
        openai:
          "Любой сервис, который понимает /chat/completions: OpenAI, свой сервер. Адрес впиши сам.",
      } satisfies Record<Exclude<AiProvider, "off">, string>,
      groupHere: "На этом компьютере — бесплатно",
      groupCloud: "В облаке — по твоему ключу",
      offHint:
        "Сейчас подборка, имена и тексты работают по правилам. Выбери, кто будет отвечать, — и появятся задачи ниже.",
      address: "Адрес",
      model: "Модель",
      modelHint: "Маленькой модели хватает: ответы короткие.",
      transcribeModel: "Модель для звука",
      key: "Ключ",
      keyOptional: "можно без ключа, если сервер свой",
      keyPlaceholder: "Вставь ключ",
      keySaved: "Ключ лежит в связке ключей системы. В приложении его не видно и в файлах его нет.",
      keyNone: "Ключа нет.",
      saveKey: "Сохранить ключ",
      deleteKey: "Удалить ключ",
      check: "Проверить",
      checking: "Проверяю…",
      checkOk: (model: string) => `Связь есть, модель «${model}» на месте.`,
      checkNoModel: (model: string) => `Связь есть, но модели «${model}» там нет.`,
      available: "Есть:",
      pickHint: "Нажми, чтобы выбрать.",
      folder: "ID каталога",
      folderHint:
        "Из консоли Yandex Cloud, строка вида b1g…: модели YandexGPT живут в этом каталоге.",
      pull: "Скачать модель",
      pullHint:
        "Скачается в Ollama и сразу станет выбранной. Для этих задач хватает Qwen 3 на 4B: это около 2,5 ГБ.",
      pulling: (model: string, percent: number | null) =>
        percent === null ? `Скачиваю «${model}»…` : `Скачиваю «${model}»: ${percent}%`,
      pulled: (model: string) => `«${model}» скачана и выбрана.`,
      pullFailed: (why: string) => `Не скачалась. ${why}`,
      sends: "Что уходит с устройства",
      sendsWhere: (host: string) => `Куда: ${host}`,
      staysHere: "Ничего не уходит: нейросеть работает на этом компьютере.",
      never:
        "Никогда не уходят: вход в SoundCloud, дневник, лайки, плейлисты и всё о тебе. Каждую задачу включаешь сам.",
      tasks: {
        words: {
          name: "Помощник и подборка по словам",
          sends:
            "То, что ты написал Помощнику или в поле «Подборка по словам», несколько последних реплик разговора и короткая справка: дата и время, что играет, названия твоих плейлистов, сколько у тебя лайков и твои частые жанры. Сами лайки и дневник не уходят: треки находит приложение.",
          when: "Когда нажмёшь Enter. Без разрешения слова разбирают простые правила.",
        },
        names: {
          name: "Настоящие имена",
          sends: "Название трека, как его загрузили, и имя того, кто загрузил.",
          when: "Для перезаливов, в названии которых правила что-то меняют или сомневаются, — по 20 за раз, каждый один раз. Уверенный ответ модели главнее правил.",
        },
        describe: {
          name: "Описание треков",
          sends: "Название, имя загрузившего, жанр, теги и описание со SoundCloud.",
          when: "Для свежих треков без прослушиваний среди кандидатов подборки — до 30 за раз.",
        },
        transcribe: {
          name: "Текст по звуку",
          sends: "Звук трека целиком.",
          when: "Только когда нажмёшь «Распознать по звуку» в «Тексте».",
        },
      } satisfies Record<AiTask, { name: string; sends: string; when: string }>,
      cantHear: (name: string) =>
        `${name} не умеет слушать звук: нужен Groq или OpenAI-совместимый сервис с моделью whisper.`,
      spending: "Расходы",
      loading: "Читаю настройки…",
      cap: "Лимит в месяц, $",
      spent: (cost: number, cap: number) => `Потрачено ≈ ${money(cost)} из ${money(cap)}`,
      usage: (requests: number, tokens: number) =>
        `${ru(requests)} ${ruPlural(requests, ["запрос", "запроса", "запросов"])} · ${ru(tokens)} ${ruPlural(tokens, ["токен", "токена", "токенов"])}`,
      capReached: "Лимит этого месяца исчерпан: до первого числа всё работает по правилам.",
      free: "Работает на этом компьютере — бесплатно, лимит не нужен.",
      pricesAuto:
        "Цены OpenRouter подставляются сами, когда нажмёшь «Проверить» или выберешь модель.",
      freeServer: "Цены нулевые — лимит не считается.",
      prices: "Цены сервиса, $",
      priceInput: "за 1 млн токенов вопроса",
      priceOutput: "за 1 млн токенов ответа",
      priceAudio: "за минуту звука",
      pricesHint:
        "Поставь цены своего сервиса — по ним считается лимит. Для своего сервера — нули.",
      kept: (n: number) =>
        `На этом компьютере ${ru(n)} ${ruPlural(n, ["ответ", "ответа", "ответов"])} нейросети.`,
      forget: "Забыть ответы",
      forgotten: "Забыл ответы нейросети",
      saveFailed: "Не получилось сохранить настройки нейросети.",
    },
    reasons: {
      off: "Нейросеть выключена.",
      consent: "Эта задача не разрешена в настройках нейросети.",
      "no-key": "Нет ключа.",
      folder: "Нет ID каталога Yandex Cloud.",
      keychain: "Система не дала прочитать ключ из связки ключей.",
      cap: "Лимит этого месяца исчерпан.",
      network: "Нейросеть не отвечает: проверь адрес и сеть.",
      key: "Сервис не принял ключ.",
      "rate-limited": "Сервис просит подождать.",
      api: "Сервис ответил ошибкой.",
      answer: "Ответ нейросети не подошёл.",
      unsupported: "Эта нейросеть так не умеет.",
      insecure: "Ключ не отправляется по http на чужой компьютер — нужен адрес с https.",
      address: "Это не похоже на адрес сервера.",
      storage: "Не получилось записать на этот компьютер.",
      "too-big": "Трек слишком длинный: сервис берёт до 25 МБ звука за раз.",
    } satisfies Record<AiReason, string>,
    words: {
      label: "Подборка по словам",
      placeholder: "Опиши словами: «что-то грустное под дождь»",
      hint: "Понимает простые слова. С нейросетью (Настройки → Нейросеть) — любые.",
      go: "Подобрать",
      thinking: "Думаю…",
      understood: (parts: string) => `Понял так: ${parts}`,
      byModel: "нейросеть",
      byRules: "по правилам",
      asUsual: "как обычно",
      notUnderstood: "Не понял. Попробуй «спокойное для чтения» или «бодрое для бега».",
      gathering: "Подборка ещё собирается — настройки уже стоят.",
      newer: "больше нового",
      familiar: "больше знакомого",
      /** The command line's row. */
      row: (text: string) => `Подборка: «${text}»`,
      rowAsk: "спрошу нейросеть, что ты имеешь в виду",
    },
    steer: {
      source: (name: string, amount: string) => `${name}: ${amount}`,
      amounts: { off: "выключены", less: "реже", usual: "как обычно", more: "чаще" },
      hideArtist: (name: string) => `без ${name} сегодня`,
      hideGenre: (genre: string) => `без жанра «${genre}» сегодня`,
      artistNotFound: (name: string) => `не нашёл артиста «${name}»`,
      trackNotFound: (name: string) => `не нашёл «${name}»`,
      nothingPlaying: "сейчас ничего не играет",
      noGenre: "у этого трека не указан жанр",
      like: (title: string) => `подборка по «${title}»`,
      more: (title: string) => `больше такого, как «${title}»`,
      less: (title: string) => `«${title}» — не то`,
      changed: (parts: string) => `Поменял: ${parts}`,
      nothing: "Ничего не поменялось",
      undo: "Вернуть",
      resetAsk:
        "Сбросить подборку? Нажатия, ползунки, настройки и «без … сегодня» вернутся к началу. Дневник останется.",
      resetYes: "Сбросить",
      resetDone: "Подборка сброшена — начинаем заново",
      undone: "Вернул как было",
      label: "Сказать подборке",
      placeholder: "Скажи, что поменять: «давай новенькое», «без этого артиста»",
      hint: "Пиши как человеку: «поспокойнее», «похожее на …», «поменьше лайков», «сбрось подборку».",
      needsModel: "Это поймёт нейросеть — подключи её в настройках.",
      connect: "Подключить",
      go: "Поменять",
      hiddenArtist: (name: string) => `Без ${name} сегодня`,
      hiddenGenre: (genre: string) => `Без жанра «${genre}» сегодня`,
      showAgain: (name: string) => `Вернуть ${name} в подборку`,
    },
    byEar: {
      button: "Распознать по звуку",
      again: "Распознать заново",
      working: "Слушаю трек… Это может занять минуту.",
      sends: (host: string) => `Уйдёт только звук этого трека — в ${host}.`,
      mark: "Распознано машиной по звуку — в словах могут быть ошибки.",
      howOn:
        "Слова можно распознать по звуку нейросетью — OpenAI-совместимым сервисом с моделью whisper. Включается в Настройках → Нейросеть.",
      allow: "Разреши «Текст по звуку» в Настройках → Нейросеть — и здесь появится кнопка.",
      failed: (why: string) => `Не вышло. ${why}`,
      empty: "Слов не услышал — похоже, в треке их нет.",
    },
  },
  en: {
    settings: {
      title: "AI",
      lead: "Your own AI — with your key, or Ollama right on this computer. It only reads words and describes tracks; what plays is still decided by the usual rules. Without it everything works as before.",
      /** The same on a phone: no AI of its own there. */
      leadPhone:
        "Your own AI, with your key. It only reads words and describes tracks; what plays is still decided by the usual rules. Without it everything works as before.",
      provider: "Who answers",
      off: "Off",
      providers: {
        off: "Off",
        ollama: "Ollama",
        lmstudio: "LM Studio",
        llamacpp: "llama.cpp",
        gemini: "Gemini",
        openrouter: "OpenRouter",
        deepseek: "DeepSeek",
        mistral: "Mistral",
        groq: "Groq",
        moonshot: "Kimi",
        qwen: "Qwen",
        yandex: "YandexGPT",
        anthropic: "Claude",
        openai: "Custom address",
      } satisfies Record<AiProvider, string>,
      providerHints: {
        ollama:
          "Runs on this computer for free. Install Ollama from ollama.com, then download a model right here, below.",
        lmstudio:
          "Free, on this computer. Download a model in LM Studio (Qwen 3, Bonsai or any other) and start the server: Developer → Start server.",
        llamacpp:
          "Free, on this computer: start llama-server with a model. PrismML's 1-bit Bonsai models need their own llama.cpp build.",
        gemini: "Google. Get a key at aistudio.google.com; small models have a free quota.",
        openrouter:
          "One key, every company's models: Qwen, Kimi, Llama, GPT, Claude. Get a key at openrouter.ai. Prices fill in by themselves.",
        deepseek: "Cheap. Get a key at platform.deepseek.com.",
        mistral: "Get a key at console.mistral.ai.",
        groq: "Answers very fast: Llama, Qwen, Kimi. Can listen to audio (Whisper). Get a key at console.groq.com.",
        moonshot:
          "Kimi by Moonshot AI. Get a key at platform.moonshot.ai. Kimi is too big for a home computer, so it's cloud only.",
        qwen: "Qwen in Alibaba Cloud (Model Studio, international). Small Qwen 3 models also run free on this computer, through Ollama or LM Studio.",
        yandex:
          "Works from Russia without a VPN. You need a service account's API key and a folder ID from Yandex Cloud (AI Studio). Paid, by tokens.",
        anthropic: "Claude with a key from the Anthropic console. Paid, by tokens.",
        openai:
          "Any service that speaks /chat/completions: OpenAI, your own server. Type the address yourself.",
      } satisfies Record<Exclude<AiProvider, "off">, string>,
      groupHere: "On this computer — free",
      groupCloud: "In the cloud — with your key",
      offHint:
        "Right now the mix, names and lyrics work by rules. Pick who answers and the tasks below appear.",
      address: "Address",
      model: "Model",
      modelHint: "A small model is enough: the answers are short.",
      transcribeModel: "Audio model",
      key: "Key",
      keyOptional: "optional if the server is your own",
      keyPlaceholder: "Paste the key",
      keySaved: "The key is in the system keychain. The app never shows it and no file holds it.",
      keyNone: "No key.",
      saveKey: "Save key",
      deleteKey: "Delete key",
      check: "Check",
      checking: "Checking…",
      checkOk: (model: string) => `Connected, and the model “${model}” is there.`,
      checkNoModel: (model: string) => `Connected, but there's no model “${model}”.`,
      available: "Available:",
      pickHint: "Click one to pick it.",
      folder: "Folder ID",
      folderHint:
        "From the Yandex Cloud console, like b1g…: the YandexGPT models live in this folder.",
      pull: "Download a model",
      pullHint:
        "It goes into Ollama and is picked right away. Qwen 3 4B is enough for these jobs: about 2.5 GB.",
      pulling: (model: string, percent: number | null) =>
        percent === null ? `Downloading “${model}”…` : `Downloading “${model}”: ${percent}%`,
      pulled: (model: string) => `“${model}” is downloaded and picked.`,
      pullFailed: (why: string) => `Didn't download. ${why}`,
      sends: "What leaves this device",
      sendsWhere: (host: string) => `Where to: ${host}`,
      staysHere: "Nothing leaves: the AI runs on this computer.",
      never:
        "Never sent: your SoundCloud sign-in, diary, likes, playlists or anything about you. You switch on each task yourself.",
      tasks: {
        words: {
          name: "Assistant and mix from words",
          sends:
            "What you wrote to the Assistant or in the “Mix from words” field, the last few turns of the conversation and a short note: the date and time, what plays, the names of your playlists, how many likes you have and the genres you play most. Your likes and diary themselves never leave: the app finds the tracks.",
          when: "When you press Enter. Without permission simple rules read the words.",
        },
        names: {
          name: "Real names",
          sends: "The track's title as uploaded and the uploader's name.",
          when: "For re-uploads whose titles the rules change or doubt — 20 at a time, each once. A sure answer from the model beats the rules.",
        },
        describe: {
          name: "Track descriptions",
          sends: "The title, uploader name, genre, tags and description from SoundCloud.",
          when: "For fresh tracks with no plays among the mix's candidates — up to 30 at a time.",
        },
        transcribe: {
          name: "Lyrics by ear",
          sends: "The track's whole audio.",
          when: "Only when you press “Recognize by ear” in Lyrics.",
        },
      } satisfies Record<AiTask, { name: string; sends: string; when: string }>,
      cantHear: (name: string) =>
        `${name} can't listen to audio: you need Groq or an OpenAI-compatible service with a whisper model.`,
      spending: "Spending",
      loading: "Reading the settings…",
      cap: "Monthly limit, $",
      spent: (cost: number, cap: number) => `Spent ≈ ${money(cost)} of ${money(cap)}`,
      usage: (requests: number, tokens: number) =>
        `${en(requests)} ${enPlural(requests, ["request", "requests"])} · ${en(tokens)} ${enPlural(tokens, ["token", "tokens"])}`,
      capReached: "This month's limit is used up: until the 1st everything works by rules.",
      free: "Runs on this computer — free, no limit needed.",
      pricesAuto:
        "OpenRouter's prices fill in by themselves when you press “Check” or pick a model.",
      freeServer: "Prices are zero — no limit is counted.",
      prices: "Service prices, $",
      priceInput: "per 1M prompt tokens",
      priceOutput: "per 1M answer tokens",
      priceAudio: "per minute of audio",
      pricesHint:
        "Set your service's prices — the limit is counted by them. Zeros for your own server.",
      kept: (n: number) =>
        `${en(n)} AI ${enPlural(n, ["answer", "answers"])} kept on this computer.`,
      forget: "Forget answers",
      forgotten: "Forgot the AI's answers",
      saveFailed: "Couldn't save the AI settings.",
    },
    reasons: {
      off: "The AI is off.",
      consent: "This task isn't allowed in the AI settings.",
      "no-key": "There's no key.",
      folder: "There's no Yandex Cloud folder ID.",
      keychain: "The system wouldn't let the app read the key from the keychain.",
      cap: "This month's limit is used up.",
      network: "The AI doesn't answer: check the address and the connection.",
      key: "The service didn't accept the key.",
      "rate-limited": "The service asks you to wait.",
      api: "The service answered with an error.",
      answer: "The AI's answer didn't fit.",
      unsupported: "This AI can't do that.",
      insecure: "A key never goes over http to another computer — use an https address.",
      address: "That doesn't look like a server address.",
      storage: "Couldn't write to this computer.",
      "too-big": "The track is too long: the service takes up to 25 MB of audio at once.",
    } satisfies Record<AiReason, string>,
    words: {
      label: "Mix from words",
      placeholder: "Describe it: “something sad for a rainy day”",
      hint: "Understands simple words. With an AI (Settings → AI) — anything.",
      go: "Pick",
      thinking: "Thinking…",
      understood: (parts: string) => `Got it: ${parts}`,
      byModel: "AI",
      byRules: "by rules",
      asUsual: "as usual",
      notUnderstood: "Didn't get that. Try “calm for reading” or “upbeat for running”.",
      gathering: "The mix is still gathering — the settings are already set.",
      newer: "more new",
      familiar: "more familiar",
      row: (text: string) => `Mix: “${text}”`,
      rowAsk: "I'll ask the AI what you mean",
    },
    steer: {
      source: (name: string, amount: string) => `${name}: ${amount}`,
      amounts: { off: "off", less: "less often", usual: "as usual", more: "more often" },
      hideArtist: (name: string) => `no ${name} today`,
      hideGenre: (genre: string) => `no “${genre}” today`,
      artistNotFound: (name: string) => `couldn’t find the artist “${name}”`,
      trackNotFound: (name: string) => `couldn’t find “${name}”`,
      nothingPlaying: "nothing is playing",
      noGenre: "this track has no genre",
      like: (title: string) => `mix from “${title}”`,
      more: (title: string) => `more like “${title}”`,
      less: (title: string) => `“${title}” — not this`,
      changed: (parts: string) => `Changed: ${parts}`,
      nothing: "Nothing changed",
      undo: "Undo",
      resetAsk:
        "Reset the mix? Presses, sliders, settings and “not today” go back to the start. The diary stays.",
      resetYes: "Reset",
      resetDone: "The mix is reset — starting over",
      undone: "Put back as it was",
      label: "Tell the mix",
      placeholder: "Say what to change: “something new”, “not this artist”",
      hint: "Write it like you would to a friend: “calmer”, “like …”, “fewer likes”, “reset the mix”.",
      needsModel: "An AI would understand this — connect one in Settings.",
      connect: "Connect",
      go: "Change",
      hiddenArtist: (name: string) => `No ${name} today`,
      hiddenGenre: (genre: string) => `No “${genre}” today`,
      showAgain: (name: string) => `Let ${name} back into the mix`,
    },
    byEar: {
      button: "Recognize by ear",
      again: "Recognize again",
      working: "Listening to the track… This can take a minute.",
      sends: (host: string) => `Only this track's audio goes out — to ${host}.`,
      mark: "Recognized by a machine from the audio — the words may have mistakes.",
      howOn:
        "Lyrics can be recognized from the audio by an AI — an OpenAI-compatible service with a whisper model. Turn it on in Settings → AI.",
      allow: "Allow “Lyrics by ear” in Settings → AI and a button appears here.",
      failed: (why: string) => `Didn't work. ${why}`,
      empty: "Heard no words — the track seems to have none.",
    },
  },
});
