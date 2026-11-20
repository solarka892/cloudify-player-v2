import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/lyrics.rs.

/** Lyrics as LRCLIB has them. Mirrors `lyrics::Lyrics`. */
export interface Lyrics {
  /** LRC: `[mm:ss.xx] line`, when LRCLIB has them in time. */
  synced: string | null;
  plain: string | null;
  /** The song has no words. */
  instrumental: boolean;
  /** How LRCLIB names what it found. */
  artist: string;
  title: string;
  /** Seconds. */
  duration: number;
}

/** The track's lyrics by its real name and length; `null` when LRCLIB has none that fit. */
export function lyrics(
  trackId: number,
  artist: string,
  title: string,
  seconds: number,
): Promise<Lyrics | null> {
  return call<Lyrics | null>("lyrics", { trackId, artist, title, seconds });
}

/** Forgets every lookup; resolves to how many there were. */
export function forgetLyrics(): Promise<number> {
  return call<number>("lyrics_forget");
}
