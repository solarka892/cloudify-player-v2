import type { AiReason, AiTask } from "@/api/ai";
import type { AiProvider } from "@/features/ai/providers";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const es = (n: number) => countIn("es", n);

const money = (usd: number) =>
  `$${(usd < 0.01 && usd > 0 ? usd.toFixed(4) : usd.toFixed(2)).replace(".", ",")}`;

export const ai: Words["ai"] = {
  settings: {
    title: "IA",
    lead: "Tu propia IA: con tu clave, o con Ollama en este mismo equipo. Solo lee palabras y describe pistas; lo que suena lo siguen decidiendo las reglas de siempre. Sin ella todo funciona como antes.",
    leadPhone:
      "Tu propia IA, con tu clave. Solo lee palabras y describe pistas; lo que suena lo siguen decidiendo las reglas de siempre. Sin ella todo funciona como antes.",
    provider: "Quién responde",
    off: "Desactivada",
    providers: {
      off: "Apagada",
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
      openai: "Dirección propia",
    } satisfies Record<AiProvider, string>,
    providerHints: {
      ollama:
        "Funciona gratis en este ordenador. Instala Ollama desde ollama.com y descarga un modelo aquí mismo, más abajo.",
      lmstudio:
        "Gratis, en este ordenador. Descarga un modelo en LM Studio (Qwen 3, Bonsai u otro) y enciende el servidor: Developer → Start server.",
      llamacpp:
        "Gratis, en este ordenador: arranca llama-server con un modelo. Los Bonsai de 1 bit de PrismML necesitan su propia versión de llama.cpp.",
      gemini:
        "Google. Clave en aistudio.google.com; los modelos pequeños tienen un límite gratuito.",
      openrouter:
        "Una sola clave, los modelos de todas las empresas: Qwen, Kimi, Llama, GPT, Claude. Clave en openrouter.ai. Los precios se rellenan solos.",
      deepseek: "Barato. Clave en platform.deepseek.com.",
      mistral: "Clave en console.mistral.ai.",
      groq: "Responde muy rápido: Llama, Qwen, Kimi. Sabe escuchar audio (Whisper). Clave en console.groq.com.",
      moonshot:
        "Kimi, de Moonshot AI. Clave en platform.moonshot.ai. Kimi es demasiado grande para un ordenador de casa, así que solo en la nube.",
      qwen: "Qwen en Alibaba Cloud (Model Studio, internacional). Los Qwen 3 pequeños también funcionan gratis en este ordenador, con Ollama o LM Studio.",
      yandex:
        "Funciona desde Rusia sin VPN. Necesitas la clave API de una cuenta de servicio y el ID de una carpeta de Yandex Cloud (AI Studio). De pago, por tokens.",
      anthropic: "Claude con una clave de la consola de Anthropic. De pago, por tokens.",
      openai:
        "Cualquier servicio que entienda /chat/completions: OpenAI, tu propio servidor. Escribe tú la dirección.",
    } satisfies Record<Exclude<AiProvider, "off">, string>,
    groupHere: "En este ordenador: gratis",
    groupCloud: "En la nube: con tu clave",
    offHint:
      "Ahora mismo la mezcla, los nombres y las letras funcionan por reglas. Elige quién responde y aparecerán las tareas de abajo.",
    address: "Dirección",
    model: "Modelo",
    modelHint: "Basta con un modelo pequeño: las respuestas son cortas.",
    transcribeModel: "Modelo de audio",
    key: "Clave",
    keyOptional: "opcional si el servidor es tuyo",
    keyPlaceholder: "Pega la clave",
    keySaved:
      "La clave está en el llavero del sistema. La app nunca la muestra y ningún archivo la guarda.",
    keyNone: "Sin clave.",
    saveKey: "Guardar clave",
    deleteKey: "Borrar clave",
    check: "Comprobar",
    checking: "Comprobando…",
    checkOk: (model: string) => `Conectado, y el modelo «${model}» está ahí.`,
    checkNoModel: (model: string) => `Conectado, pero no hay un modelo «${model}».`,
    available: "Disponibles:",
    pickHint: "Pulsa uno para elegirlo.",
    folder: "ID de la carpeta",
    folderHint:
      "De la consola de Yandex Cloud, del tipo b1g…: los modelos YandexGPT viven en esa carpeta.",
    pull: "Descargar un modelo",
    pullHint:
      "Se descarga en Ollama y queda elegido al momento. Para estas tareas basta Qwen 3 de 4B: unos 2,5 GB.",
    pulling: (model: string, percent: number | null) =>
      percent === null ? `Descargando «${model}»…` : `Descargando «${model}»: ${percent} %`,
    pulled: (model: string) => `«${model}» descargado y elegido.`,
    pullFailed: (why: string) => `No se descargó. ${why}`,
    sends: "Lo que sale de este dispositivo",
    sendsWhere: (host: string) => `A dónde: ${host}`,
    staysHere: "No sale nada: la IA funciona en este equipo.",
    never:
      "Nunca se envía: tu sesión de SoundCloud, el diario, los me gusta, las listas ni nada sobre ti. Cada tarea la activas tú.",
    tasks: {
      words: {
        name: "Asistente y mezcla con palabras",
        sends:
          "Lo que escribiste al Asistente o en el campo «Mezcla con palabras», los últimos turnos de la conversación y una nota breve: fecha y hora, qué suena, los nombres de tus playlists, cuántos me gusta tienes y tus géneros más escuchados. Tus me gusta y tu diario nunca salen: la app encuentra las canciones.",
        when: "Cuando pulsas Intro. Sin permiso, unas reglas sencillas leen las palabras.",
      },
      names: {
        name: "Nombres reales",
        sends: "El título de la pista tal como se subió y el nombre de quien la subió.",
        when: "Para las resubidas cuyo título las reglas cambian o ponen en duda: 20 a la vez, cada una una sola vez. Una respuesta segura del modelo manda sobre las reglas.",
      },
      describe: {
        name: "Descripciones de pistas",
        sends:
          "El título, el nombre de quien subió, el género, las etiquetas y la descripción de SoundCloud.",
        when: "Para pistas nuevas sin reproducciones entre las candidatas de la mezcla: hasta 30 a la vez.",
      },
      transcribe: {
        name: "Letras de oído",
        sends: "Todo el audio de la pista.",
        when: "Solo cuando pulsas «Reconocer de oído» en Letra.",
      },
    } satisfies Record<AiTask, { name: string; sends: string; when: string }>,
    cantHear: (name: string) =>
      `${name} no puede escuchar audio: necesitas Groq o un servicio compatible con OpenAI con un modelo whisper.`,
    spending: "Gasto",
    loading: "Leyendo los ajustes…",
    cap: "Límite mensual, $",
    spent: (cost: number, cap: number) => `Gastado ≈ ${money(cost)} de ${money(cap)}`,
    usage: (requests: number, tokens: number) =>
      `${es(requests)} ${enPlural(requests, ["petición", "peticiones"])} · ${es(tokens)} ${enPlural(tokens, ["token", "tokens"])}`,
    capReached: "El límite de este mes se agotó: hasta el día 1 todo funciona por reglas.",
    free: "Funciona en este ordenador: gratis, no hace falta límite.",
    pricesAuto:
      "Los precios de OpenRouter se rellenan solos al pulsar «Comprobar» o elegir un modelo.",
    freeServer: "Los precios son cero: no se cuenta ningún límite.",
    prices: "Precios del servicio, $",
    priceInput: "por 1 M de tokens de entrada",
    priceOutput: "por 1 M de tokens de respuesta",
    priceAudio: "por minuto de audio",
    pricesHint:
      "Indica los precios de tu servicio: el límite se cuenta con ellos. Ceros para tu propio servidor.",
    kept: (n: number) =>
      `${es(n)} ${enPlural(n, ["respuesta", "respuestas"])} de la IA ${enPlural(n, ["guardada", "guardadas"])} en este equipo.`,
    forget: "Olvidar respuestas",
    forgotten: "Se olvidaron las respuestas de la IA",
    saveFailed: "No se pudieron guardar los ajustes de la IA.",
  },
  reasons: {
    off: "La IA está desactivada.",
    consent: "Esta tarea no está permitida en los ajustes de la IA.",
    "no-key": "No hay clave.",
    folder: "Falta el ID de la carpeta de Yandex Cloud.",
    keychain: "El sistema no dejó que la app leyera la clave del llavero.",
    cap: "El límite de este mes se agotó.",
    network: "La IA no responde: revisa la dirección y la conexión.",
    key: "El servicio no aceptó la clave.",
    "rate-limited": "El servicio te pide que esperes.",
    api: "El servicio respondió con un error.",
    answer: "La respuesta de la IA no sirvió.",
    unsupported: "Esta IA no puede hacer eso.",
    insecure: "Una clave nunca viaja por http a otro equipo: usa una dirección https.",
    address: "Eso no parece una dirección de servidor.",
    storage: "No se pudo escribir en este equipo.",
    "too-big": "La pista es demasiado larga: el servicio acepta hasta 25 MB de audio a la vez.",
  } satisfies Record<AiReason, string>,
  words: {
    label: "Mezcla con palabras",
    placeholder: "Descríbela: «algo triste para un día de lluvia»",
    hint: "Entiende palabras sencillas. Con una IA (Ajustes → IA), cualquier cosa.",
    go: "Elegir",
    thinking: "Pensando…",
    understood: (parts: string) => `Entendido: ${parts}`,
    byModel: "IA",
    byRules: "por reglas",
    asUsual: "como siempre",
    notUnderstood: "No lo entendí. Prueba «tranquila para leer» o «animada para correr».",
    gathering: "La mezcla aún se está reuniendo: los ajustes ya están puestos.",
    newer: "más nuevas",
    familiar: "más conocidas",
    row: (text: string) => `Mezcla: «${text}»`,
    rowAsk: "Le preguntaré a la IA qué quieres decir",
  },
  steer: {
    source: (name: string, amount: string) => `${name}: ${amount}`,
    amounts: { off: "apagado", less: "menos", usual: "como siempre", more: "más" },
    hideArtist: (name: string) => `sin ${name} hoy`,
    hideGenre: (genre: string) => `sin «${genre}» hoy`,
    artistNotFound: (name: string) => `no encontré al artista «${name}»`,
    trackNotFound: (name: string) => `no encontré «${name}»`,
    nothingPlaying: "no suena nada",
    noGenre: "esta pista no tiene género",
    like: (title: string) => `mezcla desde «${title}»`,
    more: (title: string) => `más como «${title}»`,
    less: (title: string) => `«${title}» — no es esto`,
    changed: (parts: string) => `Cambiado: ${parts}`,
    nothing: "Nada cambió",
    undo: "Deshacer",
    resetAsk:
      "¿Reiniciar la mezcla? Los botones, los deslizadores, los ajustes y «hoy no» vuelven al principio. El diario se queda.",
    resetYes: "Reiniciar",
    resetDone: "Mezcla reiniciada: empezamos de nuevo",
    undone: "Vuelve a estar como antes",
    label: "Decirle a la mezcla",
    placeholder: "Di qué cambiar: «algo nuevo», «sin este artista»",
    hint: "Escribe como a un amigo: «más tranquilo», «como …», «menos me gusta», «reinicia la mezcla».",
    needsModel: "Esto lo entendería una IA: conecta una en Ajustes.",
    connect: "Conectar",
    go: "Cambiar",
    hiddenArtist: (name: string) => `Sin ${name} hoy`,
    hiddenGenre: (genre: string) => `Sin «${genre}» hoy`,
    showAgain: (name: string) => `Volver a dejar a ${name} en la mezcla`,
  },
  byEar: {
    button: "Reconocer de oído",
    again: "Reconocer otra vez",
    working: "Escuchando la pista… Puede tardar un minuto.",
    sends: (host: string) => `Solo sale el audio de esta pista, hacia ${host}.`,
    mark: "Reconocida por una máquina a partir del audio: la letra puede tener errores.",
    howOn:
      "Una IA puede reconocer la letra a partir del audio: un servicio compatible con OpenAI con un modelo whisper. Actívalo en Ajustes → IA.",
    allow: "Permite «Letras de oído» en Ajustes → IA y aquí aparecerá un botón.",
    failed: (why: string) => `No funcionó. ${why}`,
    empty: "No se oyó ninguna palabra: parece que la pista no tiene.",
  },
};
