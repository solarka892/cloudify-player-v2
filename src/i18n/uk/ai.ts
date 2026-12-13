import type { AiReason, AiTask } from "@/api/ai";
import type { AiProvider } from "@/features/ai/providers";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

const uk = (n: number) => countIn("uk", n);

const money = (usd: number) => `$${usd < 0.01 && usd > 0 ? usd.toFixed(4) : usd.toFixed(2)}`;

export const ai: Words["ai"] = {
  settings: {
    title: "Нейромережа",
    lead: "Своя нейромережа — за твоїм ключем або Ollama просто на цьому комп'ютері. Вона лише розбирає слова й описує треки, а що грати, вирішують звичайні правила. Без неї все працює як раніше.",
    leadPhone:
      "Своя нейромережа — за твоїм ключем. Вона лише розбирає слова й описує треки, а що грати, вирішують звичайні правила. Без неї все працює як раніше.",
    provider: "Хто відповідає",
    off: "Вимкнена",
    providers: {
      off: "Вимкнена",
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
      openai: "Своя адреса",
    } satisfies Record<AiProvider, string>,
    providerHints: {
      ollama:
        "Працює на цьому комп'ютері й безкоштовно. Постав Ollama з ollama.com, а модель завантаж просто тут, нижче.",
      lmstudio:
        "Безкоштовно, на цьому комп'ютері. Завантаж у LM Studio модель (Qwen 3, Bonsai чи будь-яку іншу) і ввімкни сервер: Developer → Start server.",
      llamacpp:
        "Безкоштовно, на цьому комп'ютері: запусти llama-server з моделлю. Для 1-бітних Bonsai від PrismML потрібна їхня збірка llama.cpp.",
      gemini: "Google. Ключ — на aistudio.google.com, у маленьких моделей є безкоштовний ліміт.",
      openrouter:
        "Один ключ — моделі всіх компаній: Qwen, Kimi, Llama, GPT, Claude. Ключ — на openrouter.ai. Ціни підставляються самі.",
      deepseek: "Дешево. Ключ — на platform.deepseek.com.",
      mistral: "Ключ — на console.mistral.ai.",
      groq: "Відповідає дуже швидко: Llama, Qwen, Kimi. Уміє слухати звук (Whisper). Ключ — на console.groq.com.",
      moonshot:
        "Kimi від Moonshot AI. Ключ — на platform.moonshot.ai. Kimi завелика для домашнього комп'ютера, тому лише в хмарі.",
      qwen: "Qwen у хмарі Alibaba (Model Studio, міжнародний). Маленькі Qwen 3 працюють і безкоштовно на цьому комп'ютері — через Ollama чи LM Studio.",
      yandex:
        "Працює з Росії без VPN. Потрібні API-ключ сервісного акаунта й ID каталогу з Yandex Cloud (AI Studio). Платно, за токенами.",
      anthropic: "Claude за ключем із консолі Anthropic. Платно, за токенами.",
      openai:
        "Будь-який сервіс, що розуміє /chat/completions: OpenAI, свій сервер. Адресу впиши сам.",
    } satisfies Record<Exclude<AiProvider, "off">, string>,
    groupHere: "На цьому комп'ютері — безкоштовно",
    groupCloud: "У хмарі — за твоїм ключем",
    offHint:
      "Зараз добірка, імена й тексти працюють за правилами. Вибери, хто відповідатиме, — і з'являться завдання нижче.",
    address: "Адреса",
    model: "Модель",
    modelHint: "Маленької моделі вистачає: відповіді короткі.",
    transcribeModel: "Модель для звуку",
    key: "Ключ",
    keyOptional: "можна без ключа, якщо сервер свій",
    keyPlaceholder: "Встав ключ",
    keySaved:
      "Ключ лежить у в'язці ключів системи. У застосунку його не видно, і у файлах його немає.",
    keyNone: "Ключа немає.",
    saveKey: "Зберегти ключ",
    deleteKey: "Видалити ключ",
    check: "Перевірити",
    checking: "Перевіряю…",
    checkOk: (model: string) => `Зв'язок є, модель «${model}» на місці.`,
    checkNoModel: (model: string) => `Зв'язок є, але моделі «${model}» там немає.`,
    available: "Є:",
    pickHint: "Натисни, щоб вибрати.",
    folder: "ID каталогу",
    folderHint:
      "З консолі Yandex Cloud, рядок вигляду b1g…: моделі YandexGPT живуть у цьому каталозі.",
    pull: "Завантажити модель",
    pullHint:
      "Завантажиться в Ollama й одразу стане вибраною. Для цих задач вистачає Qwen 3 на 4B: це близько 2,5 ГБ.",
    pulling: (model: string, percent: number | null) =>
      percent === null ? `Завантажую «${model}»…` : `Завантажую «${model}»: ${percent}%`,
    pulled: (model: string) => `«${model}» завантажена й вибрана.`,
    pullFailed: (why: string) => `Не завантажилася. ${why}`,
    sends: "Що йде з пристрою",
    sendsWhere: (host: string) => `Куди: ${host}`,
    staysHere: "Нічого не йде: нейромережа працює на цьому комп'ютері.",
    never:
      "Ніколи не йдуть: вхід у SoundCloud, щоденник, лайки, плейлисти та все про тебе. Кожне завдання вмикаєш сам.",
    tasks: {
      words: {
        name: "Помічник і добірка за словами",
        sends:
          "Те, що ти написав Помічнику або в полі «Добірка за словами», кілька останніх реплік розмови й коротка довідка: дата й час, що грає, назви твоїх плейлистів, скільки в тебе лайків і твої часті жанри. Самі лайки й щоденник не йдуть: треки знаходить застосунок.",
        when: "Коли натиснеш Enter. Без дозволу слова розбирають прості правила.",
      },
      names: {
        name: "Справжні імена",
        sends: "Назва треку, як його завантажили, та ім'я того, хто завантажив.",
        when: "Для повторних завантажень, у назві яких правила щось змінюють або сумніваються, — по 20 за раз, кожне один раз. Упевнена відповідь моделі головніша за правила.",
      },
      describe: {
        name: "Опис треків",
        sends: "Назва, ім'я того, хто завантажив, жанр, теги й опис із SoundCloud.",
        when: "Для свіжих треків без прослуховувань серед кандидатів добірки — до 30 за раз.",
      },
      transcribe: {
        name: "Текст за звуком",
        sends: "Звук треку цілком.",
        when: "Лише коли натиснеш «Розпізнати за звуком» у «Тексті».",
      },
    } satisfies Record<AiTask, { name: string; sends: string; when: string }>,
    cantHear: (name: string) =>
      `${name} не вміє слухати звук: потрібен Groq чи OpenAI-сумісний сервіс із моделлю whisper.`,
    spending: "Витрати",
    loading: "Читаю налаштування…",
    cap: "Ліміт на місяць, $",
    spent: (cost: number, cap: number) => `Витрачено ≈ ${money(cost)} із ${money(cap)}`,
    usage: (requests: number, tokens: number) =>
      `${uk(requests)} ${ruPlural(requests, ["запит", "запити", "запитів"])} · ${uk(tokens)} ${ruPlural(tokens, ["токен", "токени", "токенів"])}`,
    capReached: "Ліміт цього місяця вичерпано: до першого числа все працює за правилами.",
    free: "Працює на цьому комп'ютері — безкоштовно, ліміт не потрібен.",
    pricesAuto:
      "Ціни OpenRouter підставляються самі, коли натиснеш «Перевірити» чи вибереш модель.",
    freeServer: "Ціни нульові — ліміт не рахується.",
    prices: "Ціни сервісу, $",
    priceInput: "за 1 млн токенів запитання",
    priceOutput: "за 1 млн токенів відповіді",
    priceAudio: "за хвилину звуку",
    pricesHint: "Постав ціни свого сервісу — за ними рахується ліміт. Для свого сервера — нулі.",
    kept: (n: number) =>
      `На цьому комп'ютері ${uk(n)} ${ruPlural(n, ["відповідь", "відповіді", "відповідей"])} нейромережі.`,
    forget: "Забути відповіді",
    forgotten: "Забув відповіді нейромережі",
    saveFailed: "Не вдалося зберегти налаштування нейромережі.",
  },
  reasons: {
    off: "Нейромережу вимкнено.",
    consent: "Це завдання не дозволено в налаштуваннях нейромережі.",
    "no-key": "Немає ключа.",
    folder: "Немає ID каталогу Yandex Cloud.",
    keychain: "Система не дала прочитати ключ із в'язки ключів.",
    cap: "Ліміт цього місяця вичерпано.",
    network: "Нейромережа не відповідає: перевір адресу й мережу.",
    key: "Сервіс не прийняв ключ.",
    "rate-limited": "Сервіс просить зачекати.",
    api: "Сервіс відповів помилкою.",
    answer: "Відповідь нейромережі не підійшла.",
    unsupported: "Ця нейромережа так не вміє.",
    insecure: "Ключ не надсилається через http на чужий комп'ютер — потрібна адреса з https.",
    address: "Це не схоже на адресу сервера.",
    storage: "Не вдалося записати на цей комп'ютер.",
    "too-big": "Трек задовгий: сервіс бере до 25 МБ звуку за раз.",
  } satisfies Record<AiReason, string>,
  words: {
    label: "Добірка за словами",
    placeholder: "Опиши словами: «щось сумне під дощ»",
    hint: "Розуміє прості слова. З нейромережею (Налаштування → Нейромережа) — будь-які.",
    go: "Підібрати",
    thinking: "Думаю…",
    understood: (parts: string) => `Зрозумів так: ${parts}`,
    byModel: "нейромережа",
    byRules: "за правилами",
    asUsual: "як зазвичай",
    notUnderstood: "Не зрозумів. Спробуй «спокійне для читання» або «бадьоре для бігу».",
    gathering: "Добірка ще збирається — налаштування вже стоять.",
    newer: "більше нового",
    familiar: "більше знайомого",
    row: (text: string) => `Добірка: «${text}»`,
    rowAsk: "спитаю нейромережу, що ти маєш на увазі",
  },
  steer: {
    source: (name: string, amount: string) => `${name}: ${amount}`,
    amounts: { off: "вимкнені", less: "рідше", usual: "як зазвичай", more: "частіше" },
    hideArtist: (name: string) => `без ${name} сьогодні`,
    hideGenre: (genre: string) => `без жанру «${genre}» сьогодні`,
    artistNotFound: (name: string) => `не знайшов артиста «${name}»`,
    trackNotFound: (name: string) => `не знайшов «${name}»`,
    nothingPlaying: "зараз нічого не грає",
    noGenre: "у цього треку не вказано жанр",
    like: (title: string) => `добірка за «${title}»`,
    more: (title: string) => `більше такого, як «${title}»`,
    less: (title: string) => `«${title}» — не те`,
    changed: (parts: string) => `Змінив: ${parts}`,
    nothing: "Нічого не змінилося",
    undo: "Повернути",
    resetAsk:
      "Скинути добірку? Натискання, повзунки, налаштування й «без … сьогодні» повернуться до початку. Щоденник залишиться.",
    resetYes: "Скинути",
    resetDone: "Добірку скинуто — починаємо заново",
    undone: "Повернув як було",
    label: "Сказати добірці",
    placeholder: "Скажи, що змінити: «давай новеньке», «без цього артиста»",
    hint: "Пиши як людині: «спокійніше», «схоже на …», «менше лайків», «скинь добірку».",
    needsModel: "Це зрозуміє нейромережа — підключи її в налаштуваннях.",
    connect: "Підключити",
    go: "Змінити",
    hiddenArtist: (name: string) => `Без ${name} сьогодні`,
    hiddenGenre: (genre: string) => `Без жанру «${genre}» сьогодні`,
    showAgain: (name: string) => `Повернути ${name} у добірку`,
  },
  byEar: {
    button: "Розпізнати за звуком",
    again: "Розпізнати заново",
    working: "Слухаю трек… Це може забрати хвилину.",
    sends: (host: string) => `Піде лише звук цього треку — до ${host}.`,
    mark: "Розпізнано машиною за звуком — у словах можуть бути помилки.",
    howOn:
      "Слова можна розпізнати за звуком нейромережею — OpenAI-сумісним сервісом із моделлю whisper. Вмикається в Налаштуваннях → Нейромережа.",
    allow: "Дозволь «Текст за звуком» у Налаштуваннях → Нейромережа — і тут з'явиться кнопка.",
    failed: (why: string) => `Не вийшло. ${why}`,
    empty: "Слів не почув — схоже, у треку їх немає.",
  },
};
