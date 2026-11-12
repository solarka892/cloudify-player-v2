import type { Playlist, Selection } from "@/api/types";
import { formatCount, plural } from "@/ui/format";

// SoundCloud's own rows on the home page, in Cloudify's words. SoundCloud names
// its rows in English; a row it is known to send gets a Russian name, and a
// row nobody has seen yet keeps SoundCloud's own title rather than a guess.

/** The rows SoundCloud's home page was seen with (2026-11, without a session), by URN. */
const BY_URN: Readonly<Record<string, string>> = {
  "soundcloud:selections:buzzing": "Артисты, за которыми стоит следить",
  "soundcloud:selections:personalised-curated-global": "Кураторские подборки",
  "soundcloud:selections:trending-by-genre-playlists": "Тренды по жанрам",
};

/**
 * The same rows by their English title, for when the URN differs (another
 * country, a signed-in page), and the rows a signed-in home page is believed
 * to carry. Each is a translation of the title itself, so a match is never wrong.
 */
const BY_TITLE: readonly (readonly [RegExp, string])[] = [
  [/^artists to watch out for$/i, "Артисты, за которыми стоит следить"],
  [/^curated by soundcloud$/i, "Кураторские подборки"],
  [/^trending by genre$/i, "Тренды по жанрам"],
  [/^more of what you like$/i, "Ещё того, что тебе нравится"],
  // «Made for solarka»: the name after «for» is the listener's own.
  [/^made for\s/i, "Собрано для тебя"],
  [/^mixed for\s/i, "Миксы для тебя"],
  [/^discover with stations$/i, "Станции SoundCloud"],
];

/** A row's name on the shelf: the Russian one when the row is known, else SoundCloud's. */
export function rowTitle(row: Pick<Selection, "id" | "title">): string {
  const known = BY_URN[row.id];
  if (known) return known;
  const title = row.title.trim();
  for (const [pattern, name] of BY_TITLE) if (pattern.test(title)) return name;
  return title || "От SoundCloud";
}

const TRACKS = ["трек", "трека", "треков"] as const;

/** Under a tile's title: how many tracks it holds («50 треков»), else whose it is. */
export function shelfLine(playlist: Playlist): string {
  const n = playlist.trackCount;
  if (n > 0) return `${formatCount(n)} ${plural(n, TRACKS)}`;
  return playlist.user?.username ?? "";
}
