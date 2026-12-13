import type { AiReason, AiTask } from "@/api/ai";
import type { AiProvider } from "@/features/ai/providers";
import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { frPlural } from "@/i18n/plural";

const fr = (n: number) => countIn("fr", n);

const money = (usd: number) => `$${usd < 0.01 && usd > 0 ? usd.toFixed(4) : usd.toFixed(2)}`;

export const ai: Words["ai"] = {
  settings: {
    title: "IA",
    lead: "Ta propre IA — avec ta clé, ou Ollama directement sur cet ordinateur. Elle ne fait que lire des mots et décrire des titres ; ce qui est joué reste décidé par les règles habituelles. Sans elle, tout fonctionne comme avant.",
    leadPhone:
      "Ta propre IA, avec ta clé. Elle ne fait que lire des mots et décrire des titres ; ce qui est joué reste décidé par les règles habituelles. Sans elle, tout fonctionne comme avant.",
    provider: "Qui répond",
    off: "Désactivée",
    providers: {
      off: "Désactivée",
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
      openai: "Adresse personnalisée",
    } satisfies Record<AiProvider, string>,
    providerHints: {
      ollama:
        "Tourne gratuitement sur cet ordinateur. Installe Ollama depuis ollama.com, puis télécharge un modèle juste ici, plus bas.",
      lmstudio:
        "Gratuit, sur cet ordinateur. Télécharge un modèle dans LM Studio (Qwen 3, Bonsai ou un autre) et lance le serveur : Developer → Start server.",
      llamacpp:
        "Gratuit, sur cet ordinateur : lance llama-server avec un modèle. Les Bonsai 1 bit de PrismML demandent leur propre version de llama.cpp.",
      gemini: "Google. Clé sur aistudio.google.com ; les petits modèles ont un quota gratuit.",
      openrouter:
        "Une seule clé, les modèles de toutes les entreprises : Qwen, Kimi, Llama, GPT, Claude. Clé sur openrouter.ai. Les prix se remplissent tout seuls.",
      deepseek: "Pas cher. Clé sur platform.deepseek.com.",
      mistral: "Clé sur console.mistral.ai.",
      groq: "Répond très vite : Llama, Qwen, Kimi. Sait écouter l’audio (Whisper). Clé sur console.groq.com.",
      moonshot:
        "Kimi, de Moonshot AI. Clé sur platform.moonshot.ai. Kimi est trop gros pour un ordinateur personnel, donc seulement dans le cloud.",
      qwen: "Qwen dans Alibaba Cloud (Model Studio, international). Les petits Qwen 3 tournent aussi gratuitement sur cet ordinateur, via Ollama ou LM Studio.",
      yandex:
        "Fonctionne depuis la Russie sans VPN. Il faut la clé API d’un compte de service et un ID de dossier de Yandex Cloud (AI Studio). Payant, au token.",
      anthropic: "Claude avec une clé de la console Anthropic. Payant, au token.",
      openai:
        "Tout service qui comprend /chat/completions : OpenAI, ton propre serveur. Saisis l’adresse toi-même.",
    } satisfies Record<Exclude<AiProvider, "off">, string>,
    groupHere: "Sur cet ordinateur — gratuit",
    groupCloud: "Dans le cloud — avec ta clé",
    offHint:
      "Pour l’instant, le mix, les noms et les paroles fonctionnent par règles. Choisis qui répond et les tâches ci-dessous apparaissent.",
    address: "Adresse",
    model: "Modèle",
    modelHint: "Un petit modèle suffit : les réponses sont courtes.",
    transcribeModel: "Modèle audio",
    key: "Clé",
    keyOptional: "facultative si le serveur est le tien",
    keyPlaceholder: "Colle la clé",
    keySaved:
      "La clé est dans le trousseau du système. L’app ne l’affiche jamais et aucun fichier ne la contient.",
    keyNone: "Pas de clé.",
    saveKey: "Enregistrer la clé",
    deleteKey: "Supprimer la clé",
    check: "Vérifier",
    checking: "Vérification…",
    checkOk: (model: string) => `Connecté, et le modèle « ${model} » est là.`,
    checkNoModel: (model: string) => `Connecté, mais il n’y a pas de modèle « ${model} ».`,
    available: "Disponibles :",
    pickHint: "Clique pour en choisir un.",
    folder: "ID du dossier",
    folderHint:
      "Depuis la console Yandex Cloud, du genre b1g… : les modèles YandexGPT vivent dans ce dossier.",
    pull: "Télécharger un modèle",
    pullHint:
      "Il arrive dans Ollama et est choisi tout de suite. Qwen 3 en 4B suffit pour ces tâches : environ 2,5 Go.",
    pulling: (model: string, percent: number | null) =>
      percent === null
        ? `Téléchargement de « ${model} »…`
        : `Téléchargement de « ${model} » : ${percent} %`,
    pulled: (model: string) => `« ${model} » est téléchargé et choisi.`,
    pullFailed: (why: string) => `Échec du téléchargement. ${why}`,
    sends: "Ce qui quitte cet appareil",
    sendsWhere: (host: string) => `Vers : ${host}`,
    staysHere: "Rien ne sort : l’IA tourne sur cet ordinateur.",
    never:
      "Jamais envoyé : ta connexion SoundCloud, ton journal, tes J’aime, tes playlists ni rien sur toi. Tu actives chaque tâche toi-même.",
    tasks: {
      words: {
        name: "Assistant et mix à partir de mots",
        sends:
          "Ce que tu as écrit à l’Assistant ou dans le champ « Mix à partir de mots », les derniers échanges de la conversation et une courte note : la date et l’heure, ce qui joue, les noms de tes playlists, combien de j’aime tu as et tes genres les plus écoutés. Tes j’aime et ton journal eux-mêmes ne partent jamais : l’app trouve les titres.",
        when: "Quand tu appuies sur Entrée. Sans autorisation, de simples règles lisent les mots.",
      },
      names: {
        name: "Vrais noms",
        sends: "Le titre tel que mis en ligne et le nom de celui qui l’a mis en ligne.",
        when: "Pour les ré-uploads dont les règles modifient ou doutent du titre — 20 à la fois, chacun une seule fois. Une réponse sûre du modèle prime sur les règles.",
      },
      describe: {
        name: "Descriptions de titres",
        sends:
          "Le titre, le nom de l’uploader, le genre, les tags et la description de SoundCloud.",
        when: "Pour les titres récents sans écoutes parmi les candidats du mix — jusqu’à 30 à la fois.",
      },
      transcribe: {
        name: "Paroles à l’oreille",
        sends: "Tout l’audio du titre.",
        when: "Uniquement quand tu appuies sur « Reconnaître à l’oreille » dans Paroles.",
      },
    } satisfies Record<AiTask, { name: string; sends: string; when: string }>,
    cantHear: (name: string) =>
      `${name} ne sait pas écouter l’audio : il te faut Groq ou un service compatible OpenAI avec un modèle Whisper.`,
    spending: "Dépenses",
    loading: "Lecture des réglages…",
    cap: "Limite mensuelle, $",
    spent: (cost: number, cap: number) => `Dépensé ≈ ${money(cost)} sur ${money(cap)}`,
    usage: (requests: number, tokens: number) =>
      `${fr(requests)} ${frPlural(requests, ["requête", "requêtes"])} · ${fr(tokens)} ${frPlural(tokens, ["jeton", "jetons"])}`,
    capReached: "La limite de ce mois est atteinte : jusqu’au 1er, tout fonctionne par règles.",
    free: "Tourne sur cet ordinateur — gratuit, pas besoin de limite.",
    pricesAuto:
      "Les prix d’OpenRouter se remplissent tout seuls quand tu appuies sur « Vérifier » ou choisis un modèle.",
    freeServer: "Les prix sont à zéro — aucune limite n’est comptée.",
    prices: "Prix du service, $",
    priceInput: "par million de jetons de requête",
    priceOutput: "par million de jetons de réponse",
    priceAudio: "par minute d’audio",
    pricesHint:
      "Indique les prix de ton service — la limite est calculée avec eux. Des zéros pour ton propre serveur.",
    kept: (n: number) =>
      `${fr(n)} ${frPlural(n, ["réponse", "réponses"])} de l’IA ${frPlural(n, ["gardée", "gardées"])} sur cet ordinateur.`,
    forget: "Oublier les réponses",
    forgotten: "Réponses de l’IA oubliées",
    saveFailed: "Impossible d’enregistrer les réglages de l’IA.",
  },
  reasons: {
    off: "L’IA est désactivée.",
    consent: "Cette tâche n’est pas autorisée dans les réglages de l’IA.",
    "no-key": "Il n’y a pas de clé.",
    folder: "Il manque l’ID du dossier Yandex Cloud.",
    keychain: "Le système n’a pas laissé l’app lire la clé dans le trousseau.",
    cap: "La limite de ce mois est atteinte.",
    network: "L’IA ne répond pas : vérifie l’adresse et la connexion.",
    key: "Le service n’a pas accepté la clé.",
    "rate-limited": "Le service te demande d’attendre.",
    api: "Le service a répondu par une erreur.",
    answer: "La réponse de l’IA ne convenait pas.",
    unsupported: "Cette IA ne sait pas faire ça.",
    insecure:
      "Une clé ne part jamais en http vers un autre ordinateur — utilise une adresse https.",
    address: "Ça ne ressemble pas à une adresse de serveur.",
    storage: "Impossible d’écrire sur cet ordinateur.",
    "too-big": "Le titre est trop long : le service accepte jusqu’à 25 Mo d’audio à la fois.",
  } satisfies Record<AiReason, string>,
  words: {
    label: "Mix à partir de mots",
    placeholder: "Décris-le : « quelque chose de triste pour un jour de pluie »",
    hint: "Comprend les mots simples. Avec une IA (Réglages → IA) — n’importe quoi.",
    go: "Choisir",
    thinking: "Réflexion…",
    understood: (parts: string) => `Compris : ${parts}`,
    byModel: "IA",
    byRules: "par règles",
    asUsual: "comme d’habitude",
    notUnderstood: "Je n’ai pas compris. Essaie « calme pour lire » ou « énergique pour courir ».",
    gathering: "Le mix se compose encore — les réglages sont déjà faits.",
    newer: "plus de nouveautés",
    familiar: "plus de familier",
    row: (text: string) => `Mix : « ${text} »`,
    rowAsk: "Je demanderai à l’IA ce que tu veux dire",
  },
  steer: {
    source: (name: string, amount: string) => `${name} : ${amount}`,
    amounts: {
      off: "coupé",
      less: "moins souvent",
      usual: "comme d’habitude",
      more: "plus souvent",
    },
    hideArtist: (name: string) => `pas de ${name} aujourd’hui`,
    hideGenre: (genre: string) => `pas de « ${genre} » aujourd’hui`,
    artistNotFound: (name: string) => `artiste « ${name} » introuvable`,
    trackNotFound: (name: string) => `« ${name} » introuvable`,
    nothingPlaying: "rien ne joue",
    noGenre: "ce titre n’a pas de genre",
    like: (title: string) => `mix à partir de « ${title} »`,
    more: (title: string) => `plus comme « ${title} »`,
    less: (title: string) => `« ${title} » — pas ça`,
    changed: (parts: string) => `Changé : ${parts}`,
    nothing: "Rien n’a changé",
    undo: "Annuler",
    resetAsk:
      "Réinitialiser le mix ? Les boutons, les curseurs, les réglages et « pas aujourd’hui » repartent de zéro. Le journal reste.",
    resetYes: "Réinitialiser",
    resetDone: "Mix réinitialisé — on repart de zéro",
    undone: "Remis comme avant",
    label: "Dire au mix",
    placeholder: "Dis ce qu’il faut changer : « du nouveau », « pas cet artiste »",
    hint: "Écris comme à un ami : « plus calme », « comme … », « moins de likes », « réinitialise le mix ».",
    needsModel: "Une IA comprendrait ça — connecte-en une dans les Réglages.",
    connect: "Connecter",
    go: "Changer",
    hiddenArtist: (name: string) => `Pas de ${name} aujourd’hui`,
    hiddenGenre: (genre: string) => `Pas de « ${genre} » aujourd’hui`,
    showAgain: (name: string) => `Laisser ${name} revenir dans le mix`,
  },
  byEar: {
    button: "Reconnaître à l’oreille",
    again: "Reconnaître de nouveau",
    working: "Écoute du titre… Ça peut prendre une minute.",
    sends: (host: string) => `Seul l’audio de ce titre sort — vers ${host}.`,
    mark: "Reconnu par une machine à partir de l’audio — les paroles peuvent contenir des erreurs.",
    howOn:
      "Les paroles peuvent être reconnues à partir de l’audio par une IA — un service compatible OpenAI avec un modèle Whisper. Active-le dans Réglages → IA.",
    allow: "Autorise « Paroles à l’oreille » dans Réglages → IA et un bouton apparaîtra ici.",
    failed: (why: string) => `Ça n’a pas marché. ${why}`,
    empty: "Aucun mot entendu — le titre semble n’en avoir aucun.",
  },
};
