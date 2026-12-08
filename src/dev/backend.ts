// Development only: answers the Rust commands in a plain browser tab
// (`pnpm dev` without Tauri), so screens can be built and checked in a browser.
// Production builds never include this file (see `call` in src/api/invoke.ts).
// The content is public SoundCloud data standing in for a real library; audio
// is generated silence of the right length, since the browser has no backend.
//
// `?signed-out` shows the sign-in screen, `?offline` the unreachable one, `?offline=me`
// the app opened without a network by the person signed in last.
// `?fail=…` breaks commands on purpose, to see how the app tells it: see `planned`.

import { ApiError } from "@/api/invoke";
import type {
  Comment,
  LikedTrack,
  Me,
  Page,
  PageRequest,
  Playlist,
  Repost,
  SessionState,
  SignInWays,
  Stream,
  Track,
  User,
  Waveform,
} from "@/api/types";
import { answerAi } from "@/dev/ai";
import { answerDiary } from "@/dev/diary";
import { answerDownloads } from "@/dev/downloads";
import { answerGenres } from "@/dev/genres";
import { answerHome, type HomePools, ROW_PLAYLISTS } from "@/dev/home";
import { answerInbox, type InboxPools } from "@/dev/inbox";
import { answerResume } from "@/dev/resume";
import { answerSearch, type SearchPools } from "@/dev/search";
import { answerLocal, answerMirror, answerSound, answerStorage } from "@/dev/sound";
import { answerSync } from "@/dev/sync";
import { arranged } from "@/features/playlists/arrange";

const art = (key: string, ext = "jpg") => `https://i1.sndcdn.com/artworks-${key}-large.${ext}`;

function user(id: number, username: string, avatarUrl: string | null = null): User {
  return {
    id,
    urn: `soundcloud:users:${id}`,
    username,
    fullName: null,
    permalinkUrl: null,
    avatarUrl,
    bannerUrl: null,
    description: null,
    city: null,
    countryCode: null,
    followersCount: null,
    followingsCount: null,
    trackCount: null,
    playlistCount: 24,
    likesCount: 1312,
    verified: false,
  };
}

/**
 * `?songs=en` or `?songs=ru`: a library of only English or only Russian songs, so the
 * screenshots of each language show music of that language. Without it, the mix of both.
 */
const SONGS: "en" | "ru" | null = (() => {
  if (typeof location === "undefined") return null;
  const wanted = new URLSearchParams(location.search).get("songs");
  return wanted === "en" || wanted === "ru" ? wanted : null;
})();

const mixedArtists = {
  bicep: user(11, "Bicep"),
  kateNv: user(12, "Kate NV"),
  depo: user(13, "Boulevard Depo"),
  pyro: user(14, "pyrokinesis"),
  skrip: user(15, "Скриптонит"),
  ugly: user(16, "uglyhot, Boulevard Depo"),
  basta: user(17, "Баста"),
  radiohead: user(18, "Radiohead"),
  molchat: user(19, "Molchat Doma"),
};

// The same places in the library, filled by English artists or by Russian ones.
const englishArtists: typeof mixedArtists = {
  bicep: user(11, "Bicep"),
  kateNv: user(12, "Billie Eilish"),
  depo: user(13, "Fred again.."),
  pyro: user(14, "Arctic Monkeys"),
  skrip: user(15, "Glass Animals"),
  ugly: user(16, "Flume, Tove Lo"),
  basta: user(17, "Tame Impala"),
  radiohead: user(18, "Radiohead"),
  molchat: user(19, "ODESZA"),
};
const russianArtists: typeof mixedArtists = {
  ...mixedArtists,
  bicep: user(11, "Монеточка"),
  kateNv: user(12, "Кино"),
  radiohead: user(18, "Земфира"),
  molchat: user(19, "Молчат Дома"),
};
const artists = SONGS === "en" ? englishArtists : SONGS === "ru" ? russianArtists : mixedArtists;

function track(
  id: number,
  title: string,
  by: User,
  length: string,
  artwork: string,
  extra: Partial<Track> & { blocked?: boolean; preview?: boolean } = {},
): Track {
  const [m = 0, s = 0] = length.split(":").map(Number);
  const full = (m * 60 + s) * 1000;
  const { blocked = false, preview = false, ...rest } = extra;
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title,
    permalinkUrl: null,
    artworkUrl: art(artwork),
    durationMs: preview ? 30_000 : full,
    fullDurationMs: full,
    user: by,
    genre: null,
    tags: [],
    description: null,
    createdAt: null,
    playbackCount: null,
    likesCount: null,
    repostsCount: null,
    commentCount: null,
    waveformUrl: `https://wave.sndcdn.com/dev-${id}_m.json`,
    access: {
      policy: blocked ? "block" : preview ? "snip" : "allow",
      monetization: preview ? "sub-high-tier" : "not-applicable",
      goPlus: preview,
      preview,
      playable: true,
    },
    downloadable: false,
    license: null,
    labelName: null,
    purchaseUrl: null,
    purchaseTitle: null,
    private: false,
    ...rest,
  };
}

