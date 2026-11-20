import { afterEach, describe, expect, it } from "vitest";
import { isSystemPlaylist } from "@/api/home";
import type { FeedItem, Playlist, Track, TrackOrPlaylist, User } from "@/api/types";
import { feedRows, feedTracks, repostNames } from "@/features/home/feedRows";
import { rowTitle, shelfLine } from "@/features/home/selections";
import { useLang } from "@/i18n/lang";

function user(id: number, username = `user ${id}`): User {
  return {
    id,
    urn: `soundcloud:users:${id}`,
    username,
    fullName: null,
    permalinkUrl: null,
    avatarUrl: null,
    bannerUrl: null,
    description: null,
    city: null,
    countryCode: null,
    followersCount: null,
    followingsCount: null,
    trackCount: null,
    playlistCount: null,
    likesCount: null,
    verified: false,
  };
}

function track(id: number, by: User): TrackOrPlaylist {
  const one: Track = {
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `track ${id}`,
    permalinkUrl: null,
    artworkUrl: null,
    durationMs: 200_000,
    fullDurationMs: 200_000,
    user: by,
    genre: null,
    tags: [],
    description: null,
    createdAt: null,
    playbackCount: null,
    likesCount: null,
    repostsCount: null,
    commentCount: null,
    waveformUrl: null,
    access: {
      policy: "allow",
      monetization: "not-applicable",
      goPlus: false,
      preview: false,
      playable: true,
    },
    downloadable: false,
    license: null,
    labelName: null,
    purchaseUrl: null,
    purchaseTitle: null,
    private: false,
  };
  return { kind: "track", ...one };
}

function playlist(id: number, extra: Partial<Playlist> = {}): Playlist {
  return {
    id,
    urn: `soundcloud:playlists:${id}`,
    title: `playlist ${id}`,
    permalinkUrl: null,
    artworkUrl: null,
    isAlbum: false,
    user: user(193, "SoundCloud"),
    trackCount: 0,
    durationMs: 0,
    private: false,
    createdAt: null,
    likesCount: null,
    repostsCount: null,
    description: null,
    genre: null,
    tags: [],
    covers: [],
    ...extra,
  };
}

const posted = (item: TrackOrPlaylist, createdAt: string): FeedItem => ({
  createdAt,
  repostedBy: null,
  item,
});
const reposted = (item: TrackOrPlaylist, by: User, createdAt: string): FeedItem => ({
  createdAt,
  repostedBy: by,
  item,
});

describe("SoundCloud's rows on the home page", () => {
  afterEach(() => useLang.setState({ lang: "ru" }));

  it("are named in Russian when they are known", () => {
    expect(
      rowTitle({ id: "soundcloud:selections:buzzing", title: "Artists to watch out for" }),
    ).toBe("Артисты, за которыми стоит следить");
    expect(
      rowTitle({
        id: "soundcloud:selections:personalised-curated-global",
        title: "Curated by SoundCloud",
      }),
    ).toBe("Кураторские подборки");
    expect(
      rowTitle({
        id: "soundcloud:selections:trending-by-genre-playlists",
        title: "Trending by genre",
      }),
    ).toBe("Тренды по жанрам");
  });

  it("are known by their English title under another URN", () => {
    expect(
      rowTitle({ id: "soundcloud:selections:curated-de", title: "Curated by SoundCloud" }),
    ).toBe("Кураторские подборки");
    expect(rowTitle({ id: "x", title: "  trending by GENRE " })).toBe("Тренды по жанрам");
    expect(rowTitle({ id: "x", title: "More of what you like" })).toBe(
      "Ещё того, что тебе нравится",
    );
    expect(rowTitle({ id: "x", title: "Made for solarka" })).toBe("Собрано для тебя");
    expect(rowTitle({ id: "x", title: "Mixed for solarka" })).toBe("Миксы для тебя");
  });

  it("keep SoundCloud's own title when nobody has seen them yet", () => {
    expect(rowTitle({ id: "soundcloud:selections:new-thing", title: "Fresh Pressings" })).toBe(
      "Fresh Pressings",
    );
    expect(rowTitle({ id: "x", title: "Made for" })).toBe("Made for");
    expect(rowTitle({ id: "x", title: "   " })).toBe("От SoundCloud");
  });

  it("say under each tile how many tracks it holds", () => {
    expect(shelfLine(playlist(1, { trackCount: 50 }))).toBe("50 треков");
    expect(shelfLine(playlist(1, { trackCount: 1 }))).toBe("1 трек");
    expect(shelfLine(playlist(1, { trackCount: 149 }))).toBe("149 треков");
    expect(shelfLine(playlist(1))).toBe("SoundCloud");
    expect(shelfLine(playlist(1, { user: null }))).toBe("");
  });

  it("are named in English too, and still keep an unknown title", () => {
    useLang.setState({ lang: "en" });
    expect(rowTitle({ id: "x", title: "Made for solarka" })).toBe("Made for you");
    expect(rowTitle({ id: "soundcloud:selections:buzzing", title: "Buzzing" })).toBe(
      "Artists to watch out for",
    );
    expect(rowTitle({ id: "x", title: "Fresh Pressings" })).toBe("Fresh Pressings");
    expect(rowTitle({ id: "x", title: "" })).toBe("From SoundCloud");
    expect(shelfLine(playlist(1, { trackCount: 1 }))).toBe("1 track");
    expect(shelfLine(playlist(1, { trackCount: 1500 }))).toBe("1,500 tracks");
  });

  it("tell SoundCloud's own playlists by their URN", () => {
    expect(isSystemPlaylist({ urn: "soundcloud:system-playlists:trending-by-genre:house" })).toBe(
      true,
    );
    expect(isSystemPlaylist({ urn: "soundcloud:playlists:5" })).toBe(false);
    expect(isSystemPlaylist({ urn: "soundcloud:system-playlists:" })).toBe(false);
  });
});

