import type { AiKind, AiReason, AiTask } from "@/api/ai";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const es = (n: number) => countIn("es", n);

const money = (usd: number) =>
  `$${(usd < 0.01 && usd > 0 ? usd.toFixed(4) : usd.toFixed(2)).replace(".", ",")}`;

const ES_KINDS: Record<AiKind, string> = {
  ollama: "Ollama",
  openai: "Compatible con OpenAI",
  anthropic: "Anthropic",
};

export const ai: Words["ai"] = {
  settings: {
    title: "IA",
    lead: "Tu propia IA: con tu clave, o con Ollama en este mismo equipo. Solo lee palabras y describe pistas; lo que suena lo siguen decidiendo las reglas de siempre. Sin ella todo funciona como antes.",
    provider: "Quién responde",
    off: "Desactivada",
    kinds: ES_KINDS,
    kindHints: {
      ollama:
        "Funciona en este equipo y es gratis. Instala Ollama (ollama.com) y descarga un modelo, por ejemplo «ollama pull llama3.2».",
      openai:
        "OpenAI, OpenRouter, Groq, LM Studio: cualquier servicio que hable /chat/completions.",
      anthropic: "Claude con una clave de la consola de Anthropic. De pago, por token.",
    } satisfies Record<AiKind, string>,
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
    sends: "Lo que sale de este dispositivo",
    sendsWhere: (host: string) => `A dónde: ${host}`,
    staysHere: "No sale nada: la IA funciona en este equipo.",
    never:
      "Nunca se envía: tu sesión de SoundCloud, el diario, los me gusta, las listas ni nada sobre ti. Cada tarea la activas tú.",
    tasks: {
      words: {
        name: "Mezcla con palabras",
        sends: "Solo lo que escribiste en el campo «Mezcla con palabras».",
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
    cantHear: (kind: AiKind) =>
      `${ES_KINDS[kind]} no puede escuchar audio: necesitas un servicio compatible con OpenAI con un modelo whisper.`,
    spending: "Gasto",
    loading: "Leyendo los ajustes…",
    cap: "Límite mensual, $",
    spent: (cost: number, cap: number) => `Gastado ≈ ${money(cost)} de ${money(cap)}`,
    usage: (requests: number, tokens: number) =>
      `${es(requests)} ${enPlural(requests, ["petición", "peticiones"])} · ${es(tokens)} ${enPlural(tokens, ["token", "tokens"])}`,
    capReached: "El límite de este mes se agotó: hasta el día 1 todo funciona por reglas.",
    free: "Ollama es gratis: no hace falta límite.",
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
