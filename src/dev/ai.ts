// Development only: the AI layer's commands, answered in this tab's memory.
// `?ai=ollama` starts with a local Ollama set up and every task allowed, so
// the hero's field, the lyrics sheet's button and the settings can be seen.

import type {
  AiConfig,
  AiName,
  AiOutcome,
  AiPullStep,
  AiService,
  AiView,
  AssistantPlan,
  NameAsk,
  Step,
  Transcript,
  WordsIntent,
} from "@/api/ai";
import { ruleIntent } from "@/features/ai/words";

const EMPTY_STEP: Step = {
  do: "say",
  query: null,
  what: null,
  value: null,
  text: null,
  filter: null,
  mix: null,
};

/** The development stand-in's «model»: a few requests by rules, enough to try the panel. */
function standInPlan(request: string): AssistantPlan {
  const text = request.toLowerCase();
  if (/удал|remove/.test(text) && /лайк|like/.test(text)) {
    return {
      reply: "Нашёл лайки за это время, проверь список.",
      steps: [
        {
          ...EMPTY_STEP,
          do: "unlike",
          filter: {
            from: "likes",
            since: "2025-09-01",
            until: "2025-09-30",
            artist: null,
            genre: null,
            title: null,
            neverFinished: null,
            longerThan: null,
            shorterThan: null,
            limit: null,
            oldest: null,
          },
        },
      ],
    };
  }
  if (/кого|who/.test(text)) {
    return {
      reply: "Вот твой топ.",
      steps: [{ ...EMPTY_STEP, do: "top", what: "artists", query: "month" }],
    };
  }
  const intent = ruleIntent(request);
  return {
    reply: "Держи.",
    steps: [
      {
        ...EMPTY_STEP,
        do: "mix",
        mix: {
          hard: intent.hard,
          dark: intent.dark,
          activity: intent.activity,
          newness: intent.newness,
          genres: /фонк|phonk/.test(text) ? ["phonk"] : [],
          avoidGenres: [],
          tags: [],
          only: false,
          language: null,
          tempo: null,
          like: intent.like ?? null,
          more: false,
          less: false,
          hideArtist: null,
          sources: {},
        },
      },
    ],
  };
}

// Each known service's address and first model, as `ai::Service` fills them in.
const SERVICES: Record<AiService, [string, string]> = {
  gemini: ["https://generativelanguage.googleapis.com/v1beta/openai", "gemini-flash-lite-latest"],
  openrouter: ["https://openrouter.ai/api/v1", "openai/gpt-4o-mini"],
  deepseek: ["https://api.deepseek.com/v1", "deepseek-chat"],
  mistral: ["https://api.mistral.ai/v1", "mistral-small-latest"],
  groq: ["https://api.groq.com/openai/v1", "llama-3.1-8b-instant"],
  moonshot: ["https://api.moonshot.ai/v1", "kimi-latest"],
  qwen: ["https://dashscope-intl.aliyuncs.com/compatible-mode/v1", "qwen-flash"],
  yandex: ["https://llm.api.cloud.yandex.net/v1", "yandexgpt-lite/latest"],
  lmstudio: ["http://localhost:1234/v1", "qwen/qwen3-4b"],
  llamacpp: ["http://localhost:8080/v1", "local"],
};

const preset = new URLSearchParams(location.search).get("ai");

let config: AiConfig = {
  kind: preset === "ollama" || preset === "openai" ? preset : null,
  service: null,
  folder: "",
  baseUrl: preset === "openai" ? "https://api.openai.com/v1" : "http://localhost:11434",
  model: preset === "openai" ? "gpt-4o-mini" : "llama3.2",
  transcribeModel: "whisper-1",
  prices: { inputPerMillion: 0.5, outputPerMillion: 2, audioPerMinute: 0.006 },
  capUsd: 1,
  consent: { words: !!preset, names: !!preset, describe: !!preset, transcribe: !!preset },
};
let hasKey = false;
const transcripts = new Map<number, Transcript>();