const mixedLikes: Track[] = [
  track(
    1157075890,
    "Я приду к тебе с клубникой в декабре",
    artists.pyro,
    "4:38",
    "tMtnogJ13ahHaIuz-zZIylw",
    { genre: "Rap" },
  ),
  track(2235859844, "Кинолента", artists.basta, "4:23", "rK3zytIUgWUccplA-XRpGIg", {
    genre: "Hip-hop",
  }),
  track(268859298, "Weird Fishes / Arpeggi", artists.radiohead, "5:18", "mh2YnflSFifI-0", {
    preview: true,
    genre: "Rock",
    artworkUrl: art("mh2YnflSFifI-0", "png"),
  }),
  track(1046812042, "ZATOICHI", artists.depo, "3:16", "zqBLxK2rN5bMyQOA-0SXiXA", { blocked: true }),
  track(1046814586, "5 минут назад", artists.depo, "3:41", "f2ywWgsyWsuVlQR4-Pf6iqQ", {
    genre: "Phonk",
  }),
  track(902162737, "Apricots", artists.bicep, "4:06", "hNuUXFWIn2orCPpz-KxrAew", {
    genre: "House",
  }),
  track(799094530, "дуб OAK", artists.kateNv, "4:00", "6Ih5lAneoFyf-0", { genre: "Ambient" }),
  track(945810496, "Kromka", artists.depo, "2:35", "2qcvskIny3P1R31e-liLjiw", { genre: "Trap" }),
  track(1139331064, "Цветами радуги", artists.pyro, "4:00", "NkbCzjSMIy4B8wk4-fEk2cA"),
  track(935029318, "Положение", artists.skrip, "4:42", "yy5pjBQFqz21laEM-TEux4g", {
    genre: "Hip-hop",
  }),
  track(2424259065, "АЧЧА", artists.ugly, "2:18", "cUfq96L5WULULXPJ-v4vwtw", { genre: "Phonk" }),
];

const mixedPlayed = track(
  496612449,
  "судно (Борис Рыжий)",
  artists.molchat,
  "2:22",
  "000401307783-p9er1e",
  {
    genre: "Post-punk",
  },
);

const englishLikes: Track[] = [
  track(256241332, "The Less I Know The Better", artists.basta, "3:36", "TSjkLE6sjuQ6-0", {
    genre: "Psychedelic",
  }),
  track(255984192, "Do I Wanna Know?", artists.pyro, "4:32", "eXxuPzCKBBsn-0", { genre: "Rock" }),
  track(268859298, "Weird Fishes / Arpeggi", artists.radiohead, "5:18", "mh2YnflSFifI-0", {
    preview: true,
    genre: "Rock",
    artworkUrl: art("mh2YnflSFifI-0", "png"),
  }),
  track(1343788699, "Delilah (pull me out of this)", artists.depo, "4:33", "jLteCDxMKhlF-0", {
    blocked: true,
  }),
  track(828639601, "Heat Waves", artists.skrip, "3:58", "dmBkr1JZaY5P-0", { genre: "Indie" }),
  track(902162737, "Apricots", artists.bicep, "4:06", "hNuUXFWIn2orCPpz-KxrAew", {
    genre: "House",
  }),
  track(597146499, "bad guy", artists.kateNv, "3:14", "lLXrj1kzR0gt-0", { genre: "Pop" }),
  track(1897173054, "Rumble", artists.depo, "3:40", "Qz9sakOFzSGg-0", { genre: "Electronic" }),
  track(431099817, "lovely", artists.kateNv, "3:20", "O4Z0zcukmIMv-0", { genre: "Pop" }),
  track(280047041, "Say It", artists.ugly, "4:22", "CtwS89iGuHT1-0", { genre: "Electronic" }),
  track(341471474, "A Moment Apart", artists.molchat, "3:54", "nU2mhziz3vmX-0", {
    genre: "Electronic",
  }),
  track(1822834458, "BIRDS OF A FEATHER", artists.kateNv, "3:30", "UMCMlAzFBWD7-0", {
    genre: "Pop",
  }),
];
const englishPlayed = track(
  265069091,
  "No Surprises",
  artists.radiohead,
  "3:49",
  "szxOjhpBnrSG-0",
  {
    genre: "Rock",
  },
);

const russianLikes: Track[] = mixedLikes
  .filter((t) => /[а-яё]/i.test(t.title))
  .map((t) =>
    t.title === "Положение"
      ? { ...t, access: { ...t.access, policy: "block" as const } }
      : t.title === "Цветами радуги"
        ? {
            ...t,
            durationMs: 30_000,
            access: { ...t.access, policy: "snip" as const, goPlus: true, preview: true },
          }
        : t,
  );

const likes = SONGS === "en" ? englishLikes : SONGS === "ru" ? russianLikes : mixedLikes;
const played = SONGS === "en" ? englishPlayed : mixedPlayed;

// The stand-in artists have no pictures of their own: lend them a cover each.
for (const liked of likes) {
  if (liked.user && !liked.user.avatarUrl) liked.user.avatarUrl = liked.artworkUrl;
}

