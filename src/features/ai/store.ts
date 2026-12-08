import { create } from "zustand";
import { type AiTask, type AiView, aiSettings } from "@/api/ai";

// How the AI layer is set up, as Rust last said: read once, on the first
// need (the settings, the lyrics sheet, a doubtful name), and replaced by
// every save. The key itself never comes here — only whether there is one.

interface AiStore {
  /** `null` until read (or when it cannot be read: then there is simply no AI). */
  view: AiView | null;
  set: (view: AiView) => void;
}

export const useAi = create<AiStore>()((set) => ({
  view: null,
  set: (view) => set({ view }),
}));

let reading: Promise<AiView | null> | null = null;

/** The setup, read from Rust the first time it is needed. */
export function ensureAi(): Promise<AiView | null> {
  const known = useAi.getState().view;
  if (known) return Promise.resolve(known);
  reading ??= aiSettings()
    .then((view) => {
      useAi.getState().set(view);
      return view;
    })
    .catch(() => {
      // Unreadable: no AI this time; the next need asks again.
      reading = null;
      return null;
    });
  return reading;
}

/** Whether `task` may go to the model now: a provider, the person's consent, a key where one is needed. */
export function aiReady(view: AiView | null, task: AiTask): boolean {
  if (!view?.config.kind) return false;
  if (!view.config.consent[task]) return false;
  if (view.config.kind === "anthropic" && !view.hasKey) return false;
  if (task === "transcribe" && !view.transcribes) return false;
  return true;
}

/** The same, following the store (for components). */
export function useAiReady(task: AiTask): boolean {
  return useAi((s) => aiReady(s.view, task));
}
