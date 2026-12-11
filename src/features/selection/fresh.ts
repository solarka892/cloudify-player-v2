import { create } from "zustand";
import type { DiaryTaste, DiaryWindow } from "@/api/types";
import { OUTCOME } from "@/features/selection/taste";

// «Сбросить подборку»: the selection forgets what it learned and learns again
// from that moment on. The diary itself keeps every play — its page, its
// statistics — only the selection stops reading what came before. Kept in the
// window's storage, like the selection's settings.

const KEY = "cloudify.selection.learnFrom";

/** The word typed to say yes: a reset takes away everything learned, so it is not one click. */
export const START_OVER_WORD = "cloudify";

/** Whether what was typed is the word: case and the spaces around it do not count. */
export function saysStartOver(typed: string): boolean {
  return typed.trim().toLowerCase() === START_OVER_WORD;
}

function saved(): number | null {
  try {
    const value = Number(localStorage.getItem(KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

interface FreshStore {
  /** Plays before this moment (ms) teach the selection nothing; `null`: all of them do. */
  learnFrom: number | null;
  set: (learnFrom: number | null) => void;
}

export const useFresh = create<FreshStore>()((set) => ({
  learnFrom: saved(),
  set: (learnFrom) => {
    set({ learnFrom });
    try {
      if (learnFrom === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, String(learnFrom));
    } catch {
      // Storage unavailable: the reset holds for this run.
    }
  },
}));

const emptied = (window: DiaryWindow, from: number): DiaryWindow =>
  window.to < from ? { ...window, tracks: [] } : window;

/**
 * The diary as the selection reads it after a reset: only the plays from
 * `learnFrom` on, and what they say (what was heard out, the favourites heard
 * out more than once). Last winter and a year ago are before any recent reset,
 * so they are empty until the diary has them again.
 */
export function sinceReset(diary: DiaryTaste, learnFrom: number | null): DiaryTaste {
  if (learnFrom === null) return diary;
  const plays = diary.plays.filter((row) => row[2] >= learnFrom);
  const heardOut = new Map<number, number>();
  for (const row of plays) {
    if (row[3] === OUTCOME.finished || row[3] === OUTCOME.again) {
      heardOut.set(row[0], (heardOut.get(row[0]) ?? 0) + 1);
    }
  }
  return {
    ...diary,
    plays,
    since: diary.since === null ? null : Math.max(diary.since, learnFrom),
    finished: diary.finished.filter((one) => one.at >= learnFrom),
    winter: emptied(diary.winter, learnFrom),
    yearAgo: emptied(diary.yearAgo, learnFrom),
    kept: diary.kept.filter((track) => (heardOut.get(track.id) ?? 0) >= 2),
  };
}
