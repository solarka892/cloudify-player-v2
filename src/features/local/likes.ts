import { create } from "zustand";

// An own file is not on SoundCloud, so SoundCloud cannot hold its like: the
// heart is kept here, on this computer, by the file's id. It lights up like
// any other heart and «Мои файлы» can show only the liked ones.

const KEY = "cloudify.local.liked";

function read(): ReadonlySet<number> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((id) => Number.isSafeInteger(id)) : []);
  } catch {
    return new Set();
  }
}

function write(ids: ReadonlySet<number>) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids]));
  } catch {
    // Storage unavailable: the heart holds for this run.
  }
}

/** Returns a new set with `id` in or out. */
export function toggled(ids: ReadonlySet<number>, id: number, on: boolean): ReadonlySet<number> {
  const next = new Set(ids);
  if (on) next.add(id);
  else next.delete(id);
  return next;
}

export const useLocalLikes = create<{
  ids: ReadonlySet<number>;
  set: (id: number, on: boolean) => void;
}>()((set) => ({
  ids: read(),
  set: (id, on) =>
    set((s) => {
      const ids = toggled(s.ids, id, on);
      write(ids);
      return { ids };
    }),
}));
