import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/catalog.rs.

/** A song as the public catalogs name it. Mirrors `catalog::Original`. */
export interface Original {
  artist: string;
  title: string;
  album: string | null;
  /** A picture of the cover, large. */
  cover: string | null;
  /** «iTunes», «Deezer» or «MusicBrainz». */
  source: string;
  /** 0 … 1: how sure the match is. */
  confidence: number;
}

/**
 * The upload's original by the name and length asked with (`artist` empty
 * when the upload does not say); `null` when no catalog has one that fits.
 * Only called when the person turned the lookup on.
 */
export function catalogOriginal(
  trackId: number,
  artist: string,
  title: string,
  seconds: number,
): Promise<Original | null> {
  return call<Original | null>("catalog_original", { trackId, artist, title, seconds });
}

/** Forgets every lookup; resolves to how many there were. */
export function forgetCatalog(): Promise<number> {
  return call<number>("catalog_forget");
}
