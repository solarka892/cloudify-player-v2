import { afterEach, describe, expect, it } from "vitest";
import type { Playlist, Selection, Track } from "@/api/types";
import { placeKey } from "@/app/history";
import {
  GENRES,
  genreAliases,
  genreKey,
  genreName,
  genreOf,
  genreTabs,
  normalTag,
  searchable,
  trendingIn,
  trendingUrn,
} from "@/features/genres/catalog";
import { uniqueTracks } from "@/features/genres/queries";
import { tr, wordsIn } from "@/i18n";
import { useLang } from "@/i18n/lang";

afterEach(() => useLang.setState({ lang: "ru" }));

describe("the genre catalogue", () => {
  it("knows each genre once, by a lowercase tag, with a name in every language", () => {
    const ids = new Set(GENRES.map((genre) => genre.id));
    const tags = new Set(GENRES.map((genre) => genre.tag));
    expect(ids.size).toBe(GENRES.length);
    expect(tags.size).toBe(GENRES.length);
    for (const genre of GENRES) {
      expect(genre.tag).toBe(normalTag(genre.tag));
      expect(wordsIn("ru").genres.names[genre.id]).toBeTruthy();
      expect(wordsIn("en").genres.names[genre.id]).toBeTruthy();
    }
    // Every genre named has a place in the catalogue.
    expect(Object.keys(wordsIn("ru").genres.names).sort()).toEqual([...ids].sort());
  });

  it("finds a genre by its tag, its id or its name in any language and case", () => {
    expect(genreOf("Hip-hop & Rap")?.id).toBe("hip-hop");
    expect(genreOf("  deep   HOUSE ")?.id).toBe("deep-house");
    expect(genreOf("drum-and-bass")?.id).toBe("drum-and-bass");
    expect(genreOf("Хаус")?.id).toBe("house");
    expect(genreOf("R&B и соул")?.id).toBe("rnb");
    expect(genreOf("Folk & Singer-Songwriter")?.id).toBe("folk");
    expect(genreOf("chill")).toBeNull();
    expect(genreOf("  ")).toBeNull();
  });

  it("makes one page of a genre however it was reached", () => {
    expect(genreKey({ tag: "Хаус" })).toBe("house");
    expect(genreKey({ tag: "HOUSE" })).toBe("house");
    expect(genreKey({ tag: "  Chill   Vibes " })).toBe("chill vibes");
    expect(genreName({ tag: "house" })).toBe("Хаус");
    expect(genreName({ tag: "  Chill   Vibes " })).toBe("Chill Vibes");
    useLang.setState({ lang: "en" });
    expect(genreName({ tag: "Хаус" }, tr())).toBe("House");
  });

  it("knows which tags SoundCloud's search can find", () => {
    expect(searchable("hip-hop & rap")).toBe(true);
    expect(searchable("r&b & soul")).toBe(true);
    expect(searchable("música latina")).toBe(true);
    expect(searchable("2000s")).toBe(true);
    expect(searchable("русский рэп")).toBe(false);
    expect(searchable("j-pop 日本")).toBe(false);
  });

  it("takes a genre's trending playlist from SoundCloud's home rows", () => {
    const house = genreOf("house");
    const phonk = genreOf("phonk");
    expect(house && trendingUrn(house)).toBe("soundcloud:system-playlists:trending-by-genre:house");
    expect(phonk && trendingUrn(phonk)).toBeNull();
    const trending = { urn: "soundcloud:system-playlists:trending-by-genre:house" } as Playlist;
    const rows = [
      { id: "a", title: "Curated", description: null, playlists: [] },
      {
        id: "soundcloud:selections:trending-by-genre-playlists",
        title: "Trending by genre",
        description: null,
        playlists: [
          { urn: "soundcloud:system-playlists:trending-by-genre:trap" } as Playlist,
          trending,
        ],
      },
    ] satisfies Selection[];
    expect(trendingIn(rows, house)).toBe(trending);
    expect(trendingIn(rows, phonk)).toBeNull();
    expect(trendingIn([], house)).toBeNull();
    expect(trendingIn(rows, null)).toBeNull();
  });

  it("answers to its names in both languages in the command line", () => {
    const house = genreOf("house");
    expect(house && genreAliases(house)).toEqual(["house", "house", "Хаус", "House"]);
  });
});

describe("a genre page", () => {
  it("opens on what is trending, else the most played, else the newest", () => {
    expect(genreTabs(true, true)).toEqual({
      tabs: ["trending", "recent", "popular"],
      first: "trending",
    });
    expect(genreTabs(false, true)).toEqual({ tabs: ["recent", "popular"], first: "popular" });
    expect(genreTabs(false, false)).toEqual({ tabs: ["recent", "popular"], first: "recent" });
  });

  it("shows each track once across pages", () => {
    const t = (id: number) => ({ id }) as Track;
    expect(uniqueTracks([[t(1), t(2)], [t(2), t(3)], []]).map((x) => x.id)).toEqual([1, 2, 3]);
  });

  it("is one step of the history, whatever the genre was called", () => {
    const place = (tag: string) => ({
      tab: "library" as const,
      library: { kind: "genre" as const, genre: { tag }, from: "all" as const },
      settings: "look",
      search: { query: null, category: "all" as const, filters: {}, opened: null },
    });
    expect(placeKey(place("Хаус"))).toBe(placeKey(place("house")));
    expect(placeKey(place("house"))).not.toBe(placeKey(place("techno")));
    const found = {
      tab: "home" as const,
      library: { kind: "section" as const, section: "all" as const },
      settings: "look",
      search: {
        query: "rain",
        category: "all" as const,
        filters: {},
        opened: { kind: "genre" as const, genre: { tag: "Deep House" } },
      },
    };
    expect(placeKey(found)).toBe("search|rain|all|{}|genre:deep house");
  });
});
