import type { AiKind, AiReason, AiTask } from "@/api/ai";
import { area } from "@/i18n/area";
import { countIn } from "@/i18n/numbers";
import { enPlural, ruPlural } from "@/i18n/plural";

// «Нейросеть»: the optional AI layer by the person's own key or a local
// Ollama — its settings, «Подборка по словам», and «Распознать по звуку».

const ru = (n: number) => countIn("ru", n);
const en = (n: number) => countIn("en", n);
const money = (usd: number) => `$${usd < 0.01 && usd > 0 ? usd.toFixed(4) : usd.toFixed(2)}`;

const RU_KINDS: Record<AiKind, string> = {
  ollama: "Ollama",
  openai: "OpenAI-совместимая",
  anthropic: "Anthropic",
};
const EN_KINDS: Record<AiKind, string> = {
  ollama: "Ollama",
  openai: "OpenAI-compatible",
  anthropic: "Anthropic",
};

export const ai = area({
  ru: {
    settings: {
      title: "Нейросеть",
      lead: "Своя нейросеть — по твоему ключу или Ollama прямо на этом компьютере. Она только разбирает слова и описывает треки, а что играть, решают обычные правила. Без неё всё работает как раньше.",
      provider: "Кто отвечает",
      off: "Выключена",
      kinds: RU_KINDS,
      kindHints: {
        ollama:
          "Работает на этом компьютере и бесплатно. Поставь Ollama (ollama.com) и скачай модель, например «ollama pull llama3.2».",
        openai:
          "OpenAI, OpenRouter, Groq, LM Studio — любой сервис, который понимает /chat/completions.",
        anthropic: "Claude по ключу из консоли Anthropic. Платно, по токенам.",
      } satisfies Record<AiKind, string>,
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
      sends: "Что уходит с устройства",
      sendsWhere: (host: string) => `Куда: ${host}`,
      staysHere: "Ничего не уходит: нейросеть работает на этом компьютере.",
      never:
        "Никогда не уходят: вход в SoundCloud, дневник, лайки, плейлисты и всё о тебе. Каждую задачу включаешь сам.",
      tasks: {
        words: {
          name: "Подборка по словам",
          sends: "Только то, что ты написал в поле «Подборка по словам».",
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
      cantHear: (kind: AiKind) =>
        `${RU_KINDS[kind]} не умеет слушать звук: нужен OpenAI-совместимый сервис с моделью whisper.`,
      spending: "Расходы",
      loading: "Читаю настройки…",
      cap: "Лимит в месяц, $",
      spent: (cost: number, cap: number) => `Потрачено ≈ ${money(cost)} из ${money(cap)}`,
      usage: (requests: number, tokens: number) =>
        `${ru(requests)} ${ruPlural(requests, ["запрос", "запроса", "запросов"])} · ${ru(tokens)} ${ruPlural(tokens, ["токен", "токена", "токенов"])}`,
      capReached: "Лимит этого месяца исчерпан: до первого числа всё работает по правилам.",
      free: "Ollama бесплатна — лимит не нужен.",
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
      provider: "Who answers",
      off: "Off",
      kinds: EN_KINDS,
      kindHints: {
        ollama:
          "Runs on this computer for free. Install Ollama (ollama.com) and pull a model, for example “ollama pull llama3.2”.",
        openai: "OpenAI, OpenRouter, Groq, LM Studio — any service that speaks /chat/completions.",
        anthropic: "Claude with a key from the Anthropic console. Paid, per token.",
      } satisfies Record<AiKind, string>,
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
      sends: "What leaves this device",
      sendsWhere: (host: string) => `Where to: ${host}`,
      staysHere: "Nothing leaves: the AI runs on this computer.",
      never:
        "Never sent: your SoundCloud sign-in, diary, likes, playlists or anything about you. You switch on each task yourself.",
      tasks: {
        words: {
          name: "Mix from words",
          sends: "Only what you typed in the “Mix from words” field.",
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
      cantHear: (kind: AiKind) =>
        `${EN_KINDS[kind]} can't listen to audio: you need an OpenAI-compatible service with a whisper model.`,
      spending: "Spending",
      loading: "Reading the settings…",
      cap: "Monthly limit, $",
      spent: (cost: number, cap: number) => `Spent ≈ ${money(cost)} of ${money(cap)}`,
      usage: (requests: number, tokens: number) =>
        `${en(requests)} ${enPlural(requests, ["request", "requests"])} · ${en(tokens)} ${enPlural(tokens, ["token", "tokens"])}`,
      capReached: "This month's limit is used up: until the 1st everything works by rules.",
      free: "Ollama is free — no limit needed.",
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
