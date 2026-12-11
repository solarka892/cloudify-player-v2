import type { InfiniteData } from "@tanstack/react-query";
import { create } from "zustand";
import { type AssistantContext, type AssistantTurn, aiAssistant } from "@/api/ai";
import type { LikedTrack, Page, Playlist } from "@/api/types";
import { useTab } from "@/app/history";
import { queryClient } from "@/app/queryClient";
import { openAiSettings } from "@/features/ai/open";
import { tellSelection } from "@/features/ai/steer";
import { aiReady, ensureAi } from "@/features/ai/store";
import { type Action, type Card, runSteps } from "@/features/assistant/run";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useSearch } from "@/features/search/store";
import { useSelectionSession } from "@/features/selection/session";
import { locale, tr } from "@/i18n";
import { useLang } from "@/i18n/lang";

// «Помощник»: one conversation for the whole run of the app. Each request
// goes to the model with a short context and the last few turns; its plan is
// done step by step (`run.ts`) and every step leaves a card. Without a model
// the words still reach the selection by the rules, as the words field always
// did, and the answer offers to connect one.

export interface Message {
  id: number;
  /** `you`: what the person wrote; `me`: the answer. */
  who: "you" | "me";
  text: string;
  cards: Card[];
  /** The answer is still being thought about. */
  busy: boolean;
}

interface AssistantState {
  open: boolean;
  messages: Message[];
  show: (open?: boolean) => void;
  ask: (text: string) => Promise<void>;
  /** A card's button: what it did replaces the card's buttons, and its cards follow. */
  press: (message: number, card: number, action: Action) => Promise<void>;
  clear: () => void;
}

let ids = 0;
/** Turns the model hears again, to understand «а ещё грустнее». */
const TURNS = 6;

function cached<T>(key: string[]): T[] {
  const data = queryClient.getQueryData<InfiniteData<Page<T>>>(key);
  return data?.pages.flatMap((page) => page.items) ?? [];
}

/** What the model is told about now: short, and nothing it does not need. */
export function gatherContext(): AssistantContext {
  const now = new Date();
  const player = usePlayer.getState();
  const track = currentTrack(player);
  const source = player.source;
  const sourceTitle = source && "title" in source && source.title ? ` «${source.title}»` : "";
  const base = useSelectionSession.getState().base;
  const genres = new Map<string, number>();
  for (const one of base?.likes.slice(0, 500) ?? []) {
    const genre = (one.genre ?? "").trim().toLowerCase();
    if (genre) genres.set(genre, (genres.get(genre) ?? 0) + 1);
  }
  const likes = cached<LikedTrack>(["library", "likes", "all"]).length;
  const search = useSearch.getState().query;
  return {
    now: `${now.toLocaleDateString("en-CA")}, ${now.toLocaleDateString("en-US", { weekday: "long" })}, ${now.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}`,
    language: useLang.getState().lang,
    playing: track
      ? `${track.user?.username ?? ""} — ${track.title}${track.genre ? ` (${track.genre})` : ""}`
      : "",
    playingFrom: source ? `${source.kind}${sourceTitle}` : "",
    page: search ? `search «${search}»` : useTab.getState().tab,
    playlists: cached<Playlist>(["library", "playlists", "all"]).map((one) => one.title),
    likes: likes > 0 ? likes : null,
    genres: [...genres]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([genre]) => genre),
  };
}

function turns(messages: readonly Message[]): AssistantTurn[] {
  const out: AssistantTurn[] = [];
  for (let i = 0; i + 1 < messages.length; i++) {
    const asked = messages[i];
    const answer = messages[i + 1];
    if (asked?.who === "you" && answer?.who === "me" && !answer.busy) {
      out.push({ asked: asked.text, replied: answer.text });
    }
  }
  return out.slice(-TURNS);
}

