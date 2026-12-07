import type { Track } from "@/api/types";

/** How «Мои файлы» lays its wall out: one wall, only the liked, or one per album or artist. */
export type LocalLayout = "all" | "liked" | "albums" | "artists";

export interface TrackGroup {
  /** The album's or artist's name as written; `""` for tracks without one. */
  name: string;
  tracks: Track[];
}

/** An own track's album: kept where SoundCloud keeps a description. */
export function albumOf(track: Track): string {
  return track.description?.trim() ?? "";
}

export function artistOf(track: Track): string {
  return track.user?.username.trim() ?? "";
}

/**
 * The tracks by album or artist: named groups A→Я (case and «ё» ignored,
 * names that differ only so are one group), each in the order it came in,
 * and the nameless ones last.
 */
export function groupTracks(tracks: readonly Track[], by: "albums" | "artists"): TrackGroup[] {
  const nameOf = by === "albums" ? albumOf : artistOf;
  const groups = new Map<string, TrackGroup>();
  for (const track of tracks) {
    const name = nameOf(track);
    const key = name.toLocaleLowerCase("ru").replaceAll("ё", "е");
    const group = groups.get(key);
    if (group) group.tracks.push(track);
    else groups.set(key, { name, tracks: [track] });
  }
  const collator = new Intl.Collator(["ru", "en"], { sensitivity: "base", numeric: true });
  return [...groups.values()].sort((a, b) => {
    if (!a.name !== !b.name) return a.name ? -1 : 1;
    return collator.compare(a.name, b.name);
  });
}