// What a SoundCloud station plays after your music: real tracks under their real uploaders
// (one a re-upload, so «Настоящие названия» has something to fix).
const stationArtists = {
  gabris: user(20, "Gabris"),
  workshop: user(21, "Phonk Workshop"),
  tezzus: user(22, "Tezzus"),
};

const mixedStation: Track[] = [
  track(799094587, "Plans", artists.kateNv, "3:48", "2NtS3vNB8BrD-0", { genre: "Electronic" }),
  track(2194656115, "Баста - 8800", stationArtists.gabris, "3:12", "qxQGZJ1fRxnQ6Qui-8MIgjg", {
    genre: "Hip-hop",
  }),
  track(253792840, "Kata", artists.kateNv, "2:51", "000152760858-gios79", { genre: "Ambient" }),
  track(940952896, "Альма-матер", artists.pyro, "4:05", "fIyU231zLp5SUYfA-y4f7Sw", {
    genre: "Rap",
  }),
  track(
    1394754046,
    "GHOST! - phonk.me & KIIXSHI",
    stationArtists.workshop,
    "3:33",
    "BD8r4Zlg1zZJ76sO-yEd0LA",
    { genre: "Phonk" },
  ),
  track(1779261945, "KING PHØNK", stationArtists.tezzus, "2:58", "MjyyzhDjzyz162hP-hi809Q", {
    genre: "Phonk",
  }),
];
const englishStation: Track[] = [
  track(265069063, "Karma Police", artists.radiohead, "4:24", "8OgXdkIX5EOe-0", { genre: "Rock" }),
  track(
    265069081,
    "Radiohead - Creep (Official Audio) [HQ]",
    stationArtists.gabris,
    "3:58",
    "exnFAx4ErkK2-0",
    {
      genre: "Rock",
    },
  ),
  track(292435140, "ocean eyes", artists.kateNv, "3:20", "AyzsJ57Ldou2-0", { genre: "Pop" }),
  track(792819826, "Shelter", user(23, "Porter Robinson"), "3:39", "mBVYWJ7524KA-0", {
    genre: "Electronic",
  }),
  track(60173536, "The Mother We Share", user(24, "CHVRCHES"), "3:12", "CGKWRafL11TO-0", {
    genre: "Synth-pop",
  }),
  track(134452052, "Gooey", artists.skrip, "4:49", "actz7EC2yjPo-0", { genre: "Indie" }),
];
const russianStation: Track[] = mixedStation.filter((t) => /[а-яё]/i.test(t.title));
const station = SONGS === "en" ? englishStation : SONGS === "ru" ? russianStation : mixedStation;

const covers = (keys: string[]) => keys.map((key) => art(key).replace("-large", "-t500x500"));

// In a library of one language the playlists wear its own covers, not the other's.
const libraryKeys = [...likes, ...station].flatMap(
  (t) => t.artworkUrl?.match(/artworks-(.+)-large/)?.[1] ?? [],
);

function playlist(id: number, title: string, count: number, given: string[]): Playlist {
  const keys =
    SONGS && !(SONGS === "en" && id === 5)
      ? given.map((_, i) => libraryKeys[(id * 3 + i) % libraryKeys.length] as string)
      : given;
  return {
    id,
    urn: `soundcloud:playlists:${id}`,
    title,
    permalinkUrl: null,
    artworkUrl: art(keys[0] ?? ""),
    isAlbum: false,
    user: null,
    trackCount: count,
    durationMs: count * 200_000,
    private: false,
    createdAt: null,
    likesCount: null,
    repostsCount: null,
    description: null,
    genre: null,
    tags: [],
    covers: covers(keys),
  };
}

const playlists: Playlist[] = [
  playlist(1, SONGS === "en" ? "late night drive" : "ночь на 14-е", 38, [
    "EG4dwznPj88NkhfW-e4P1NA",
    "000401307828-xmmzyc",
    "000152760858-gios79",
    "fIyU231zLp5SUYfA-y4f7Sw",
  ]),
  playlist(2, SONGS === "en" ? "gym, loud" : "фонк в зал", 64, [
    "MjyyzhDjzyz162hP-hi809Q",
    "i5clKUgr20uW-0",
    "BD8r4Zlg1zZJ76sO-yEd0LA",
    "2qcvskIny3P1R31e-liLjiw",
  ]),
];

const playlistsLiked: Playlist[] = [
  {
    ...playlist(3, SONGS === "en" ? "After Hours" : "Ночной эфир", 112, [
      "000152760858-gios79",
      "2NtS3vNB8BrD-0",
      "qxQGZJ1fRxnQ6Qui-8MIgjg",
      "fIyU231zLp5SUYfA-y4f7Sw",
    ]),
    user: artists.kateNv,
  },
  {
    ...playlist(4, SONGS === "en" ? "Actual Life" : "Этажи", 9, [
      "zqBLxK2rN5bMyQOA-0SXiXA",
      "f2ywWgsyWsuVlQR4-Pf6iqQ",
    ]),
    user: artists.depo,
    isAlbum: true,
    createdAt: "2021-09-17T00:00:00Z",
  },
  {
    ...playlist(5, SONGS === "ru" ? "Цветами радуги" : "In Rainbows", 10, ["mh2YnflSFifI-0"]),
    user: SONGS === "ru" ? artists.pyro : artists.radiohead,
    isAlbum: true,
    createdAt: "2007-10-10T00:00:00Z",
  },
];