/** Without a model: the selection by the rules, and a card that offers to connect one. */
async function byRules(text: string): Promise<{ text: string; cards: Card[] }> {
  const w = tr().assistant;
  const told = await tellSelection(text);
  const connect: Card = {
    kind: "done",
    text: w.connectHint,
    undo: {
      label: w.connect,
      run: () => {
        openAiSettings();
        useAssistant.getState().show(false);
        return undefined;
      },
    },
  };
  const action = told.action;
  const cards: Card[] = action
    ? [
        {
          kind: "done",
          text: told.line,
          undo: {
            label: action.label,
            run: () => {
              const next = action.run();
              return next ? [{ kind: "done", text: next.line }] : undefined;
            },
          },
        },
      ]
    : [{ kind: "done", text: told.line }];
  return { text: w.byRules, cards: [...cards, connect] };
}

async function answer(
  text: string,
  earlier: AssistantTurn[],
): Promise<{ text: string; cards: Card[] }> {
  const t = tr();
  const view = await ensureAi();
  if (!aiReady(view, "words")) return byRules(text);
  const outcome = await aiAssistant(text, gatherContext(), earlier).catch(() => null);
  if (outcome?.status !== "ok") {
    // The service's own words (short, the key blotted out in Rust) say what it disliked.
    const reason =
      outcome?.status === "fallback"
        ? `${t.ai.reasons[outcome.reason]}${outcome.detail ? ` (${outcome.detail.slice(0, 160)})` : ""}`
        : t.assistant.failed;
    const rules = await byRules(text);
    return { text: `${reason} ${t.assistant.triedRules}`, cards: rules.cards.slice(0, -1) };
  }
  const plan = outcome.value;
  const cards = await runSteps(plan.steps);
  return { text: plan.reply, cards };
}

export const useAssistant = create<AssistantState>()((set, get) => ({
  open: false,
  messages: [],
  show: (open) => set((s) => ({ open: open ?? !s.open })),
  ask: async (raw) => {
    const text = raw.trim().slice(0, 600);
    if (!text) return;
    const earlier = turns(get().messages);
    const mine: Message = { id: ++ids, who: "you", text, cards: [], busy: false };
    const reply: Message = { id: ++ids, who: "me", text: "", cards: [], busy: true };
    set((s) => ({ open: true, messages: [...s.messages, mine, reply] }));
    let result: { text: string; cards: Card[] };
    try {
      result = await answer(text, earlier);
    } catch {
      result = { text: tr().assistant.failed, cards: [] };
    }
    set((s) => ({
      messages: s.messages.map((one) =>
        one.id === reply.id ? { ...one, text: result.text, cards: result.cards, busy: false } : one,
      ),
    }));
  },
  press: async (message, card, action) => {
    // The card's buttons go at once, so a second press does nothing twice.
    const strip = (cards: Card[]): Card[] =>
      cards.map((one, i): Card => {
        if (i !== card) return one;
        if (one.kind === "ask") return { kind: "done", text: one.text };
        if (one.kind === "done") return { kind: "done", text: one.text };
        if (one.kind === "list") return { ...one, play: undefined };
        return one;
      });
    set((s) => ({
      messages: s.messages.map((one) =>
        one.id === message ? { ...one, cards: strip(one.cards) } : one,
      ),
    }));
    let more: Card[] = [];
    try {
      more = (await action.run()) ?? [];
    } catch {
      more = [{ kind: "fail", text: tr().assistant.stepFailed }];
    }
    if (more.length === 0) return;
    set((s) => ({
      messages: s.messages.map((one) => {
        if (one.id !== message) return one;
        const cards = [...one.cards];
        cards.splice(card + 1, 0, ...more);
        return { ...one, cards };
      }),
    }));
  },
  clear: () => set({ messages: [] }),
}));

/** «Отмена» on a question: it stays, without its buttons, and says so. */
export function dismiss(message: number, card: number) {
  const w = tr().assistant;
  useAssistant.setState((s) => ({
    messages: s.messages.map((one) =>
      one.id === message
        ? {
            ...one,
            cards: one.cards.map(
              (c, i): Card =>
                i === card ? { kind: "done", text: `${c.text} — ${w.cancelled}` } : c,
            ),
          }
        : one,
    ),
  }));
}
