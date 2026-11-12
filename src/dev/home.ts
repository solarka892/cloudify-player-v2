// Development only: the home page below «Подборка» — SoundCloud's own rows and
// the feed — answered without the app, so the home screen works in a plain
// browser tab. The rows are the ones SoundCloud's home page sent without a
// session (2026-11): their real titles, sizes, owners and covers. The feed is
// the stand-in artists of `backend.ts` posting tracks and reposting each other,
// with the same track coming in more than once, as a real feed does.

import { ApiError } from "@/api/invoke";
import type {
  FeedItem,
  Page,
  PageRequest,
  Playlist,
  Selection,
  Track,
  TrackOrPlaylist,
  User,
} from "@/api/types";

/** What the stand-in library lends the home page. */
export interface HomePools {
  /** Tracks the people you follow posted. */
  posts: Track[];
  /** The people you follow: who posts and reposts. */
  people: User[];
  /** Playlists and albums they post now and then. */
  sets: Playlist[];
  /** What SoundCloud's own playlists are filled with. */
  pool: Track[];
}

const art = (key: string, ext = "jpg") => `https://i1.sndcdn.com/artworks-${key}-large.${ext}`;

function account(id: number, username: string, verified = false): User {
  return {
    id,
    urn: `soundcloud:users:${id}`,
    username,
    fullName: null,
    permalinkUrl: `https://soundcloud.com/user-${id}`,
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
    verified,
  };
}

const soundcloud = account(193, "SoundCloud", true);
const curators = {
  buzzing: account(1356192489, "New!"),
  indie: account(603473631, "Scenes: Indie"),
  dance: account(603472665, "Main Room: Dance"),
  rap: account(603451386, "Hustle: Rap & Hip-Hop"),
  global: account(603474543, "Vibrations: Global Rhythm"),
  latin: account(603901965, "La Onda: Latin"),
  edm: account(603452106, "The Peak: EDM"),
  uk: account(666202715, "SoundCloud UK"),
  dame: account(500618409, "DAMEDAME*"),
};

/** A row's playlist as SoundCloud sends it in `/mixed-selections`: no tracks, its own cover. */
function curated(
  id: number,
  title: string,
  trackCount: number,
  minutes: number,
  cover: string,
  owner: User,
): Playlist {
  return {
    id,
    urn: `soundcloud:playlists:${id}`,
    title,
    permalinkUrl: null,
    artworkUrl: art(cover),
    isAlbum: false,
    user: owner,
    trackCount,
    durationMs: minutes * 60_000,
    private: false,
    createdAt: null,
    likesCount: null,
    repostsCount: null,
    description: null,
    genre: null,
    tags: [],
    covers: [],
  };
}

/** One of SoundCloud's own playlists: no id, a URN, every track a stub (so no mosaic). */
function trending(slug: string, title: string, trackCount: number, cover: string): Playlist {
  const [key = "", ext = "jpg"] = cover.split(".");
  return {
    id: 0,
    urn: `soundcloud:system-playlists:trending-by-genre:${slug}`,
    title,
    permalinkUrl: `https://soundcloud.com/discover/sets/trending-by-genre:${slug}`,
    artworkUrl: art(key, ext),
    isAlbum: false,
    user: soundcloud,
    trackCount,
    durationMs: 0,
    private: false,
    createdAt: null,
    likesCount: null,
    repostsCount: null,
    description: `Trending tracks in ${title}`,
    genre: null,
    tags: [],
    covers: [],
  };
}

