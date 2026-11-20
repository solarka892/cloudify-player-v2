import type { Playlist, Selection } from "@/api/types";
import { tr, type Words } from "@/i18n";

// SoundCloud's own rows on the home page, in Cloudify's words. SoundCloud names
// its rows in English; a row it is known to send gets a name of ours (in the
// chosen language: `t.home.rows`), and a row nobody has seen yet keeps
// SoundCloud's own title rather than a guess.

type Row = keyof Words["home"]["rows"];

/** The rows SoundCloud's home page was seen with (2026-11, without a session), by URN. */
const BY_URN: Readonly<Record<string, Row>> = {
  "soundcloud:selections:buzzing": "buzzing",
  "soundcloud:selections:personalised-curated-global": "curated",
  "soundcloud:selections:trending-by-genre-playlists": "trending",
};

/**
 * The same rows by their English title, for when the URN differs (another
 * country, a signed-in page), and the rows a signed-in home page is believed
 * to carry. Each is a translation of the title itself, so a match is never wrong.
 */
const BY_TITLE: readonly (readonly [RegExp, Row])[] = [
  [/^artists to watch out for$/i, "buzzing"],
  [/^curated by soundcloud$/i, "curated"],
  [/^trending by genre$/i, "trending"],
  [/^more of what you like$/i, "more"],
  // «Made for solarka»: the name after «for» is the listener's own.
  [/^made for\s/i, "madeFor"],
  [/^mixed for\s/i, "mixedFor"],
  [/^discover with stations$/i, "stations"],
];

/** A row's name on the shelf: ours when the row is known, else SoundCloud's. */
export function rowTitle(row: Pick<Selection, "id" | "title">, t: Words = tr()): string {
  const known = BY_URN[row.id];
  if (known) return t.home.rows[known];
  const title = row.title.trim();
  for (const [pattern, name] of BY_TITLE) if (pattern.test(title)) return t.home.rows[name];
  return title || t.home.fromSoundCloud;
}

/** Under a tile's title: how many tracks it holds («50 треков»), else whose it is. */
export function shelfLine(playlist: Playlist, t: Words = tr()): string {
  const n = playlist.trackCount;
  if (n > 0) return t.common.tracks(n);
  return playlist.user?.username ?? "";
}
