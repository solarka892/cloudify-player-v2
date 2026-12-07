import type { Playlist, Selection } from "@/api/types";
import { fold } from "@/features/library/filter";
import { tr, type Words, wordsIn } from "@/i18n";
import { LANGS } from "@/i18n/lang";

// The genres the app offers by name, and how a genre or any tag becomes a
// page. A genre's `tag` is what SoundCloud matches its tracks by (its own
// genre names, lowercase; every one was checked live on 2026-12-07 to find
// tracks both newest-first and most-played); `trending` is the end of its
// «Trending by genre» playlist's URN, for the genres the home page has one for.

export type GenreId = keyof Words["genres"]["names"];

export interface Genre {
  id: GenreId;
  tag: string;
  trending?: string;
}

/** Most listened first, roughly; the home page shows the first ones folded. */
export const GENRES: readonly Genre[] = [
  { id: "hip-hop", tag: "hip-hop & rap", trending: "hip-hop" },
  { id: "trap", tag: "trap", trending: "trap" },
  { id: "pop", tag: "pop", trending: "pop" },
  { id: "electronic", tag: "electronic", trending: "electronic" },
  { id: "house", tag: "house", trending: "house" },
  { id: "phonk", tag: "phonk" },
  { id: "rnb", tag: "r&b & soul", trending: "r-n-b" },
  { id: "indie", tag: "indie", trending: "indie" },
  { id: "rock", tag: "rock", trending: "rock" },
  { id: "alternative-rock", tag: "alternative rock", trending: "alternative-rock" },
  { id: "alternative-hip-hop", tag: "alternative hip hop", trending: "alternative-hip-hop" },
  { id: "dubstep", tag: "dubstep", trending: "dubstep" },
  { id: "deep-house", tag: "deep house" },
  { id: "techno", tag: "techno" },
  { id: "drum-and-bass", tag: "drum & bass" },
  { id: "dance-edm", tag: "dance & edm" },
  { id: "trance", tag: "trance" },
  { id: "ambient", tag: "ambient", trending: "ambient" },
  { id: "lofi", tag: "lofi" },
  { id: "metal", tag: "metal", trending: "metal" },
  { id: "hardcore", tag: "hardcore", trending: "hardcore" },
  { id: "folk", tag: "folk & singer-songwriter", trending: "folk" },
  { id: "jazz-blues", tag: "jazz & blues" },
  { id: "classical", tag: "classical" },
  { id: "soundtrack", tag: "soundtrack" },
  { id: "piano", tag: "piano" },
  { id: "latin", tag: "latin", trending: "latin" },
  { id: "reggaeton", tag: "reggaeton" },
  { id: "reggae", tag: "reggae", trending: "reggae" },
  { id: "dancehall", tag: "dancehall", trending: "dancehall" },
  { id: "afrobeat", tag: "afrobeat", trending: "afrobeat" },
  { id: "disco", tag: "disco" },
  { id: "country", tag: "country" },
  { id: "world", tag: "world" },
  { id: "drill", tag: "drill" },
  { id: "hyperpop", tag: "hyperpop" },
];

/**
 * What a genre page is opened with: a genre or a tag as it was written
 * («Deep House» from a track, «lofi» from its tags). The page works out the
 * rest, so the same genre is one page however it was reached.
 */
export interface GenreRef {
  tag: string;
}

/** The tag as SoundCloud matches it: trimmed, one space between words, lowercase. */
export function normalTag(tag: string): string {
  return tag.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * The known genre a tag means, if any: by its tag («hip-hop & rap»), its id
 * («hip-hop») or its name in any language («Хаус», «R&B & Soul»).
 */
export function genreOf(tag: string): Genre | null {
  const wanted = normalTag(tag);
  const folded = fold(wanted);
  if (!folded) return null;
  return (
    GENRES.find(
      (genre) =>
        genre.id === wanted ||
        fold(genre.tag) === folded ||
        LANGS.some((lang) => fold(wordsIn(lang.id).genres.names[genre.id]) === folded),
    ) ?? null
  );
}

/** One page per genre: the key the page, the history and the cache know it by. */
export function genreKey(ref: GenreRef): string {
  return genreOf(ref.tag)?.tag ?? normalTag(ref.tag);
}

/** What the page is called: a known genre's name in these words, else the tag as written. */
export function genreName(ref: GenreRef, t: Words = tr()): string {
  const known = genreOf(ref.tag);
  return known ? t.genres.names[known.id] : ref.tag.trim().replace(/\s+/g, " ");
}

/**
 * SoundCloud's search finds a tag only in Latin letters (2026-12-07): «phonk»
 * finds half a million tracks, «русский рэп» none, though its newest tracks
 * come all the same. Digits, signs and accented Latin count as Latin.
 */
export function searchable(tag: string): boolean {
  return !/\p{L}/u.test(tag.replace(/[\p{Script=Latin}]/gu, ""));
}

/** The «Trending by genre» playlist URN for a genre that has one. */
export function trendingUrn(genre: Genre): string | null {
  return genre.trending ? `soundcloud:system-playlists:trending-by-genre:${genre.trending}` : null;
}

/** The genre's trending playlist among SoundCloud's home rows, if the rows carry it. */
export function trendingIn(rows: readonly Selection[], genre: Genre | null): Playlist | null {
  const urn = genre ? trendingUrn(genre) : null;
  if (!urn) return null;
  for (const row of rows) {
    const found = row.playlists.find((playlist) => playlist.urn === urn);
    if (found) return found;
  }
  return null;
}

/** Every word a genre answers to in the command line: its tag, its id and its names. */
export function genreAliases(genre: Genre): string[] {
  return [
    ...new Set([
      genre.tag,
      genre.id.replace(/-/g, " "),
      ...LANGS.map((lang) => wordsIn(lang.id).genres.names[genre.id]),
    ]),
  ];
}

export type GenreTab = "trending" | "recent" | "popular";

/**
 * The tabs a genre has, and which one opens first: the trending playlist when
 * there is one, else the most played — or the newest, for a tag SoundCloud's
 * search cannot find (not in Latin letters).
 */
export function genreTabs(
  trending: boolean,
  latin: boolean,
): { tabs: GenreTab[]; first: GenreTab } {
  const tabs: GenreTab[] = trending ? ["trending", "recent", "popular"] : ["recent", "popular"];
  return { tabs, first: trending ? "trending" : latin ? "popular" : "recent" };
}
