import { create } from "zustand";

// Whether the command line is open, what it opens with, and what was run from
// it lately («Недавнее»). The runs stay on this computer (localStorage), like
// the recent searches.

/** A row run from the line, by its id: a command, a place or a track. */
export interface Ran {
  id: string;
  at: number;
}

const KEY = "cloudify.command.recent";
const MAX = 12;

function loadRan(): Ran[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved
      .filter(
        (r): r is Ran =>
          typeof r === "object" &&
          r !== null &&
          typeof (r as Ran).id === "string" &&
          typeof (r as Ran).at === "number",
      )
      .slice(0, MAX);
  } catch {
    return [];
  }
}

function saveRan(ran: readonly Ran[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ran));
  } catch {
    // Storage can be full or blocked; «Недавнее» then lives until the app closes.
  }
}

/** `id` first, without its older copy, at most twelve. */
export function remembered(ran: readonly Ran[], id: string, at: number): Ran[] {
  return [{ id, at }, ...ran.filter((r) => r.id !== id)].slice(0, MAX);
}

interface CommandState {
  open: boolean;
  /** What the field holds when the line opens: the search the top bar shows, or nothing. */
  text: string;
  ran: Ran[];
  show: (text?: string) => void;
  hide: () => void;
  remember: (id: string) => void;
}

export const useCommand = create<CommandState>()((set, get) => ({
  open: false,
  text: "",
  ran: loadRan(),
  show: (text = "") => set({ open: true, text }),
  hide: () => set({ open: false }),
  remember: (id) => {
    const ran = remembered(get().ran, id, Date.now());
    saveRan(ran);
    set({ ran });
  },
}));