/** Comments written in this tab, per track, newest first; and those deleted. */
const writtenComments = new Map<number, Comment[]>();
const deletedComments = new Set<number>();

const me: Me = {
  user: user(1, "solarka", "https://i1.sndcdn.com/avatars-iQdloPteC4sCvuuB-1thxeg-large.jpg"),
  plan: "free",
};
// Your own playlists are yours, as SoundCloud says: that is what offers rename and delete.
for (const own of playlists) own.user = me.user;

const page = <T>(items: T[]): Page<T> => ({ items, next: null });

/** Pages `items` like SoundCloud does, with an opaque cursor for the next page. */
function paged<T>(name: string, items: T[], request: unknown): Page<T> {
  const asked = (request ?? {}) as PageRequest;
  const from = asked.cursor ? Number(asked.cursor.split(":")[1]) : 0;
  const size = Math.min(asked.limit ?? 200, 200);
  const to = from + size;
  return { items: items.slice(from, to), next: to < items.length ? `${name}:${to}` : null };
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function waveformFor(url: string): Waveform {
  let seed = [...url].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 7);
  const random = () => {
    seed = (seed * 1_664_525 + 1_013_904_223) >>> 0;
    return seed / 2 ** 32;
  };
  const samples = Array.from({ length: 1800 }, (_, i) => {
    const u = i / 1800;
    const shape = Math.min(1, u * 12) * Math.min(1, (1 - u) * 18);
    const verse = 0.75 + 0.25 * Math.sin(u * Math.PI * 7 + (seed % 5));
    return Math.round(140 * shape * verse * (0.82 + 0.18 * random()));
  });
  return { width: 1800, height: 140, samples };
}

/** Silence of the track's length, so the player really runs in a browser. */
function silence(seconds: number): string {
  const rate = 4000;
  const length = Math.round(Math.min(seconds, 360) * rate);
  const bytes = new Uint8Array(44 + length);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => {
    for (const [i, c] of [...value].entries()) bytes[at + i] = c.charCodeAt(0);
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + length, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, "data");
  view.setUint32(40, length, true);
  bytes.fill(128, 44);
  return URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
}

// Search: the stand-ins, each with the re-uploads a real search turns up
// («artist - title (slowed)»), and a few house mixes for a genre query.
const reuploaders = [
  user(31, "music archive"),
  user(32, "slowed + reverb"),
  user(33, SONGS === "en" ? "indie uploads" : "Русская Рэп-Сцена"),
  user(34, SONGS === "ru" ? "ночной вайб" : "nightdrive"),
];
const houseSessions = user(41, "Deep House Sessions", art("2NtS3vNB8BrD-0"));
const houseMixes = [
  track(3001, "Deep House Mix 2026", houseSessions, "58:20", "2NtS3vNB8BrD-0", {
    genre: "Deep House",
  }),
  track(3002, "Sunset Session — deep house", houseSessions, "12:40", "qxQGZJ1fRxnQ6Qui-8MIgjg", {
    genre: "Deep House",
  }),
  track(
    3003,
    "Night Drive (Deep House Edit)",
    reuploaders[3] as User,
    "6:05",
    "000152760858-gios79",
    {
      genre: "House",
    },
  ),
];
const VERSIONS = [
  "",
  " (slowed)",
  " (sped up)",
  " (live)",
  " (remix)",
  " (acoustic)",
  " (instrumental)",
  " [HQ]",
  " — radio edit",
  " (cover)",
];
const searchTracks: Track[] = [...likes, played, ...station, ...houseMixes].flatMap((base, j) =>
  VERSIONS.map((version, k): Track => {
    const reupload = k > 0 && (j + k) % 3 !== 0;
    const length = k === 3 ? Math.round(base.fullDurationMs * 1.6) : base.fullDurationMs;
    return {
      ...base,
      id: base.id * 10 + k,
      urn: `${base.urn}-${k}`,
      title: reupload
        ? `${base.user?.username} - ${base.title}${version}`
        : `${base.title}${version}`,
      user: reupload ? (reuploaders[(j + k) % reuploaders.length] as User) : base.user,
      createdAt: new Date(Date.UTC(2026, 10, 3) - (j * 37 + k * 113) * 28_800_000).toISOString(),
      playbackCount: Math.round(1_200_000 / (1 + k * 3 + j)),
      license: k % 5 === 3 ? "cc-by" : k % 7 === 6 ? "cc-by-nc" : "all-rights-reserved",
      fullDurationMs: length,
      durationMs: base.access.preview ? 30_000 : length,
    };
  }),
);
/**
 * A big library, the size of the author's: the stand-in likes over and over
 * under new ids, liked a day apart going back years — as versions and
 * re-uploads, the way a real SoundCloud library repeats a song («… (slowed)»,
 * «artist - title [HQ]»), so lists and the selection's strip read as different
 * tracks. Enough to feel paging, the windowed list and the filter the way a
 * real account does.
 */