function view(): AiView {
  return {
    config,
    hasKey,
    usage: {
      month: "2026-12",
      requests: 3,
      inputTokens: 1200,
      outputTokens: 140,
      audioSeconds: 0,
      costUsd: 0.0004,
    },
    paid:
      config.kind === "anthropic" ||
      (config.kind === "openai" && config.service !== "lmstudio" && config.service !== "llamacpp"),
    transcribes: config.kind === "openai" && (config.service === null || config.service === "groq"),
    needsKey:
      config.kind === "anthropic" ||
      (config.kind === "openai" &&
        config.service !== null &&
        config.service !== "lmstudio" &&
        config.service !== "llamacpp"),
    takesKey: config.kind === "anthropic" || config.kind === "openai",
    staysHere: ["localhost", "127.0.0.1"].includes(new URL(config.baseUrl).hostname),
    host: config.kind === "anthropic" ? "api.anthropic.com" : new URL(config.baseUrl).host,
    kept: transcripts.size,
  };
}

const ok = <T>(value: T): AiOutcome<T> => ({ status: "ok", value });

/** The AI commands' answers; `undefined` for any other command. */
export function answerAi(command: string, args: Record<string, unknown>): unknown {
  switch (command) {
    case "ai_settings":
      return view();
    case "ai_save_settings": {
      const next = args.config as AiConfig;
      const service = next.kind === "openai" ? next.service : null;
      const [base, model] = service
        ? SERVICES[service]
        : next.kind === "openai"
          ? ["https://api.openai.com/v1", "gpt-4o-mini"]
          : next.kind === "anthropic"
            ? ["https://api.anthropic.com", "claude-haiku-5-5"]
            : ["http://localhost:11434", "llama3.2"];
      config = {
        ...next,
        service,
        folder: service === "yandex" ? next.folder.trim() : "",
        baseUrl: next.baseUrl || base,
        model: next.model || model,
        transcribeModel:
          next.transcribeModel || (service === "groq" ? "whisper-large-v3-turbo" : "whisper-1"),
      };
      return view();
    }
    case "ai_pull": {
      const tell = (args.progress as { onmessage: (step: AiPullStep) => void }).onmessage;
      return (async () => {
        for (const completed of [0, 25, 50, 75, 100]) {
          tell({ status: "downloading", total: 100, completed });
          await new Promise((done) => setTimeout(done, 300));
        }
        tell({ status: "success", total: null, completed: null });
        return ok(null);
      })();
    }
    case "ai_set_key":
      hasKey = String(args.key ?? "").trim() !== "";
      return view();
    case "ai_check":
      return ok({
        models: ["llama3.2:latest", "qwen2.5:7b", "qwen/qwen3-8b"],
        prices: [{ id: "qwen/qwen3-8b", inputPerMillion: 0.05, outputPerMillion: 0.2 }],
        modelFound: true,
      });
    case "ai_words":
      return ok<WordsIntent>(ruleIntent(String(args.text ?? "")));
    case "ai_assistant":
      return ok<AssistantPlan>(standInPlan(String(args.request ?? "")));
    case "ai_names":
      return ok<AiName[]>(
        (args.items as NameAsk[]).slice(0, 3).map((ask) => ({
          trackId: ask.trackId,
          artist: ask.uploader,
          title: ask.title,
          tags: [],
          confidence: 0.5,
        })),
      );
    case "ai_describe":
      return ok([]);
    case "ai_descriptions":
      return [];
    case "ai_transcript":
      return transcripts.get(Number(args.trackId)) ?? null;
    case "ai_transcribe": {
      const made: Transcript = {
        text: "Это слова, которые машина\nбудто бы услышала\n\nв этом треке",
        model: config.transcribeModel,
        at: Date.now(),
      };
      transcripts.set(Number(args.trackId), made);
      return ok(made);
    }
    case "ai_forget": {
      const n = transcripts.size;
      transcripts.clear();
      return n;
    }
    default:
      return undefined;
  }
}
