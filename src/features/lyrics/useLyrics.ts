import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { lyrics as findLyrics, type Lyrics } from "@/api/lyrics";
import type { Track } from "@/api/types";
import { trusted, useAiNames } from "@/features/ai/names";
import {
  CLOSE_SECONDS,
  fitLines,
  fitRatio,
  type Line,
  parseLrc,
  plainLines,
} from "@/features/lyrics/lrc";
import { useLyricsShift } from "@/features/lyrics/shift";
import { cleanName } from "@/features/names/clean";
import { useNames } from "@/features/names/store";

/** What the lyrics sheet shows for a track. */
export type LyricsView =
  | { kind: "loading" }
  | { kind: "none"; asked: string }
  | { kind: "instrumental" }
  | {
      kind: "synced";
      lines: Line[];
      found: Lyrics;
      trackId: number;
      /** How much the timed song was stretched to fit this upload (1.25); null when it was not. */
      stretched: number | null;
      /** Seconds the lines were moved by hand. */
      shift: number;
    }
  | { kind: "plain"; lines: string[]; found: Lyrics; offTime: boolean }
  | { kind: "error"; error: unknown };

/**
 * A track's lyrics, looked up by its real name (re-uploads are found by the
 * song, not by «… (ПРЕМЬЕРА) [HQ]»). When this upload is longer or shorter
 * than the song LRCLIB timed (a «slowed» or «sped up» version), the lines are
 * stretched by the same ratio; past what stretching can do they are dropped
 * to plain. A nudge made by hand moves them either way.
 */
export function useLyrics(track: Track | null): LyricsView {
  const known = useNames((s) => s.known);
  const guess = useAiNames((s) => (track ? s.names.get(track.id) : undefined));
  const name = useMemo(() => {
    if (!track) return null;
    const uploader = track.user?.username ?? "";
    // A sure model's name for a re-upload the rules could not read finds the song better.
    return trusted(guess, track.title, uploader) ?? cleanName(track.title, uploader, known);
  }, [track, known, guess]);
  const seconds = track ? track.fullDurationMs / 1000 : 0;
  const shift = useLyricsShift((s) => (track ? (s.shifts[track.id] ?? 0) : 0));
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
    const stretched = fitRatio(found.duration, seconds);
    const offTime = stretched === null && Math.abs(found.duration - seconds) > CLOSE_SECONDS;
    if (found.synced && !offTime) {
      const lines = parseLrc(found.synced);
      if (lines.length > 0) {
        return {
          kind: "synced",
          lines: fitLines(lines, stretched ?? 1, shift),
          found,
          trackId: track.id,
          stretched,
          shift,
        };
      }
    }
    const text =
      found.plain ??
      (found.synced
        ? parseLrc(found.synced)
            .map((l) => l.text)
            .join("\n")
        : "");
    return { kind: "plain", lines: plainLines(text), found, offTime };
  }, [track, name, query.isPending, query.isError, query.error, query.data, seconds, shift]);
}