const LIBRARY_SIZE = 1312;
const allLikes: LikedTrack[] = Array.from({ length: LIBRARY_SIZE }, (_, i) => {
  const base = likes[i % likes.length] as Track;
  const round = Math.floor(i / likes.length);
  const version = VERSIONS[round % VERSIONS.length] ?? "";
  const reupload = round > 0 && round % 3 === 1;
  const copy =
    i < likes.length
      ? base
      : {
          ...base,
          id: base.id * 10 + i,
          urn: `${base.urn}-${i}`,
          title: reupload
            ? `${base.user?.username} - ${base.title}${version}`
            : `${base.title}${version}`,
          user: reupload ? (reuploaders[round % reuploaders.length] as User) : base.user,
        };
  return {
    likedAt: new Date(Date.UTC(2026, 10, 3) - i * 86_400_000 * 1.3).toISOString(),
    track: copy,
  };
});

const FOLLOWING: Record<number, [number, boolean]> = {
  11: [412_000, true],
  12: [21_300, false],
  13: [120_400, true],
  14: [34_842, true],
  15: [256_000, true],
  16: [9_100, false],
  17: [301_000, true],
  18: [1_840_000, true],
  19: [58_444, true],
  41: [114_207, true],
};
const searchPools: SearchPools = {
  tracks: searchTracks,
  users: [...Object.values(artists), ...reuploaders, houseSessions].map((a) => ({
    ...a,
    followersCount: FOLLOWING[a.id]?.[0] ?? 40 + a.id * 3,
    verified: FOLLOWING[a.id]?.[1] ?? false,
    trackCount: 12 + (a.id % 9) * 17,
  })),
  playlists: [
    ...playlists,
    ...playlistsLiked,
    {
      ...playlist(6, "Deep House 2026", 74, [
        "2NtS3vNB8BrD-0",
        "qxQGZJ1fRxnQ6Qui-8MIgjg",
        "000152760858-gios79",
        "fIyU231zLp5SUYfA-y4f7Sw",
      ]),
      user: houseSessions,
    },
  ],
};

const everything = [...allLikes.map((like) => like.track), played, ...station, ...searchTracks];

/** The home page's feed and SoundCloud's own playlists, from the same stand-ins. */
const following = new Set(Object.values(artists).map((a) => a.id));
const homePools: HomePools = {
  // What they posted: the likes, and their own versions of them («(live)», «(remix)»).
  posts: [
    ...likes,
    ...searchTracks.filter((t) => t.user !== null && following.has(t.user.id) && t.id % 10 !== 0),
  ],
  // People, not a collaboration's account: «uglyhot, Boulevard Depo» reposting reads as two.
  people: Object.values(artists).filter((a) => a !== artists.ugly),
  sets: playlistsLiked,
  pool: searchTracks,
};

// The inbox: people from the library like, repost and write; the tracks they mention are the stand-ins.
const inboxPools: InboxPools = {
  me: me.user,
  people: {
    kateNv: artists.kateNv,
    depo: artists.depo,
    pyro: artists.pyro,
    bicep: artists.bicep,
    archive: reuploaders[0] as User,
    slowed: reuploaders[1] as User,
    rapScene: reuploaders[2] as User,
    nightdrive: reuploaders[3] as User,
    house: houseSessions,
  },
  tracks: [...likes, played, ...station, ...houseMixes],
  playlists: [...playlists, ...playlistsLiked],
};

/** Re-uploads the stand-in diary has never played: new music for a radio, a different cut per track. */
const unheard = searchTracks.filter((t) => t.user && reuploaders.includes(t.user));
function newMusic(seed: number, count: number): Track[] {
  const from = Math.abs(seed) % Math.max(1, unheard.length);
  return [...unheard.slice(from), ...unheard.slice(0, from)].slice(0, count);
}

// --- breaking on purpose ----------------------------------------------------------

/** Commands a `*` leaves alone: without them the app could not sign in at all. */
const NEVER_BROKEN = new Set([
  "sign_in_with_window",
  "sign_in_with_token",
  "sign_in_ways",
  "sign_in_with_browser",
  "stop_browser_sign_in",
  "open_disk_access_settings",
  "sign_out",
]);

/**
 * How a command should fail, if it should: `?fail=my_playlists:api,like_track:bot-filtered`
 * in the address, or the same list in `localStorage["cloudify.dev.fail"]` (read on
 * every call, so it can change while the app runs). `*` is every command; the kind
 * is an `ErrorKind`, or `shape` for an answer the screen does not expect.
 */
function planned(command: string): string | null {
  let rules = new URLSearchParams(location.search).get("fail") ?? "";
  try {
    rules = localStorage.getItem("cloudify.dev.fail") ?? rules;
  } catch {
    // Storage can be off; the address still works.
  }
  for (const rule of rules.split(",")) {
    const [name, kind = "api"] = rule.trim().split(":");
    if (name === command || (name === "*" && !NEVER_BROKEN.has(command))) return kind;
  }
  return null;
}