const ROWS: Selection[] = [
  {
    id: "soundcloud:selections:buzzing",
    title: "Artists to watch out for",
    description: null,
    playlists: [
      curated(1988906940, "Buzzing Mexico", 50, 199, "6RNVnRjVPoh1gzS8-XyydrQ", curators.buzzing),
      curated(
        1780168491,
        "Buzzing Electronic",
        50,
        197,
        "t7gkEloDwnGqsf3H-1lpyJw",
        curators.buzzing,
      ),
      curated(
        1780168467,
        "Buzzing Hip Hop & Rap",
        49,
        130,
        "76lTUxocYUgauzEi-KzkfjQ",
        curators.buzzing,
      ),
      curated(1780168458, "Buzzing Pop", 50, 201, "zdWqyp7NgyOAEFLk-IUCKOQ", curators.buzzing),
      curated(1780168443, "Buzzing R&B", 50, 184, "JuYhOh1mhzgdVrpW-KfEoqA", curators.buzzing),
      curated(1841554947, "Buzzing Rock", 24, 87, "6nAdvEEDfQMz294m-UaIzHg", curators.buzzing),
      curated(1841555094, "Buzzing Metal", 25, 116, "wze4shJbhpzGpWXW-yYcw0w", curators.buzzing),
      curated(1841555370, "Buzzing Indie", 25, 91, "zDqLyxNlpYCicJCn-DdzZqw", curators.buzzing),
    ],
  },
  {
    id: "soundcloud:selections:personalised-curated-global",
    title: "Curated by SoundCloud",
    description: null,
    playlists: [
      curated(
        734469195,
        "Emerging Indie: Dreams",
        100,
        287,
        "mjyLoUQ7yuFasuBP-ZAAT9Q",
        curators.indie,
      ),
      curated(
        801471273,
        "New Techno Now: Techno",
        72,
        337,
        "6Ux74Q5VzVszqInc-hxTTXQ",
        curators.dance,
      ),
      curated(
        1690636509,
        "New Plugg Music: Plugg",
        40,
        120,
        "tHfEhvgXuZcGyH1N-LIYCyQ",
        curators.rap,
      ),
      curated(
        728644707,
        "Tomorrow's Rap Hits: The Lookout",
        149,
        364,
        "U6vn2V5Ex6JQegHM-pED1og",
        curators.rap,
      ),
      curated(
        845238779,
        "New African Pop: Giants",
        31,
        88,
        "ZmrktWAWcFFVa8R4-I20cmQ",
        curators.global,
      ),
      curated(
        1109034904,
        "Fresh Latin Music: Fresco",
        99,
        290,
        "YjxD6SZX5bZXH8zU-DXVj7w",
        curators.latin,
      ),
      curated(728636178, "EDM Next: Level Up", 100, 357, "SPcbT9fQw3Br5VdI-m2yblQ", curators.edm),
      curated(
        2081869404,
        "UK Black History Month Selected By...",
        23,
        84,
        "v0rSqwQynYBfOZEi-3EOaRQ",
        curators.dame,
      ),
      curated(1200924622, "Best UK Rap: Bars", 102, 277, "bCX86a5cZJtn0kUI-eFZ6Nw", curators.uk),
      curated(1200947365, "Best UK R&B: Jamz", 96, 279, "D3SKM5K4PzPQnCGz-fz6c6g", curators.uk),
      curated(1795508844, "First Listen", 39, 25, "6YyNoJXQzCv8k7Gv-I9aHJg", soundcloud),
      curated(1755110142, "New & Exclusive", 100, 383, "fUOjDhiL7FTfAN07-BSWDHQ", soundcloud),
    ],
  },
  {
    id: "soundcloud:selections:trending-by-genre-playlists",
    title: "Trending by genre",
    description: null,
    playlists: [
      trending("trap", "Trap", 49, "jrvIRzVaug2O-0.jpg"),
      trending("all-genres", "All Genres", 50, "y4cayIwgBHrPzOec-th70Nw.jpg"),
      trending("hip-hop", "Hip Hop", 50, "y4cayIwgBHrPzOec-th70Nw.jpg"),
      trending("pop", "Pop", 50, "vVPqlwmFMQ4UvuZl-z3Sxnw.jpg"),
      trending("electronic", "Electronic", 49, "bknYjAvNYfe9vC7q-95nDXw.jpg"),
      trending("r-n-b", "R&B", 50, "e2wrFiyhnaWvXAZW-wgDLFw.jpg"),
      trending("alternative-hip-hop", "Alternative Hip Hop", 50, "ANLJboKVLoYISjSu-hYKyZw.jpg"),
      trending("indie", "Indie", 50, "UXHxUzIcWycl68Zb-2hkULg.jpg"),
      trending("house", "House", 50, "D9nMobCOb4Z6sCVp-TNP4RQ.png"),
      trending("dubstep", "Dubstep", 50, "Sz0DtVfGAadk3tjy-0FMDyA.jpg"),
      trending("folk", "Folk", 49, "XIK7yT8ZdcjdkLBl-Ci54Ww.jpg"),
      trending("alternative-rock", "Alternative Rock", 50, "IFhttjQrk64CX6A7-78AUWg.jpg"),
      trending("ambient", "Ambient", 50, "RaRTAiYKk474mYFx-ztIV9Q.jpg"),
      trending("hardcore", "Hardcore", 50, "NwJqikaRwXkZ-0.jpg"),
      trending("rock", "Rock", 50, "h3MIdgjZtypSewrq-u9GTzQ.jpg"),
      trending("reggae", "Reggae", 50, "Trm4XyNYymivzAD3-nZi2QQ.jpg"),
      trending("latin", "Latin", 50, "OAc0dIWfZ0Nm-0.jpg"),
      trending("metal", "Metal", 49, "xDpzPDJgjh1aWc71-zKvElQ.jpg"),
      trending("dancehall", "Dancehall", 50, "1t6ydzEzgs4LcnA1-Maz84Q.jpg"),
      trending("afrobeat", "Afrobeat", 50, "GBoZyZmQYrpdk8Td-YUDluA.jpg"),
    ],
  },
];

