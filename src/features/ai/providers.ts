import type { AiConfig, AiKind, AiService } from "@/api/ai";

// Who answers, as one choice: off, a kind (Ollama, Anthropic, an
// OpenAI-compatible address typed in) or a known service. Rust keeps the
// kind and the service apart (`ai::Config`); the settings show them as one row.

export type AiProvider = "off" | AiKind | AiService;

/** On this computer, free. */
export const HERE: readonly AiProvider[] = ["off", "ollama", "lmstudio", "llamacpp"];
/** In the cloud, by the person's key. */
export const CLOUD: readonly AiProvider[] = [
  "gemini",
  "openrouter",
  "deepseek",
  "mistral",
  "groq",
  "moonshot",
  "qwen",
  "yandex",
  "anthropic",
  "openai",
];

const KINDS: readonly string[] = ["ollama", "openai", "anthropic"] satisfies AiKind[];

export function providerOf(config: Pick<AiConfig, "kind" | "service">): AiProvider {
  if (!config.kind) return "off";
  if (config.kind === "openai" && config.service) return config.service;
  return config.kind;
}

/** A local server: no key, no prices. */
export function isLocal(provider: AiProvider): boolean {
  return provider === "ollama" || provider === "lmstudio" || provider === "llamacpp";
}

/** The patch that switches to `provider`, starting from its own address and model. */
export function choose(provider: AiProvider): Partial<AiConfig> {
  const fresh = { baseUrl: "", model: "", transcribeModel: "", folder: "" };
  if (provider === "off") return { kind: null, service: null, ...fresh };
  if (KINDS.includes(provider)) return { kind: provider as AiKind, service: null, ...fresh };
  return { kind: "openai", service: provider as AiService, ...fresh };
}