/** What SoundCloud (or its absence) would have said, as the Rust side reports it. */
function failure(kind: string): ApiError {
  switch (kind) {
    case "network":
      return new ApiError(
        "network",
        "network error: error sending request: client error (Connect): dns error: failed to lookup address information (dev)",
      );
    case "unauthorized":
      return new ApiError(
        "unauthorized",
        "SoundCloud refused the session (expired or revoked)",
        401,
      );
    case "bot-filtered":
      return new ApiError(
        "bot-filtered",
        "SoundCloud's bot protection (DataDome) refused the request",
        403,
      );
    case "rate-limited":
      return new ApiError("rate-limited", "SoundCloud is rate limiting this client", 429, 20);
    case "forbidden":
      return new ApiError("forbidden", "SoundCloud refused access", 403);
    case "not-found":
      return new ApiError("not-found", "not found on SoundCloud", 404);
    case "decode":
      return new ApiError(
        "decode",
        "unexpected reply: /me/track_likes: missing field `collection`",
      );
    case "client-id":
      return new ApiError("client-id", "no working client_id: none of the scripts carried one");
    default:
      return new ApiError(
        "api",
        "SoundCloud answered 502: <html> <head><title>502 Bad Gateway</title></head> <body> <center><h1>502 Bad Gateway</h1></center> </body> </html>",
        502,
      );
  }
}

/** A page with a hole in it, the way a changed SoundCloud answer would trip a screen. */
function broken(answer: unknown): unknown {
  if (typeof answer !== "object" || answer === null || !("items" in answer)) return answer;
  const page = answer as { items: unknown[] };
  return { ...page, items: [null, ...page.items] };
}

export async function answer(
  command: string,
  args: Record<string, unknown> = {},
): Promise<unknown> {
  const plan = planned(command);
  if (plan === null || plan === "shape") {
    const real = await standIn(command, args);
    return plan === "shape" ? broken(real) : real;
  }
  await wait(250);
  if (command === "session") {
    // As the Rust side does: a refused token is a state, not an error.
    if (plan === "unauthorized") return { state: "expired" } satisfies SessionState;
    if (plan !== "network") return standIn(command, args);
  }
  throw failure(plan);
}

/** Your own playlists' tracks once made up, so taking out, moving and adding last. */
const ownTracks = new Map<number, Track[]>();

/** As many tracks as the playlist says it has, so an opened one looks its real size. */
function tracksOf(found: Playlist): Track[] {
  const kept = ownTracks.get(found.id);
  if (kept) return kept;
  const pool = [...station, ...likes];
  const made = Array.from({ length: found.trackCount }, (_, i) => pool[i % pool.length] as Track);
  if (playlists.includes(found)) ownTracks.set(found.id, made);
  return made;
}

