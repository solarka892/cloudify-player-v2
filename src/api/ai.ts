import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/ai.rs: the optional AI layer, by the
// person's own key or a local Ollama. The key never comes back here — only
// whether there is one.

export type AiKind = "ollama" | "openai" | "anthropic";
export type AiTask = "words" | "names" | "describe" | "transcribe";

/** Mirrors `ai::Config`. */
export interface AiConfig {
  /** `null`: no AI, the app plays by its rules. */
  kind: AiKind | null;
  baseUrl: string;
  model: string;
  /** OpenAI-compatible only: the model `/audio/transcriptions` is asked with. */
  transcribeModel: string;
  /** What an OpenAI-compatible service charges, in US dollars. */
  prices: { inputPerMillion: number; outputPerMillion: number; audioPerMinute: number };
  /** The most a paid provider may cost in a calendar month, in US dollars. */
  capUsd: number;
  consent: Record<AiTask, boolean>;
}

/** This month's use. Mirrors `ai::Ledger`. */
export interface AiUsage {
  month: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  audioSeconds: number;
  costUsd: number;
}

/** The settings screen's view. Mirrors `AiView`. */
export interface AiView {
  config: AiConfig;
  hasKey: boolean;
  usage: AiUsage;
  /** The monthly cap applies. */
  paid: boolean;
  /** The provider can hear audio. */
  transcribes: boolean;
  /** The provider is this computer: nothing leaves it. */
  staysHere: boolean;
  /** Where requests go. */
  host: string;
  /** Answers kept on this computer. */
  kept: number;
}

/** Why the rules took over instead of the model. */
export type AiReason =
  | "off"
  | "consent"
  | "no-key"
  | "keychain"
  | "cap"
  | "network"
  | "key"
  | "rate-limited"
  | "api"
  | "answer"
  | "unsupported"
  | "insecure"
  | "address"
  | "storage"
  | "too-big";

/** An answer, or why the app keeps to its rules. Mirrors `Outcome<T>`. */
export type AiOutcome<T> =
  | { status: "ok"; value: T }
  | { status: "fallback"; reason: AiReason; detail: string };

/** The selection's controls for what the person wrote. Mirrors `words::Intent`. */
export interface WordsIntent {
  /** −1 calmer … +1 harder. */
  hard: number;
  /** −1 lighter … +1 darker. */
  dark: number;
  activity: "work" | "reading" | "running" | "road" | "sleep" | null;
  /** −1 only familiar … +1 only new; `null`: not said. */
  newness: number | null;
  understood: boolean;
}

/** An upload to name: only these two strings leave the app. Mirrors `names::Ask`. */
export interface NameAsk {
  trackId: number;
  title: string;
  uploader: string;
}

/** The model's guess at a real name. Mirrors `names::Guess`. */
export interface AiName {
  trackId: number;
  artist: string;
  title: string;
  tags: string[];
  /** 0 … 1. */
  confidence: number;
}

/** A fresh track to describe. Mirrors `describe::Ask`. */
export interface DescribeAsk {
  trackId: number;
  title: string;
  uploader: string;
  genre: string | null;
  tags: string[];
  description: string | null;
}

/** How a track probably sounds, from the words around it. Mirrors `describe::Description`. */
export interface TrackDescription {
  trackId: number;
  /** 0 calm … 1 intense. */
  energy: number;
  /** 0 light, happy … 1 dark, sad. */
  darkness: number;
  /** ISO 639-1, `none` (no words) or `unknown`. */
  language: string;
  genre: string;
  mood: string;
  confidence: number;
}

/** Words a machine heard in a track. Mirrors `Transcript`. */
export interface Transcript {
  text: string;
  model: string;
  at: number;
}

export interface AiCheck {
  models: string[];
  modelFound: boolean;
}

export function aiSettings(): Promise<AiView> {
  return call<AiView>("ai_settings");
}

export function saveAiSettings(config: AiConfig): Promise<AiView> {
  return call<AiView>("ai_save_settings", { config });
}

/** Puts the key in the system keychain; an empty one deletes it. */
export function setAiKey(key: string): Promise<AiView> {
  return call<AiView>("ai_set_key", { key });
}

/** Asks the provider for its models: the address, the key and the model work. */
export function checkAi(): Promise<AiOutcome<AiCheck>> {
  return call<AiOutcome<AiCheck>>("ai_check");
}

export function aiWords(text: string): Promise<AiOutcome<WordsIntent>> {
  return call<AiOutcome<WordsIntent>>("ai_words", { text });
}

export function aiNames(items: NameAsk[]): Promise<AiOutcome<AiName[]>> {
  return call<AiOutcome<AiName[]>>("ai_names", { items });
}

export function aiDescribe(items: DescribeAsk[]): Promise<AiOutcome<TrackDescription[]>> {
  return call<AiOutcome<TrackDescription[]>>("ai_describe", { items });
}

/** Kept descriptions only: no model, no network. */
export function aiDescriptions(trackIds: number[]): Promise<TrackDescription[]> {
  return call<TrackDescription[]>("ai_descriptions", { trackIds });
}

export function aiTranscript(trackId: number): Promise<Transcript | null> {
  return call<Transcript | null>("ai_transcript", { trackId });
}

/** Only on the person's press: the track's audio goes to the provider. */
export function aiTranscribe(trackId: number, seconds: number): Promise<AiOutcome<Transcript>> {
  return call<AiOutcome<Transcript>>("ai_transcribe", { trackId, seconds });
}

/** Forgets every answer the model gave; resolves to how many there were. */
export function forgetAi(): Promise<number> {
  return call<number>("ai_forget");
}
