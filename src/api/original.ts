import { call } from "@/api/invoke";

/** The artist's own file, saved into the computer's Downloads folder. */
export interface SavedOriginal {
  name: string;
  path: string;
}

/** Saves the artist's original of a track (only when the artist allows downloads). */
export function downloadOriginal(trackId: number): Promise<SavedOriginal> {
  return call<SavedOriginal>("download_original", { trackId });
}

/** Shows a saved original in Finder / Explorer. */
export function revealOriginal(path: string): Promise<void> {
  return call<void>("reveal_original", { path });
}