async function standIn(command: string, args: Record<string, unknown>): Promise<unknown> {
  await wait(250);
  const query = new URLSearchParams(location.search);
  switch (command) {
    case "session": {
      // `?offline=me`: no network, but someone was signed in — the app opens on «Загрузки».
      if (query.get("offline") === "me") {
        const offline: SessionState = {
          state: "offline",
          me,
          error: { kind: "network", message: "dev: offline", status: null, retryAfterSecs: null },
        };
        return offline;
      }
      if (query.has("offline")) throw new ApiError("network", "dev: offline");
      const state: SessionState = query.has("signed-out")
        ? { state: query.get("signed-out") === "expired" ? "expired" : "signed-out" }
        : { state: "signed-in", me };
      return state;
    }
    case "sign_in_with_window":
      await wait(1500);
      return me;
    case "sign_in_with_token":
      return me;
    case "sign_in_ways": {
      // A Mac like the one Cloudify is made on: Firefox can, Safari needs access, Chromium cannot.
      const ways: SignInWays = {
        window: "works",
        browsers: [
          { id: "firefox", state: "ready" },
          { id: "safari", state: "needs-access" },
          { id: "zen", state: "never-opened" },
          { id: "chrome", state: "encrypted" },
          { id: "yandex", state: "encrypted" },
        ],
      };
      return ways;
    }
    case "sign_in_with_browser":
      // As if the person signed in on the page a moment after it opened.
      await wait(2500);
      return me;
    case "stop_browser_sign_in":
    case "open_disk_access_settings":
      return null;
    case "track": {
      const found = everything.find((t) => t.id === args.trackId);
      if (!found) throw new ApiError("not-found", "dev: unknown track");
      const details: Track = {
        ...found,
        description:
          found.description ??
          "Записано дома за одну ночь, на старом синтезаторе.\nСпасибо всем, кто слушает 🖤\n\nСведение — сам, мастеринг — друг.",
        tags: found.tags.length > 0 ? found.tags : ["indie", "ночь", "lo-fi"],
        createdAt: found.createdAt ?? "2021-04-09T12:00:00Z",
        playbackCount: found.playbackCount ?? 1_234_567,
        likesCount: found.likesCount ?? 34_012,
        repostsCount: found.repostsCount ?? 1_104,
        commentCount: found.commentCount ?? 12,
      };
      return details;
    }
    case "track_comments": {
      const people = Object.values(artists);
      const found = everything.find((t) => t.id === args.trackId);
      const length = found?.fullDurationMs ?? 200_000;
      const bodies = [
        "это шедевр",
        "на этом месте мурашки",
        "кто здесь в 2026?",
        "лучший трек альбома",
        "слушаю на повторе весь день",
        "этот бас!!!",
        "спасибо за трек",
        "ностальгия",
        "почему так мало прослушиваний",
        "идеально для ночи",
        "залетело в рекомендации, не пожалел",
        "дроп 🔥",
      ];
      const comments: Comment[] = bodies.map((body, i) => ({
        id: 9000 + i,
        body,
        timestampMs: i % 4 === 3 ? null : Math.round((((i * 37) % 100) / 100) * length),
        createdAt: new Date(Date.now() - i * 2 * 86_400_000).toISOString(),
        // One of them is yours, so «Удалить» can be seen.
        user: i === 4 ? me.user : (people[i % people.length] ?? null),
      }));
      const written = writtenComments.get(Number(args.trackId)) ?? [];
      return page([...written, ...comments].filter((c) => !deletedComments.has(c.id)));
    }
    case "post_comment": {
      const body = String(args.body).trim();
      if (body === "") throw new ApiError("invalid-input", "dev: a comment needs some text");
      const made: Comment = {
        id: 50_000 + writtenComments.size * 100 + Math.floor(Math.random() * 100),
        body,
        timestampMs: (args.timestampMs as number | null) ?? null,
        createdAt: new Date().toISOString(),
        user: me.user,
      };
      const trackId = Number(args.trackId);
      writtenComments.set(trackId, [made, ...(writtenComments.get(trackId) ?? [])]);
      return made;
    }
    case "delete_comment":
      deletedComments.add(Number(args.commentId));
      return null;
    case "artist": {
      const found = Object.values(artists).find((a) => a.id === args.userId);
      if (!found) throw new ApiError("not-found", "dev: unknown artist");
      return {
        ...found,
        followersCount: 1000 + found.id * 7919,
        trackCount: 40 + found.id,
        // A Moscow city only fits the Russian names.
        city: SONGS === "en" ? null : "Москва",
      } satisfies User;
    }
    case "artist_tracks": {
      const mine = everything.filter((t) => t.user?.id === args.userId);
      return page(mine.length > 0 ? mine : station.slice(0, 8));
    }
    case "artist_albums":
      return page(playlistsLiked.filter((p) => p.isAlbum).slice(0, 4));
    case "artist_playlists":
      return page(playlists.slice(0, 5));
    case "artist_reposts":
      return page([
        { repostedAt: null, caption: null, item: { kind: "track", ...(likes[3] as Track) } },
        { repostedAt: null, caption: null, item: { kind: "track", ...(likes[8] as Track) } },
        {
          repostedAt: null,
          caption: null,
          item: { kind: "playlist", ...(playlistsLiked[0] as Playlist) },
        },
      ] satisfies Repost[]);
    case "artist_spotlight": {
      // Pinned are the artist's own tracks when there are any.
      const mine = everything.filter((t) => t.user?.id === args.userId);
      const [a, b] = mine.length >= 2 ? mine : [station[0], station[2]];
      return [
        { kind: "track", ...(a as Track) },
        { kind: "track", ...(b as Track) },
        { kind: "playlist", ...(playlists[1] as Playlist) },
      ];
    }
    case "related_artists":
      return Object.values(artists)
        .filter((a) => a.id !== args.userId)
        .map((a) => ({ ...a, followersCount: 1000 + a.id * 7919 }));
    case "track_likers":
    case "track_reposters":
      return page(
        Object.values(artists).map((a) => ({ ...a, followersCount: 1000 + a.id * 7919 })),
      );
    case "track_in_playlists":
      return page([...playlists, ...playlistsLiked].slice(0, 6));
    case "create_playlist": {
      const ids = (args.trackIds as number[] | undefined) ?? [];
      const made: Playlist = {
        ...(playlists[0] as Playlist),
        id: 70_000 + playlists.length,
        urn: `soundcloud:playlists:${70_000 + playlists.length}`,
        title: String(args.title).trim(),
        trackCount: ids.length,
        durationMs: 0,
        private: args.public !== true,
        covers: [],
        artworkUrl: null,
        user: me.user,
      };
      playlists.unshift(made);
      return made;
    }
    case "rename_playlist": {
      const found = playlists.find((p) => p.id === args.playlistId);
      if (found) found.title = String(args.title).trim();
      return null;
    }
    case "add_to_playlist": {
      const found = playlists.find((p) => p.id === args.playlistId);
      const track = everything.find((t) => t.id === args.trackId);
      if (!found || !track) return true;
      const now = tracksOf(found);
      if (now.some((t) => t.id === track.id)) return false;
      ownTracks.set(found.id, [...now, track]);
      found.trackCount = now.length + 1;
      return true;
    }
    case "arrange_playlist": {
      // The same rule Rust applies to the list SoundCloud holds.
      const found = playlists.find((p) => p.id === args.playlistId);
      if (!found) throw new ApiError("not-found", "dev: no such playlist of yours");
      const next = arranged(
        tracksOf(found),
        args.order as number[],
        new Set(args.removed as number[]),
      );
      ownTracks.set(found.id, next);
      found.trackCount = next.length;
      return next.map((t) => t.id);
    }
    case "delete_playlist": {
      const at = playlists.findIndex((p) => p.id === args.playlistId);
      if (at >= 0) playlists.splice(at, 1);
      return null;
    }
    case "clipboard_soundcloud_link":
      return null;
    case "open_in_browser":
      window.open(String(args.url), "_blank", "noopener");
      return null;
    case "open_link": {
      const link = String(args.link);
      if (link.includes("/sets/")) return { kind: "playlist", ...(playlists[0] as Playlist) };
      if (/soundcloud\.com\/[^/\s]+\/[^/\s?]+/.test(link))
        return { kind: "track", ...(likes[0] as Track) };
      return { kind: "user", ...artists.kateNv };
    }
    case "follow_user":
    case "unfollow_user":
    case "repost_track":
    case "unrepost_track":
    case "repost_playlist":
    case "unrepost_playlist":
    case "like_playlist":
    case "unlike_playlist":
      return null;
    case "sign_out":
      return null;
    case "my_likes":
      return paged("likes", allLikes, args.page);
    case "my_albums":
      return page<Playlist>([]);
    case "my_liked_playlists":
      return page(playlistsLiked.map((p) => ({ likedAt: null, playlist: p })));
    case "my_reposts": {
      const reposts: Repost[] = [
        { repostedAt: null, caption: null, item: { kind: "track", ...(likes[6] as Track) } },
        { repostedAt: null, caption: null, item: { kind: "track", ...(likes[1] as Track) } },
        {
          repostedAt: null,
          caption: null,
          item: { kind: "playlist", ...(playlistsLiked[0] as Playlist) },
        },
      ];
      return page(reposts);
    }
    case "my_followings":
      return page(
        Object.values(artists).map((a) => ({ ...a, followersCount: 1000 + a.id * 7919 })),
      );
    case "artist_top_tracks":
      return page(
        likes
          .filter((t) => t.user?.id === args.userId)
          .concat(station)
          .slice(0, 12),
      );
    case "artist_station":
      return station;
    case "like_track":
    case "unlike_track":
      return null;
    case "play_history":
      return page(
        [played, likes[5] as Track].map((t) => ({
          playedAt: new Date(Date.now() - 86_400_000).toISOString(),
          track: t,
        })),
      );
    case "my_playlists":
      return page(playlists);
    case "playlist": {
      const found = [...playlists, ...playlistsLiked, ...ROW_PLAYLISTS].find(
        (p) => p.id === args.id,
      );
      if (!found) throw new ApiError("not-found", "dev: no such playlist");
      return { ...found, tracks: tracksOf(found) };
    }
    case "track_station":
      return [...station, ...newMusic(Number(args.trackId), 40)];
    case "related_tracks":
      // A different cut of new music, so radio and related do not look the same.
      return newMusic(Number(args.trackId) * 7 + 3, 30);
    case "waveform":
      return waveformFor(String(args.url));
    case "stream": {
      const found = everything.find((t) => t.id === args.trackId);
      if (!found) throw new ApiError("not-available", "dev: unknown track");
      const stream: Stream = {
        url: silence(found.durationMs / 1000),
        protocol: "progressive",
        mimeType: "audio/wav",
        preview: found.access.preview,
      };
      return stream;
    }
    default: {
      const written = answerDiary(command, args, [...likes, played, ...station]);
      if (written !== undefined) return written;
      const kept = answerResume(command, args);
      if (kept !== undefined) return kept;
      const saved = answerDownloads(command, args);
      if (saved !== undefined) return saved;
      const measured = await answerSound(command, args);
      if (measured !== undefined) return measured;
      const mirrored = answerMirror(command, args);
      if (mirrored !== undefined) return mirrored;
      const own = answerLocal(command);
      if (own !== undefined) return own;
      const stored = answerStorage(command);
      if (stored !== undefined) return stored;
      const ai = answerAi(command, args);
      if (ai !== undefined) return ai;
      const home = answerHome(command, args, homePools);
      if (home !== undefined) return home;
      const searched = answerSearch(searchPools, command, args);
      if (searched !== undefined) return searched;
      const genre = answerGenres(searchPools.tracks, command, args);
      if (genre !== undefined) return genre;
      const inbox = answerInbox(inboxPools, command, args);
      if (inbox !== undefined) return inbox;
      const synced = answerSync(command, args);
      if (synced !== undefined) return synced;
      throw new ApiError("app", `dev backend: no stand-in for ${command}`);
    }
  }
}
