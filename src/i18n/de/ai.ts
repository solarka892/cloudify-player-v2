import type { AiReason, AiTask } from "@/api/ai";
import type { AiProvider } from "@/features/ai/providers";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const de = (n: number) => countIn("de", n);

const money = (usd: number) =>
  `${(usd < 0.01 && usd > 0 ? usd.toFixed(4) : usd.toFixed(2)).replace(".", ",")} $`;

export const ai: Words["ai"] = {
  settings: {
    title: "KI",
    lead: "Deine eigene KI – mit deinem Schlüssel oder Ollama direkt auf diesem Computer. Sie liest nur Wörter und beschreibt Titel; was gespielt wird, entscheiden weiterhin die üblichen Regeln. Ohne sie funktioniert alles wie bisher.",
    leadPhone:
      "Deine eigene KI – mit deinem Schlüssel. Sie liest nur Wörter und beschreibt Titel; was gespielt wird, entscheiden weiterhin die üblichen Regeln. Ohne sie funktioniert alles wie bisher.",
    provider: "Wer antwortet",
    off: "Aus",
    providers: {
      off: "Aus",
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
      openai: "Eigene Adresse",
    } satisfies Record<AiProvider, string>,
    providerHints: {
      ollama:
        "Läuft kostenlos auf diesem Computer. Installiere Ollama von ollama.com und lade das Modell gleich hier unten herunter.",
      lmstudio:
        "Kostenlos, auf diesem Computer. Lade in LM Studio ein Modell (Qwen 3, Bonsai oder ein anderes) und starte den Server: Developer → Start server.",
      llamacpp:
        "Kostenlos, auf diesem Computer: Starte llama-server mit einem Modell. Die 1-Bit-Bonsai-Modelle von PrismML brauchen deren eigenen llama.cpp-Build.",
      gemini:
        "Google. Schlüssel auf aistudio.google.com; kleine Modelle haben ein kostenloses Kontingent.",
      openrouter:
        "Ein Schlüssel, die Modelle aller Firmen: Qwen, Kimi, Llama, GPT, Claude. Schlüssel auf openrouter.ai. Die Preise füllen sich selbst aus.",
      deepseek: "Günstig. Schlüssel auf platform.deepseek.com.",
      mistral: "Schlüssel auf console.mistral.ai.",
      groq: "Antwortet sehr schnell: Llama, Qwen, Kimi. Kann Audio hören (Whisper). Schlüssel auf console.groq.com.",
      moonshot:
        "Kimi von Moonshot AI. Schlüssel auf platform.moonshot.ai. Kimi ist zu groß für einen Heimcomputer, daher nur in der Cloud.",
      qwen: "Qwen in der Alibaba Cloud (Model Studio, international). Kleine Qwen-3-Modelle laufen auch kostenlos auf diesem Computer – über Ollama oder LM Studio.",
      yandex:
        "Funktioniert aus Russland ohne VPN. Du brauchst den API-Schlüssel eines Dienstkontos und eine Ordner-ID aus Yandex Cloud (AI Studio). Kostenpflichtig, nach Tokens.",
      anthropic:
        "Claude mit einem Schlüssel aus der Anthropic-Konsole. Kostenpflichtig, nach Tokens.",
      openai:
        "Jeder Dienst, der /chat/completions versteht: OpenAI, dein eigener Server. Trag die Adresse selbst ein.",
    } satisfies Record<Exclude<AiProvider, "off">, string>,
    groupHere: "Auf diesem Computer – kostenlos",
    groupCloud: "In der Cloud – mit deinem Schlüssel",
    offHint:
      "Im Moment arbeiten Mix, Namen und Songtexte nach Regeln. Wähle, wer antwortet, dann erscheinen unten die Aufgaben.",
    address: "Adresse",
    model: "Modell",
    modelHint: "Ein kleines Modell reicht: Die Antworten sind kurz.",
    transcribeModel: "Audiomodell",
    key: "Schlüssel",
    keyOptional: "optional, wenn der Server dein eigener ist",
    keyPlaceholder: "Schlüssel einfügen",
    keySaved:
      "Der Schlüssel liegt im Schlüsselbund des Systems. Die App zeigt ihn nie, und keine Datei enthält ihn.",
    keyNone: "Kein Schlüssel.",
    saveKey: "Schlüssel speichern",
    deleteKey: "Schlüssel löschen",
    check: "Prüfen",
    checking: "Wird geprüft …",
    checkOk: (model: string) => `Verbunden, und das Modell „${model}“ ist da.`,
    checkNoModel: (model: string) => `Verbunden, aber es gibt kein Modell „${model}“.`,
    available: "Verfügbar:",
    pickHint: "Klick eins an, um es zu wählen.",
    folder: "Ordner-ID",
    folderHint: "Aus der Yandex-Cloud-Konsole, etwa b1g…: Dort liegen die YandexGPT-Modelle.",
    pull: "Modell herunterladen",
    pullHint:
      "Es landet in Ollama und ist sofort gewählt. Für diese Aufgaben reicht Qwen 3 mit 4B: etwa 2,5 GB.",
    pulling: (model: string, percent: number | null) =>
      percent === null ? `Lade „${model}“ herunter …` : `Lade „${model}“ herunter: ${percent} %`,
    pulled: (model: string) => `„${model}“ ist heruntergeladen und gewählt.`,
    pullFailed: (why: string) => `Download fehlgeschlagen. ${why}`,
    sends: "Was dieses Gerät verlässt",
    sendsWhere: (host: string) => `Wohin: ${host}`,
    staysHere: "Nichts verlässt den Computer: Die KI läuft auf diesem Computer.",
    never:
      "Nie gesendet: deine SoundCloud-Anmeldung, das Tagebuch, Likes, Playlists oder irgendetwas über dich. Jede Aufgabe schaltest du selbst ein.",
    tasks: {
      words: {
        name: "Assistent und Mix aus Worten",
        sends:
          "Was du dem Assistenten oder in das Feld „Mix aus Worten“ geschrieben hast, die letzten paar Wortwechsel und eine kurze Notiz: Datum und Uhrzeit, was läuft, die Namen deiner Playlists, wie viele Likes du hast und deine häufigsten Genres. Deine Likes und dein Tagebuch selbst gehen nie raus: die App findet die Titel.",
        when: "Wenn du Eingabe drückst. Ohne Erlaubnis lesen einfache Regeln die Worte.",
      },
      names: {
        name: "Echte Namen",
        sends: "Der Titel, wie er hochgeladen wurde, und der Name des Uploaders.",
        when: "Bei Re-Uploads, deren Titel die Regeln ändern oder anzweifeln – 20 auf einmal, jeder einmal. Eine sichere Antwort des Modells geht den Regeln vor.",
      },
      describe: {
        name: "Titelbeschreibungen",
        sends: "Titel, Name des Uploaders, Genre, Tags und Beschreibung von SoundCloud.",
        when: "Bei frischen Titeln ohne Wiedergaben unter den Kandidaten des Mixes – bis zu 30 auf einmal.",
      },
      transcribe: {
        name: "Songtext nach Gehör",
        sends: "Das gesamte Audio des Titels.",
        when: "Nur wenn du im Songtext auf „Nach Gehör erkennen“ drückst.",
      },
    } satisfies Record<AiTask, { name: string; sends: string; when: string }>,
    cantHear: (name: string) =>
      `${name} kann kein Audio hören: Du brauchst Groq oder einen OpenAI-kompatiblen Dienst mit einem Whisper-Modell.`,
    spending: "Ausgaben",
    loading: "Die Einstellungen werden gelesen …",
    cap: "Monatslimit, $",
    spent: (cost: number, cap: number) => `Ausgegeben ≈ ${money(cost)} von ${money(cap)}`,
    usage: (requests: number, tokens: number) =>
      `${de(requests)} ${enPlural(requests, ["Anfrage", "Anfragen"])} · ${de(tokens)} ${enPlural(tokens, ["Token", "Token"])}`,
    capReached: "Das Limit dieses Monats ist aufgebraucht: Bis zum 1. läuft alles nach Regeln.",
    free: "Läuft auf diesem Computer – kostenlos, kein Limit nötig.",
    pricesAuto:
      "Die Preise von OpenRouter füllen sich selbst aus, wenn du „Prüfen“ drückst oder ein Modell wählst.",
    freeServer: "Die Preise sind null – es wird kein Limit gezählt.",
    prices: "Preise des Dienstes, $",
    priceInput: "pro 1 Mio. Prompt-Token",
    priceOutput: "pro 1 Mio. Antwort-Token",
    priceAudio: "pro Minute Audio",
    pricesHint:
      "Gib die Preise deines Dienstes ein – das Limit wird danach gezählt. Nullen für deinen eigenen Server.",
    kept: (n: number) =>
      `${de(n)} KI-${enPlural(n, ["Antwort", "Antworten"])} auf diesem Computer gespeichert.`,
    forget: "Antworten vergessen",
    forgotten: "Die Antworten der KI wurden vergessen",
    saveFailed: "Die KI-Einstellungen ließen sich nicht speichern.",
  },
  reasons: {
    off: "Die KI ist aus.",
    consent: "Diese Aufgabe ist in den KI-Einstellungen nicht erlaubt.",
    "no-key": "Es gibt keinen Schlüssel.",
    folder: "Es fehlt die Ordner-ID von Yandex Cloud.",
    keychain: "Das System hat der App nicht erlaubt, den Schlüssel aus dem Schlüsselbund zu lesen.",
    cap: "Das Limit dieses Monats ist aufgebraucht.",
    network: "Die KI antwortet nicht: Prüfe die Adresse und die Verbindung.",
    key: "Der Dienst hat den Schlüssel nicht akzeptiert.",
    "rate-limited": "Der Dienst bittet dich zu warten.",
    api: "Der Dienst hat mit einem Fehler geantwortet.",
    answer: "Die Antwort der KI hat nicht gepasst.",
    unsupported: "Das kann diese KI nicht.",
    insecure:
      "Ein Schlüssel geht nie über http an einen anderen Computer – nimm eine https-Adresse.",
    address: "Das sieht nicht nach einer Serveradresse aus.",
    storage: "Auf diesen Computer ließ sich nicht schreiben.",
    "too-big": "Der Titel ist zu lang: Der Dienst nimmt auf einmal bis zu 25 MB Audio.",
  } satisfies Record<AiReason, string>,
  words: {
    label: "Mix aus Worten",
    placeholder: "Beschreibe es: „etwas Trauriges für einen Regentag“",
    hint: "Versteht einfache Worte. Mit einer KI (Einstellungen → KI) – alles.",
    go: "Auswählen",
    thinking: "Ich denke nach …",
    understood: (parts: string) => `Verstanden: ${parts}`,
    byModel: "KI",
    byRules: "nach Regeln",
    asUsual: "wie üblich",
    notUnderstood:
      "Das habe ich nicht verstanden. Versuche „ruhig zum Lesen“ oder „schwungvoll zum Laufen“.",
    gathering: "Der Mix stellt sich noch zusammen – die Einstellungen sind schon gesetzt.",
    newer: "mehr Neues",
    familiar: "mehr Bekanntes",
    row: (text: string) => `Mix: „${text}“`,
    rowAsk: "Ich frage die KI, was du meinst",
  },
  steer: {
    source: (name: string, amount: string) => `${name}: ${amount}`,
    amounts: { off: "aus", less: "seltener", usual: "wie immer", more: "öfter" },
    hideArtist: (name: string) => `heute kein ${name}`,
    hideGenre: (genre: string) => `heute kein „${genre}“`,
    artistNotFound: (name: string) => `Künstler „${name}“ nicht gefunden`,
    trackNotFound: (name: string) => `„${name}“ nicht gefunden`,
    nothingPlaying: "gerade läuft nichts",
    noGenre: "dieser Titel hat kein Genre",
    like: (title: string) => `Mix aus „${title}“`,
    more: (title: string) => `mehr wie „${title}“`,
    less: (title: string) => `„${title}“ – nicht das`,
    changed: (parts: string) => `Geändert: ${parts}`,
    nothing: "Nichts geändert",
    undo: "Rückgängig",
    resetAsk:
      "Mix zurücksetzen? Klicks, Regler, Einstellungen und „heute nicht“ gehen auf Anfang. Das Tagebuch bleibt.",
    resetYes: "Zurücksetzen",
    resetDone: "Der Mix ist zurückgesetzt – wir fangen neu an",
    undone: "Wieder wie vorher",
    label: "Dem Mix sagen",
    placeholder: "Sag, was sich ändern soll: „was Neues“, „nicht dieser Künstler“",
    hint: "Schreib wie an einen Freund: „ruhiger“, „wie …“, „weniger Likes“, „Mix zurücksetzen“.",
    needsModel: "Das versteht eine KI – verbinde eine in den Einstellungen.",
    connect: "Verbinden",
    go: "Ändern",
    hiddenArtist: (name: string) => `Heute kein ${name}`,
    hiddenGenre: (genre: string) => `Heute kein „${genre}“`,
    showAgain: (name: string) => `${name} wieder in den Mix lassen`,
  },
  byEar: {
    button: "Nach Gehör erkennen",
    again: "Nochmal erkennen",
    working: "Ich höre mir den Titel an … Das kann eine Minute dauern.",
    sends: (host: string) => `Nur das Audio dieses Titels geht hinaus – an ${host}.`,
    mark: "Von einer Maschine aus dem Audio erkannt – der Text kann Fehler enthalten.",
    howOn:
      "Songtexte kann eine KI aus dem Audio erkennen – ein OpenAI-kompatibler Dienst mit einem Whisper-Modell. Schalte es unter Einstellungen → KI ein.",
    allow:
      "Erlaube „Songtext nach Gehör“ unter Einstellungen → KI, dann erscheint hier eine Schaltfläche.",
    failed: (why: string) => `Hat nicht geklappt. ${why}`,
    empty: "Keine Wörter gehört – der Titel scheint keine zu haben.",
  },
};