describe("the feed", () => {
  const artist = user(1, "Kate NV");
  const masha = user(2, "Маша");
  const petya = user(3, "Петя");
  const vasya = user(4, "Вася");

  it("shows a track once, where it first comes, with everyone who reposted it", () => {
    const song = track(10, artist);
    const other = track(11, user(5));
    const rows = feedRows([
      reposted(song, masha, "2026-11-12T10:00:00Z"),
      posted(other, "2026-11-12T09:00:00Z"),
      reposted(song, petya, "2026-11-12T08:00:00Z"),
      posted(song, "2026-11-11T20:00:00Z"),
      reposted(song, masha, "2026-11-11T19:00:00Z"),
    ]);
    expect(rows.map((row) => row.key)).toEqual(["soundcloud:tracks:10", "soundcloud:tracks:11"]);
    expect(rows[0]?.at).toBe("2026-11-12T10:00:00Z");
    expect(rows[0]?.reposters.map((u) => u.username)).toEqual(["Маша", "Петя"]);
    expect(rows[1]?.reposters).toEqual([]);
  });

  it("does not count an artist reposting their own track", () => {
    const song = track(10, artist);
    const rows = feedRows([reposted(song, artist, "2026-11-12T10:00:00Z")]);
    expect(rows[0]?.reposters).toEqual([]);
  });

  it("keeps rows in place as more pages come in, only adding names", () => {
    const first = [
      posted(track(10, artist), "2026-11-12T10:00:00Z"),
      reposted(track(11, user(5)), masha, "2026-11-12T09:00:00Z"),
    ];
    const second = [
      reposted(track(10, artist), vasya, "2026-11-10T10:00:00Z"),
      posted(track(12, artist), "2026-11-10T09:00:00Z"),
    ];
    const before = feedRows(first).map((row) => row.key);
    const after = feedRows([...first, ...second]);
    expect(after.map((row) => row.key).slice(0, before.length)).toEqual(before);
    expect(after[0]?.reposters.map((u) => u.username)).toEqual(["Вася"]);
    expect(after).toHaveLength(3);
  });

  it("tells a track and a playlist with the same number apart", () => {
    const rows = feedRows([
      posted(track(7, artist), "2026-11-12T10:00:00Z"),
      posted({ kind: "playlist", ...playlist(7) }, "2026-11-12T09:00:00Z"),
    ]);
    expect(rows).toHaveLength(2);
  });

  it("plays its tracks in its order, each once, without the playlists", () => {
    const rows = feedRows([
      posted(track(1, artist), "2026-11-12T10:00:00Z"),
      reposted({ kind: "playlist", ...playlist(50) }, masha, "2026-11-12T09:00:00Z"),
      reposted(track(2, user(5)), petya, "2026-11-12T08:00:00Z"),
      reposted(track(1, artist), vasya, "2026-11-12T07:00:00Z"),
    ]);
    expect(feedTracks(rows).map((t) => t.id)).toEqual([1, 2]);
  });

  it("names one or two reposters, then counts the rest", () => {
    expect(repostNames([])).toBeNull();
    expect(repostNames([masha])).toEqual({ shown: [masha], more: 0 });
    expect(repostNames([masha, petya])).toEqual({ shown: [masha, petya], more: 0 });
    expect(repostNames([masha, petya, vasya])).toEqual({ shown: [masha], more: 2 });
  });
});
