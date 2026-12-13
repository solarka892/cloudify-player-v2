import { Channel } from "@tauri-apps/api/core";
import { isTauri } from "@/api/app";
import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/ai.rs: the optional AI layer, by the
// person's own key or a local Ollama. The key never comes back here — only
// whether there is one.

export type AiKind = "ollama" | "openai" | "anthropic";
export type AiTask = "words" | "names" | "describe" | "transcribe";
/** A known OpenAI-compatible service. Mirrors `ai::Service`. */
export type AiService =
  | "gemini"
  | "openrouter"
  | "deepseek"
  | "mistral"
  | "groq"
  | "moonshot"
  | "qwen"
  | "yandex"
  | "lmstudio"
  | "llamacpp";

/** Mirrors `ai::Config`. */
export interface AiConfig {
  /** `null`: no AI, the app plays by its rules. */
  kind: AiKind | null;
  /** A known service (with `openai` only); `null`: an address typed in by hand. */
  service: AiService | null;
  /** Yandex AI Studio's folder id. */
  folder: string;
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
  /** The provider refuses without a key. */
  needsKey: boolean;
  /** The provider takes a key at all (Ollama does not). */
  takesKey: boolean;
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
  | "folder"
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
  /** Start the selection from this track or artist, by name, or `"playing"`. */
  like?: string | null;
  /** «Больше такого» on the playing track. */
  more?: boolean;
  /** «Не то» on the playing track. */
  less?: boolean;
  /** An artist to leave out for today, by name, or `"playing"`. */
  hideArtist?: string | null;
  /** A genre to leave out for today, by name, or `"playing"`. */
  hideGenre?: string | null;
  /** What to do to each of the selection's sources; a missing one was not said. */
  sources?: Partial<Record<WordsSource, SourceAmount | null>>;
  /** Start the selection over (the app asks first). */
  reset?: boolean;
  understood: boolean;
}

/** The selection's sources, as the model names them. Mirrors `words::SOURCES`. */
export type WordsSource = "likes" | "history" | "winter" | "yearAgo" | "stations" | "related";
/** Off, less often, as usual, more often. Mirrors `words::AMOUNTS`. */
export type SourceAmount = "off" | "less" | "usual" | "more";
/** «Этот»: the playing track, its artist or its genre. Mirrors `words::PLAYING`. */
export const PLAYING = "playing";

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

/** A model's price where the provider says it (OpenRouter), in US dollars per million tokens. */
export interface AiModelPrice {
  id: string;
  inputPerMillion: number | null;
  outputPerMillion: number | null;
}

/** How far a model's download into Ollama got. Mirrors `ai::PullStep`. */
export interface AiPullStep {
  status: string;
  total: number | null;
  completed: number | null;
}

export interface AiCheck {
  models: string[];
  prices: AiModelPrice[];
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

/** Downloads `model` into the local Ollama, telling `onStep` how far it got. */
export function pullAiModel(
  model: string,
  onStep: (step: AiPullStep) => void,
): Promise<AiOutcome<null>> {
  // Outside the app window (the development stand-in) a plain object takes the steps.
  const progress = isTauri() ? new Channel<AiPullStep>() : { onmessage: onStep };
  progress.onmessage = onStep;
  return call<AiOutcome<null>>("ai_pull", { model, progress });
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

// --- «Помощник» ------------------------------------------------------------------

/** Mirrors `assistant::DOS`. */
export type StepKind =
  | "mix"
  | "mix_reset"
  | "play"
  | "pause"
  | "resume"
  | "next"
  | "previous"
  | "shuffle"
  | "repeat"
  | "volume"
  | "seek"
  | "speed"
  | "sleep"
  | "queue_add"
  | "queue_clear"
  | "radio"
  | "like"
  | "unlike"
  | "play_filter"
  | "playlist_create"
  | "playlist_add"
  | "playlist_delete"
  | "playlist_rename"
  | "follow"
  | "unfollow"
  | "repost"
  | "count"
  | "top"
  | "why"
  | "now"
  | "open"
  | "setting"
  | "say";

/** Which tracks a step is about. Mirrors `assistant::Filter`. */
export interface TrackFilter {
  from: "likes" | "played";
  /** `YYYY-MM-DD`, included. */
  since: string | null;
  until: string | null;
  artist: string | null;
  genre: string | null;
  title: string | null;
  neverFinished: boolean | null;
  longerThan: number | null;
  shorterThan: number | null;
  limit: number | null;
  oldest: boolean | null;
}

/** The selection's controls. Mirrors `assistant::Mix`. */
export interface MixIntent {
  hard: number;
  dark: number;
  activity: WordsIntent["activity"];
  newness: number | null;
  genres: string[];
  avoidGenres: string[];
  tags: string[];
  only: boolean;
  language: string | null;
  tempo: "slow" | "mid" | "fast" | null;
  like: string | null;
  more: boolean;
  less: boolean;
  hideArtist: string | null;
  sources: Partial<Record<WordsSource, SourceAmount | null>>;
}

/** One thing to do. Mirrors `assistant::Step`. */
export interface Step {
  do: StepKind;
  query: string | null;
  what: string | null;
  value: number | null;
  text: string | null;
  filter: TrackFilter | null;
  mix: MixIntent | null;
}

export interface AssistantPlan {
  reply: string;
  steps: Step[];
}

/** What the model is told about the moment. Mirrors `assistant::Context`. */
export interface AssistantContext {
  now: string;
  language: string;
  playing: string;
  playingFrom: string;
  page: string;
  playlists: string[];
  likes: number | null;
  genres: string[];
}

/** An earlier turn of the conversation. Mirrors `assistant::Turn`. */
export interface AssistantTurn {
  asked: string;
  replied: string;
}

export function aiAssistant(
  request: string,
  context: AssistantContext,
  earlier: AssistantTurn[],
): Promise<AiOutcome<AssistantPlan>> {
  return call<AiOutcome<AssistantPlan>>("ai_assistant", { request, context, earlier });
}
