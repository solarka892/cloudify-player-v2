import { create } from "zustand";

// An own file is not on SoundCloud, so SoundCloud cannot hold its like: the
// heart is kept here, on this computer, by the file's id, with when it was
// put. It lights up like any other heart, «Мои файлы» can show only the liked
// ones, and «Лайки» takes them in among SoundCloud's by that time.

const KEY = "cloudify.local.liked";

interface Liked {
  ids: ReadonlySet<number>;
  /** When each was liked (ISO); hearts kept before the time was kept have none. */
  at: Readonly<Record<number, string>>;
}

/** Reads what was kept: `[{ id, at }]`, or the plain ids kept before. */
export function parseLiked(text: string | null): Liked {
  const ids = new Set<number>();
  const at: Record<number, string> = {};
  try {
    const raw: unknown = JSON.parse(text ?? "[]");
    if (!Array.isArray(raw)) return { ids, at };
    for (const one of raw) {
      if (Number.isSafeInteger(one)) ids.add(one as number);
      else if (one && typeof one === "object" && Number.isSafeInteger(one.id)) {
        ids.add(one.id);
        if (typeof one.at === "string") at[one.id] = one.at;
      }
    }
  } catch {
    // Unreadable: no hearts, as on a first run.
  }
  return { ids, at };
}

function write({ ids, at }: Liked) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids].map((id) => ({ id, at: at[id] ?? null }))));
  } catch {
    // Storage unavailable: the heart holds for this run.
  }
}

function read(): Liked {
  try {
    return parseLiked(localStorage.getItem(KEY));
  } catch {
    return parseLiked(null);
  }
}

/** Returns a new set with `id` in or out. */
export function toggled(ids: ReadonlySet<number>, id: number, on: boolean): ReadonlySet<number> {
  const next = new Set(ids);
  if (on) next.add(id);
  else next.delete(id);
  return next;
}

export const useLocalLikes = create<
  Liked & {
    set: (id: number, on: boolean) => void;
  }
>()((set) => ({
  ...read(),
  set: (id, on) =>
    set((s) => {
      if (s.ids.has(id) === on) return s;
      const ids = toggled(s.ids, id, on);
      const at = { ...s.at };
      if (on) at[id] = new Date().toISOString();
      else delete at[id];
      write({ ids, at });
      return { ids, at };
    }),
}));
