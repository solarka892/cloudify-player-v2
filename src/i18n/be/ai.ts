import type { AiReason, AiTask } from "@/api/ai";
import type { AiProvider } from "@/features/ai/providers";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

const be = (n: number) => countIn("be", n);

const money = (usd: number) => `$${usd < 0.01 && usd > 0 ? usd.toFixed(4) : usd.toFixed(2)}`;

export const ai: Words["ai"] = {
  settings: {
    title: "Нейрасетка",
    lead: "Свая нейрасетка — па тваім ключы або Ollama прама на гэтым камп'ютары. Яна толькі разбірае словы і апісвае трэкі, а што граць, вырашаюць звычайныя правілы. Без яе ўсё працуе як раней.",
    provider: "Хто адказвае",
    off: "Выключаная",
    providers: {
      off: "Выключаная",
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
      openai: "Свой адрас",
    } satisfies Record<AiProvider, string>,
    providerHints: {
      ollama:
        "Працуе на гэтым камп'ютары і бясплатна. Пастаў Ollama з ollama.com, а мадэль спампуй проста тут, ніжэй.",
      lmstudio:
        "Бясплатна, на гэтым камп'ютары. Спампуй у LM Studio мадэль (Qwen 3, Bonsai ці любую іншую) і ўключы сервер: Developer → Start server.",
      llamacpp:
        "Бясплатна, на гэтым камп'ютары: запусці llama-server з мадэллю. Для 1-бітных Bonsai ад PrismML патрэбная іх зборка llama.cpp.",
      gemini: "Google. Ключ — на aistudio.google.com, у маленькіх мадэляў ёсць бясплатны ліміт.",
      openrouter:
        "Адзін ключ — мадэлі ўсіх кампаній: Qwen, Kimi, Llama, GPT, Claude. Ключ — на openrouter.ai. Цэны падстаўляюцца самі.",
      deepseek: "Танна. Ключ — на platform.deepseek.com.",
      mistral: "Ключ — на console.mistral.ai.",
      groq: "Адказвае вельмі хутка: Llama, Qwen, Kimi. Умее слухаць гук (Whisper). Ключ — на console.groq.com.",
      moonshot:
        "Kimi ад Moonshot AI. Ключ — на platform.moonshot.ai. Kimi занадта вялікая для хатняга камп'ютара, таму толькі ў воблаку.",
      qwen: "Qwen у воблаку Alibaba (Model Studio, міжнародны). Маленькія Qwen 3 працуюць і бясплатна на гэтым камп'ютары — праз Ollama ці LM Studio.",
      yandex:
        "Працуе з Расіі без VPN. Патрэбныя API-ключ сэрвіснага акаўнта і ID каталога з Yandex Cloud (AI Studio). Платна, па токенах.",
      anthropic: "Claude па ключы з кансолі Anthropic. Платна, па токенах.",
      openai: "Любы сэрвіс, які разумее /chat/completions: OpenAI, свой сервер. Адрас упішы сам.",
    } satisfies Record<Exclude<AiProvider, "off">, string>,
    groupHere: "На гэтым камп'ютары — бясплатна",
    groupCloud: "У воблаку — па тваім ключы",
    offHint:
      "Зараз падборка, імёны і тэксты працуюць па правілах. Выберы, хто будзе адказваць, — і з'явяцца задачы ніжэй.",
    address: "Адрас",
    model: "Мадэль",
    modelHint: "Маленькай мадэлі хапае: адказы кароткія.",
    transcribeModel: "Мадэль для гуку",
    key: "Ключ",
    keyOptional: "можна без ключа, калі сервер свой",
    keyPlaceholder: "Устаў ключ",
    keySaved: "Ключ ляжыць у звязцы ключоў сістэмы. У праграме яго не відаць і ў файлах яго няма.",
    keyNone: "Ключа няма.",
    saveKey: "Захаваць ключ",
    deleteKey: "Выдаліць ключ",
    check: "Праверыць",
    checking: "Правяраю…",
    checkOk: (model: string) => `Сувязь ёсць, мадэль «${model}» на месцы.`,
    checkNoModel: (model: string) => `Сувязь ёсць, але мадэлі «${model}» там няма.`,
    available: "Ёсць:",
    pickHint: "Націсні, каб выбраць.",
    folder: "ID каталога",
    folderHint:
      "З кансолі Yandex Cloud, радок выгляду b1g…: мадэлі YandexGPT жывуць у гэтым каталогу.",
    pull: "Спампаваць мадэль",
    pullHint:
      "Спампуецца ў Ollama і адразу стане выбранай. Для гэтых задач хапае Qwen 3 на 4B: гэта каля 2,5 ГБ.",
    pulling: (model: string, percent: number | null) =>
      percent === null ? `Спампоўваю «${model}»…` : `Спампоўваю «${model}»: ${percent}%`,
    pulled: (model: string) => `«${model}» спампаваная і выбраная.`,
    pullFailed: (why: string) => `Не спампавалася. ${why}`,
    sends: "Што сыходзіць з прылады",
    sendsWhere: (host: string) => `Куды: ${host}`,
    staysHere: "Нічога не сыходзіць: нейрасетка працуе на гэтым камп'ютары.",
    never:
      "Ніколі не сыходзяць: уваход у SoundCloud, дзённік, лайкі, плэйлісты і ўсё пра цябе. Кожную задачу ўключаеш сам.",
    tasks: {
      words: {
        name: "Падборка па словах",
        sends: "Толькі тое, што ты напісаў у полі «Падборка па словах».",
        when: "Калі націснеш Enter. Без дазволу словы разбіраюць простыя правілы.",
      },
      names: {
        name: "Сапраўдныя імёны",
        sends: "Назва трэка, як яго загрузілі, і імя таго, хто загрузіў.",
        when: "Для перазаліваў, у назве якіх правілы нешта мяняюць або сумняюцца, — па 20 за раз, кожны адзін раз. Упэўнены адказ мадэлі галоўнейшы за правілы.",
      },
      describe: {
        name: "Апісанне трэкаў",
        sends: "Назва, імя таго, хто загрузіў, жанр, тэгі і апісанне з SoundCloud.",
        when: "Для свежых трэкаў без праслухоўванняў сярод кандыдатаў падборкі — да 30 за раз.",
      },
      transcribe: {
        name: "Тэкст па гуку",
        sends: "Гук трэка цалкам.",
        when: "Толькі калі націснеш «Распазнаць па гуку» ў «Тэксце».",
      },
    } satisfies Record<AiTask, { name: string; sends: string; when: string }>,
    cantHear: (name: string) =>
      `${name} не ўмее слухаць гук: патрэбны Groq ці OpenAI-сумяшчальны сэрвіс з мадэллю whisper.`,
    spending: "Выдаткі",
    loading: "Чытаю налады…",
    cap: "Ліміт на месяц, $",
    spent: (cost: number, cap: number) => `Выдаткавана ≈ ${money(cost)} з ${money(cap)}`,
    usage: (requests: number, tokens: number) =>
      `${be(requests)} ${ruPlural(requests, ["запыт", "запыты", "запытаў"])} · ${be(tokens)} ${ruPlural(tokens, ["токен", "токены", "токенаў"])}`,
    capReached: "Ліміт гэтага месяца вычарпаны: да першага чысла ўсё працуе па правілах.",
    free: "Працуе на гэтым камп'ютары — бясплатна, ліміт не патрэбны.",
    pricesAuto: "Цэны OpenRouter падстаўляюцца самі, калі націснеш «Праверыць» ці выбераш мадэль.",
    freeServer: "Цэны нулявыя — ліміт не лічыцца.",
    prices: "Цэны сэрвісу, $",
    priceInput: "за 1 млн токенаў пытання",
    priceOutput: "за 1 млн токенаў адказу",
    priceAudio: "за хвіліну гуку",
    pricesHint: "Пастаў цэны свайго сэрвісу — па іх лічыцца ліміт. Для свайго сервера — нулі.",
    kept: (n: number) =>
      `На гэтым камп'ютары ${be(n)} ${ruPlural(n, ["адказ", "адказы", "адказаў"])} нейрасеткі.`,
    forget: "Забыць адказы",
    forgotten: "Забыў адказы нейрасеткі",
    saveFailed: "Не атрымалася захаваць налады нейрасеткі.",
  },
  reasons: {
    off: "Нейрасетка выключаная.",
    consent: "Гэтая задача не дазволеная ў наладах нейрасеткі.",
    "no-key": "Няма ключа.",
    folder: "Няма ID каталога Yandex Cloud.",
    keychain: "Сістэма не дала прачытаць ключ са звязкі ключоў.",
    cap: "Ліміт гэтага месяца вычарпаны.",
    network: "Нейрасетка не адказвае: правер адрас і сетку.",
    key: "Сэрвіс не прыняў ключ.",
    "rate-limited": "Сэрвіс просіць пачакаць.",
    api: "Сэрвіс адказаў памылкай.",
    answer: "Адказ нейрасеткі не падышоў.",
    unsupported: "Гэтая нейрасетка так не ўмее.",
    insecure: "Ключ не адпраўляецца па http на чужы камп'ютар — патрэбны адрас з https.",
    address: "Гэта не падобна на адрас сервера.",
    storage: "Не атрымалася запісаць на гэты камп'ютар.",
    "too-big": "Трэк занадта доўгі: сэрвіс бярэ да 25 МБ гуку за раз.",
  } satisfies Record<AiReason, string>,
  words: {
    label: "Падборка па словах",
    placeholder: "Апішы словамі: «нешта сумнае пад дождж»",
    hint: "Разумее простыя словы. З нейрасеткай (Налады → Нейрасетка) — любыя.",
    go: "Падабраць",
    thinking: "Думаю…",
    understood: (parts: string) => `Зразумеў так: ${parts}`,
    byModel: "нейрасетка",
    byRules: "па правілах",
    asUsual: "як звычайна",
    notUnderstood: "Не зразумеў. Паспрабуй «спакойнае для чытання» або «бадзёрае для бегу».",
    gathering: "Падборка яшчэ збіраецца — налады ўжо стаяць.",
    newer: "больш новага",
    familiar: "больш знаёмага",
    row: (text: string) => `Падборка: «${text}»`,
    rowAsk: "спытаю ў нейрасеткі, што ты маеш на ўвазе",
  },
  byEar: {
    button: "Распазнаць па гуку",
    again: "Распазнаць нанова",
    working: "Слухаю трэк… Гэта можа заняць хвіліну.",
    sends: (host: string) => `Сыдзе толькі гук гэтага трэка — у ${host}.`,
    mark: "Распазнана машынай па гуку — у словах могуць быць памылкі.",
    howOn:
      "Словы можна распазнаць па гуку нейрасеткай — OpenAI-сумяшчальным сэрвісам з мадэллю whisper. Уключаецца ў Наладах → Нейрасетка.",
    allow: "Дазволь «Тэкст па гуку» ў Наладах → Нейрасетка — і тут з'явіцца кнопка.",
    failed: (why: string) => `Не атрымалася. ${why}`,
    empty: "Слоў не пачуў — падобна, у трэку іх няма.",
  },
};
