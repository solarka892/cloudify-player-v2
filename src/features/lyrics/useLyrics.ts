import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { lyrics as findLyrics, type Lyrics } from "@/api/lyrics";
import type { Track } from "@/api/types";
import { type Line, parseLrc, plainLines } from "@/features/lyrics/lrc";
import { cleanName } from "@/features/names/clean";
import { useNames } from "@/features/names/store";

/** What the lyrics sheet shows for a track. */
export type LyricsView =
  | { kind: "loading" }
  | { kind: "none"; asked: string }
  | { kind: "instrumental" }
  | { kind: "synced"; lines: Line[]; found: Lyrics }
  | { kind: "plain"; lines: string[]; found: Lyrics; offTime: boolean }
  | { kind: "error"; error: unknown };

/**
 * A track's lyrics, looked up by its real name (re-uploads are found by the
 * song, not by «… (ПРЕМЬЕРА) [HQ]»). Synced ones are dropped to plain when
 * this upload is much longer or shorter than the song LRCLIB timed: a
 * «slowed» version would sing out of time.
 */
export function useLyrics(track: Track | null): LyricsView {
  const known = useNames((s) => s.known);
  const name = useMemo(
    () => (track ? cleanName(track.title, track.user?.username ?? "", known) : null),
    [track, known],
  );
  const seconds = track ? track.fullDurationMs / 1000 : 0;
  const query = useQuery({
    queryKey: ["lyrics", track?.id, name?.artist, name?.title],
    queryFn: () => findLyrics(track?.id ?? 0, name?.artist ?? "", name?.title ?? "", seconds),
    enabled: track !== null && name !== null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  return useMemo((): LyricsView => {
    if (!track || !name) return { kind: "loading" };
    if (query.isPending) return { kind: "loading" };
    if (query.isError) return { kind: "error", error: query.error };
    const found = query.data;
    if (!found) return { kind: "none", asked: `${name.artist} — ${name.title}` };
    if (found.instrumental && !found.synced && !found.plain) return { kind: "instrumental" };
    const offTime = Math.abs(found.duration - seconds) > 4;
    if (found.synced && !offTime) {
      const lines = parseLrc(found.synced);
      if (lines.length > 0) return { kind: "synced", lines, found };
    }
    const text =
      found.plain ??
      (found.synced
        ? parseLrc(found.synced)
            .map((l) => l.text)
            .join("\n")
        : "");
    return { kind: "plain", lines: plainLines(text), found, offTime };
  }, [track, name, query.isPending, query.isError, query.error, query.data, seconds]);
}