/** The ordinary playlists of the rows, which open through `playlist` like any other. */
export const ROW_PLAYLISTS: Playlist[] = ROWS.flatMap((row) =>
  row.playlists.filter((playlist) => playlist.id !== 0),
);

/** A system playlist filled in: `count` tracks of the pool from a place of its own. */
function filledIn(playlist: Playlist, pool: readonly Track[]): Playlist {
  const from = [...playlist.urn].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 7);
  const tracks = Array.from(
    { length: Math.min(playlist.trackCount, pool.length) },
    (_, i) => pool[(from + i) % pool.length] as Track,
  );
  const durationMs = tracks.reduce((sum, track) => sum + track.fullDurationMs, 0);
  return { ...playlist, durationMs, tracks };
}

const MINUTE = 60_000;
const iso = (at: number) => new Date(at).toISOString();

/**
 * The feed, newest first, counted back from the moment the tab opened so
 * «2 ч назад» reads true. Every post comes in once, in a mixed order: a third
 * posted by the artist, the rest reposted by someone you follow. Now and then
 * a playlist or an album comes in, and a track that caught on comes back a
 * little later as someone else's repost — the repeats the feed shows once.
 */
function feedOf({ posts, people, sets }: HomePools): FeedItem[] {
  const items: FeedItem[] = [];
  let at = Date.now() - 25 * MINUTE;
  const add = (item: TrackOrPlaylist, repostedBy: User | null) => {
    at -= (31 + ((items.length * 53) % 197)) * MINUTE;
    items.push({ createdAt: iso(at), repostedBy, item });
  };
  const someone = (n: number, not?: number) => {
    const first = people[n % people.length] as User;
    return first.id === not ? (people[(n + 1) % people.length] as User) : first;
  };
  // A step that visits every post once, in a mixed order.
  const step = [7, 11, 13, 17, 19].find((prime) => posts.length % prime !== 0) ?? 1;
  for (let n = 0; n < posts.length; n += 1) {
    const track = posts[(n * step) % posts.length] as Track;
    add({ kind: "track", ...track }, n % 3 === 0 ? null : someone(n * 5 + 1, track.user?.id));
    const earlier = items[items.length - 3]?.item;
    if (n % 5 === 3 && earlier?.kind === "track")
      add(earlier, someone(n * 7 + 2, earlier.user?.id));
    const set = sets[Math.floor(n / 11) % Math.max(1, sets.length)];
    if (n % 11 === 7 && set)
      add({ kind: "playlist", ...set }, n % 2 === 0 ? null : someone(n * 3, set.user?.id));
  }
  return items;
}

let feedCache: FeedItem[] | null = null;

/** Pages the feed like SoundCloud does, with an opaque cursor for the next page. */
function feedPage(pools: HomePools, request: unknown): Page<FeedItem> {
  feedCache ??= feedOf(pools);
  const asked = (request ?? {}) as PageRequest;
  const from = asked.cursor ? Number(asked.cursor.split(":")[1]) : 0;
  const to = from + Math.min(asked.limit ?? 200, 200);
  return {
    items: feedCache.slice(from, to),
    next: to < feedCache.length ? `feed:${to}` : null,
  };
}

/** The home commands' answers; `undefined` for any other command. */
export function answerHome(
  command: string,
  args: Record<string, unknown>,
  pools: HomePools,
): unknown {
  switch (command) {
    case "home_selections":
      return ROWS;
    case "system_playlist": {
      const found = ROWS.flatMap((row) => row.playlists).find((p) => p.urn === args.urn);
      // As SoundCloud answers a URN it does not know.
      if (!found) throw new ApiError("not-found", "not found on SoundCloud", 404);
      return filledIn(found, pools.pool);
    }
    case "feed":
      return feedPage(pools, args.page);
    default:
      return undefined;
  }
}
