// Development only: the AI layer's commands, answered in this tab's memory.
// `?ai=ollama` starts with a local Ollama set up and every task allowed, so
// the hero's field, the lyrics sheet's button and the settings can be seen.

import type {
  AiConfig,
  AiName,
  AiOutcome,
  AiView,
  NameAsk,
  Transcript,
  WordsIntent,
} from "@/api/ai";
import { ruleIntent } from "@/features/ai/words";

const preset = new URLSearchParams(location.search).get("ai");

let config: AiConfig = {
  kind: preset === "ollama" || preset === "openai" ? preset : null,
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
    paid: config.kind === "openai" || config.kind === "anthropic",
    transcribes: config.kind === "openai",
    staysHere: config.kind === "ollama",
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
      const fresh = next.kind !== config.kind;
      config = {
        ...next,
        baseUrl:
          fresh || !next.baseUrl
            ? next.kind === "openai"
              ? "https://api.openai.com/v1"
              : "http://localhost:11434"
            : next.baseUrl,
        model:
          fresh || !next.model ? (next.kind === "openai" ? "gpt-4o-mini" : "llama3.2") : next.model,
      };
      return view();
    }
    case "ai_set_key":
      hasKey = String(args.key ?? "").trim() !== "";
      return view();
    case "ai_check":
      return ok({ models: ["llama3.2:latest", "qwen2.5:7b"], modelFound: true });
    case "ai_words":
      return ok<WordsIntent>(ruleIntent(String(args.text ?? "")));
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
