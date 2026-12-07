// TypeScript twins of the `soundcloud` crate's models and of the shapes the
// Tauri commands return. Rust serializes camelCase keys and kebab-case enum
// values; `Option` arrives as `null`. Change one side, change the other.

export interface User {
  id: number;
  urn: string;
  username: string;
  fullName: string | null;
  permalinkUrl: string | null;
  /** `null` instead of SoundCloud's grey default picture. */
  avatarUrl: string | null;
  bannerUrl: string | null;
  description: string | null;
  city: string | null;
  countryCode: string | null;
  followersCount: number | null;
  followingsCount: number | null;
  trackCount: number | null;
  playlistCount: number | null;
  likesCount: number | null;
  verified: boolean;
}

export type Plan = "free" | "go" | "go-plus" | "dj" | "other";

export interface Me {
  user: User;
  plan: Plan;
}

export type Policy = "allow" | "monetize" | "block" | "snip" | "unknown";

export type Monetization =
  | "not-applicable"
  | "ad-supported"
  | "sub-high-tier"
  | "blackbox"
  | "unknown";

export interface TrackAccess {
  policy: Policy;
  monetization: Monetization;
  goPlus: boolean;
  /** Only a 30-second preview plays for this account. */
  preview: boolean;
  /** SoundCloud offers a stream this app can play (not only DRM-encrypted ones). */
  playable: boolean /**
   * Not playable because every stream is DRM-encrypted: a label's release, which
   * the official apps play and this app cannot, in any country.
   */;
  encrypted?: boolean;
}

export interface Track {
  id: number;
  urn: string;
  title: string;
  permalinkUrl: string | null;
  /** Falls back to the uploader's avatar. */
  artworkUrl: string | null;
  /** What actually plays: 30 000 for a Go+ preview. */
  durationMs: number;
  /** The whole song's length, preview or not. */
  fullDurationMs: number;
  user: User | null;
  genre: string | null;
  tags: string[];
  description: string | null;
  createdAt: string | null;
  playbackCount: number | null;
  likesCount: number | null;
  repostsCount: number | null;
  commentCount: number | null;
  waveformUrl: string | null;
  access: TrackAccess;
  downloadable: boolean;
  license: string | null;
  labelName: string | null;
  purchaseUrl: string | null;
  purchaseTitle: string | null;
  private: boolean;
}

export interface Playlist {
  /** `0` for one of SoundCloud's own playlists, which only its `urn` names. */
  id: number;
  /** `soundcloud:playlists:{id}`, or `soundcloud:system-playlists:…` for SoundCloud's own. */
  urn: string;
  title: string;
  permalinkUrl: string | null;
  artworkUrl: string | null;
  isAlbum: boolean;
  user: User | null;
  trackCount: number;
  durationMs: number;
  private: boolean;
  createdAt: string | null;
  likesCount: number | null;
  repostsCount: number | null;
  description: string | null;
  genre: string | null;
  tags: string[];
  /** Up to four artworks of its first tracks, for a mosaic. */
  covers: string[];
  /** Only on a single playlist fetched whole, never in lists. */
  tracks?: Track[];
}

export interface LikedTrack {
  likedAt: string | null;
  track: Track;
}

export interface LikedPlaylist {
  likedAt: string | null;
  playlist: Playlist;
}

export interface PlayedTrack {
  playedAt: string | null;
  track: Track;
}

/** A track or a playlist, told apart by `kind`. */
export type TrackOrPlaylist = ({ kind: "track" } & Track) | ({ kind: "playlist" } & Playlist);

export interface Repost {
  repostedAt: string | null;
  caption: string | null;
  item: TrackOrPlaylist;
}

/** An entry of the feed from the people you follow. */
export interface FeedItem {
  /** When it was posted, or reposted. */
  createdAt: string | null;
  /** Who reposted it; `null` when the uploader posted it themselves. */
  repostedBy: User | null;
  item: TrackOrPlaylist;
}

/**
 * A row of SoundCloud's own home page: its URN, its English title as
 * SoundCloud names it, and its playlists (some of them SoundCloud's own,
 * opened by URN).
 */
export interface Selection {
  id: string;
  title: string;
  description: string | null;
  playlists: Playlist[];
}

// --- the inbox: notifications, read only --------------------------------------------

/**
 * What a notification says happened: a like, a repost, a follow or a comment on
 * what you posted, or a new post from someone you follow.
 */
export type NotificationKind = "like" | "repost" | "follow" | "comment" | "upload";

export interface Notification {
  /** Stays the same across pages and refreshes. */
  id: string;
  kind: NotificationKind;
  createdAt: string | null;
  /** Who did it; `null` when SoundCloud's entry names nobody the app can read. */
  user: User | null;
  /** The track or playlist it is about; `null` for a follow, or when it could not be read. */
  item: TrackOrPlaylist | null;
  /** The comment's text, for a comment. */
  comment: string | null;
}

/** One page of a cursor-paged list. `next` is opaque: pass it back as `cursor`. */
/** A comment under a track; a timed one points at a moment in it. */
export interface Comment {
  id: number;
  body: string;
  /** Milliseconds into the track; `null` for an untimed comment. */
  timestampMs: number | null;
  createdAt: string | null;
  user: User | null;
}

export interface Page<T> {
  items: T[];
  next: string | null;
}

export interface PageRequest {
  limit?: number;
  cursor?: string;
}

/** One page of search results; pass `nextOffset` back as `offset` for the next. */
export interface SearchPage<T> {
  items: T[];
  /** SoundCloud's estimate of all matches. */
  total: number | null;
  /** `null` at the end. */
  nextOffset: number | null;
}

export interface OffsetRequest {
  offset?: number;
  /** Items per page, clamped to 1…200. */
  limit?: number;
}

/** Anything the mixed search can return, told apart by `kind`. */
export type Resource =
  | ({ kind: "track" } & Track)
  | ({ kind: "user" } & User)
  | ({ kind: "playlist" } & Playlist);

/** An autocomplete line: `output` to show, `query` to search for. */
export interface Suggestion {
  output: string;
  query: string;
}

/** Under 2 minutes, 2–10, 10–30, over 30. */
export type DurationFilter = "short" | "medium" | "long" | "epic";

export type CreatedWithin = "last-hour" | "last-day" | "last-week" | "last-month" | "last-year";

/** What the licence allows. */
export type LicenseFilter = "to-share" | "to-use-commercially" | "to-modify-commercially";

/** Narrows a track search, as the website's filters do; unset narrows nothing. */
export interface TrackFilters {
  /** Any case; SoundCloud matches it lowercased. */
  genre?: string | null;
  duration?: DurationFilter | null;
  created?: CreatedWithin | null;
  license?: LicenseFilter | null;
  goPlusOnly?: boolean;
}

/** How many of the tracks a search finds carry a genre (lowercase). */
export interface GenreCount {
  genre: string;
  count: number;
}

export interface Stream {
  /** Signed and short-lived: resolve right before playing, never keep. */
  url: string;
  protocol: "progressive" | "hls";
  mimeType: string;
  preview: boolean;
}

/** A track's loudness outline: `samples` are bar heights from 0 to `height`. */
export interface Waveform {
  width: number;
  height: number;
  samples: number[];
}

export type SessionState =
  | { state: "signed-out" }
  | { state: "expired" }
  | { state: "signed-in"; me: Me }
  /** Signed in, but SoundCloud cannot be asked now: the app opens as the person signed in last. */
  | {
      state: "offline";
      me: Me;
      error: {
        kind: ErrorKind;
        message: string;
        status: number | null;
        retryAfterSecs: number | null;
      };
    };

/** A browser Cloudify can name. Mirrored by `BrowserId` in `browser_signin/catalog.rs`. */
export type BrowserId =
  | "firefox"
  | "librewolf"
  | "waterfox"
  | "zen"
  | "floorp"
  | "safari"
  | "chrome"
  | "yandex"
  | "edge"
  | "brave"
  | "arc"
  | "opera"
  | "vivaldi"
  | "chromium";

/**
 * What a browser can do for sign-in on this computer: its cookies can be
 * read; macOS keeps its files from Cloudify until it has Full Disk Access;
 * it is installed but has never been opened; or it encrypts its cookies.
 */
export type BrowserState = "ready" | "needs-access" | "never-opened" | "encrypted";

export interface BrowserWay {
  id: BrowserId;
  state: BrowserState;
}

/** Every way in, judged before any is tried. Mirrored by `SignInWays`. */
export interface SignInWays {
  /** On Linux the sign-in window tends to meet a captcha it cannot pass. */
  window: "works" | "captcha-likely";
  /** The browsers on this computer, the ones that can sign in first. */
  browsers: BrowserWay[];
}

/** `ErrorKind` from the crate, plus the app's own kinds. */
export type ErrorKind =
  | "network"
  | "unauthorized"
  | "sign-in-required"
  | "bot-filtered"
  | "forbidden"
  | "not-found"
  | "rate-limited"
  | "not-available"
  | "client-id"
  | "invalid-input"
  | "decode"
  | "api"
  | "keychain"
  | "storage"
  | "app";

// --- the listening diary (crates/diary) -------------------------------------------

/** Where a play came from: the player's queue source, as the diary keeps it. */
export interface PlaySource {
  kind:
    | "selection"
    | "likes"
    | "playlist"
    | "history"
    | "reposts"
    | "artist"
    | "station"
    | "search"
    | "resume"
    | "diary"
    | "feed"
    | "notifications"
    | "messages"
    | "downloads"
    | "files"
    | "other";
  /** A playlist's title, the search query, the artist, who a conversation is with. */
  title: string | null;
  /** A playlist's id. */
  id: number | null;
}

/**
 * How a play ended: to the end; left for another track; left with «не то»;
 * started over (on repeat, or sent back to its start); stopped without moving
 * on (the app closed, the track broke off).
 */
export type PlayOutcome = "finished" | "skipped" | "rejected" | "again" | "stopped";

/** The part of the day by the clock: 0–6, 6–12, 12–18, 18–24. */
export type PartOfDay = "night" | "morning" | "day" | "evening";

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type Season = "winter" | "spring" | "summer" | "autumn";

/** The setting a play started in. Every key is always there; what is not known is `null`. */
export interface PlaySetting {
  tod: PartOfDay | null;
  dow: Weekday | null;
  season: Season | null;
  /** Hours from sunrise to sunset that day, to a tenth. */
  daylight: number | null;
  /** The sun's height in whole degrees: below 0 after sunset, below −6 dark. */
  sun: number | null;
  /** Sunrise and sunset that day on the local clock, in minutes after midnight. */
  rise: number | null;
  set: number | null;
  /** The latitude those were worked out for. */
  lat: number | null;
  /** A city the person named, or their time zone's. */
  place: "city" | "zone" | null;
  /** Not recorded yet: `null` until the app learns to ask. */
  weather: unknown;
  activity: unknown;
  mood: unknown;
}

/** One play, as the diary keeps it. */
export interface Play {
  id: number;
  /** The track as the app showed it when it last played. */
  track: Track;
  /** When the sound started, in milliseconds since 1970. */
  startedAt: number;
  /** Minutes the clock ran ahead of UTC then: the day and hour it was there. */
  utcOffset: number;
  endedAt: number | null;
  /** `null` while it plays. */
  outcome: PlayOutcome | null;
  fromMs: number;
  positionMs: number;
  /** Sound really heard: seeking past a part does not count. */
  listenedMs: number;
  durationMs: number;
  /** Liked while it played. */
  liked: boolean;
  /** «Больше такого» was pressed while it played. */
  more: boolean;
  source: PlaySource;
  /** Put next by hand («Играть следующим»). */
  added: boolean;
  setting: PlaySetting;
}

/** Plays newest first; pass `next` back as `before` for older ones. */
export interface DiaryPage {
  items: Play[];
  next: string | null;
}

/** One day of listening, by the clock it was played on. */
export interface DaySummary {
  /** `2026-11-04`. */
  day: string;
  plays: number;
  heardMs: number;
}

/** How far a play got. */
export interface Heard {
  positionMs: number;
  listenedMs: number;
}

/** A city the sun is worked out for, to a tenth of a degree. */
export interface DiaryCity {
  name: string;
  lat: number;
  lon: number;
}

/** The city a time zone is named after (`Europe/Moscow`), standing in until a city is named. */
export interface ZoneCity {
  zone: string;
  lat: number;
  lon: number;
}

export interface DiarySettings {
  /** Plays older than this are let go; `null` keeps them all. */
  keepDays: number | null;
  city: DiaryCity | null;
  zone: ZoneCity | null;
  /** How many plays are kept. */
  plays: number;
  /** When the oldest kept play started. */
  since: number | null;
}

/**
 * One closed play as «Подборка» reads it: track id, artist id, when it started
 * (ms since 1970), how it ended (0 finished, 1 skipped, 2 «не то», 3 again,
 * 4 stopped), seconds heard, seconds in when it ended, seconds long, flags
 * (1 liked, 2 «больше такого», 4 added by hand). Mirrors `diary::PlayRow`.
 */
export type DiaryPlayRow = [
  track: number,
  artist: number | null,
  at: number,
  outcome: number,
  heardS: number,
  positionS: number,
  durationS: number,
  flags: number,
  /** The play's setting packed into one number: see `CTX` in features/selection/context.ts. */
  ctx: number,
];

/** A track heard to the end, and when last. */
export interface DiaryFinished {
  track: Track;
  at: number;
}

/** A stretch of the past (last winter, this week a year ago) and what was heard out in it. */
export interface DiaryWindow {
  from: number;
  to: number;
  tracks: { track: Track; times: number }[];
}

/** What «Подборка» learns from: every closed play, and the tracks the diary can offer back. */
export interface DiaryTaste {
  /** Newest first. */
  plays: DiaryPlayRow[];
  since: number | null;
  /** Heard to the end lately, newest first, each once: what radios grow from. */
  finished: DiaryFinished[];
  winter: DiaryWindow;
  yearAgo: DiaryWindow;
  /** Heard to the end more than once, the latest first. */
  kept: Track[];
  /** Every artist the plays name, so what was learned can be told in names. */
  artists: { id: number; name: string }[];
}

/** The stretch «Статистика» is about: from Monday, from the 1st, from 1 January, or all kept. */
export type StatsPeriod = "week" | "month" | "year" | "all";

/** «Статистика» for one stretch, counted in Rust from the diary. Mirrors `diary::Stats`. */
export interface DiaryStats {
  period: StatsPeriod;
  /** The local date it starts, `2026-11-02`; `null` for all kept. */
  from: string | null;
  plays: number;
  /** Sound really heard. */
  heardMs: number;
  /** Different tracks among the plays. */
  tracks: number;
  /** Days with music in the stretch. */
  days: number;
  /** Days the stretch has had so far, today included. */
  spanDays: number;
  /** Played to the end (and again); left early («не то» too); stopped or still playing. */
  endings: { finished: number; skipped: number; other: number };
  /** The period before, up to the same moment; `null` for all kept or a diary too young. */
  previous: { plays: number; heardMs: number } | null;
  /** Heard by the hour the plays started, 0–23. */
  hours: number[];
  /** Heard by weekday, Monday first. */
  weekdays: number[];
  /** Most heard first; `user` as the latest of their tracks carried it. */
  artists: { user: User; plays: number; heardMs: number }[];
  /** Most heard first. */
  top: { track: Track; plays: number; heardMs: number; finished: number }[];
  /** Most heard first. */
  sources: { kind: PlaySource["kind"]; plays: number; heardMs: number }[];
  /** Days in a row with music: going on now (0 when broken) and the longest. */
  streak: { current: number; longest: number };
}

// --- saved tracks (src-tauri/src/downloads) ------------------------------------------

/** A track saved on this computer. Mirrors `downloads::Saved`. */
export interface SavedTrack {
  /** The track as the app showed it when it was saved. */
  track: Track;
  format: "m4a" | "mp3";
  bytes: number;
  seconds: number;
  /** Milliseconds since 1970, UTC. */
  addedAt: number;
}

/** Why a download stopped: the app's error kinds, plus what only saving has. */
export interface DownloadReason {
  kind: ErrorKind | "go-plus" | "encrypted";
  message: string;
}

export type DownloadStatus =
  | { kind: "queued" }
  | { kind: "running" }
  | { kind: "paused" }
  | { kind: "failed"; reason: DownloadReason };

/** A download not finished yet. Mirrors `downloads::JobView`. */
export interface DownloadJob {
  track: Track;
  status: DownloadStatus;
  /** 0…1. */
  progress: number;
}

/** What changed, as the `downloads` event says. Mirrors `downloads::Event`. */
export type DownloadEvent =
  | { kind: "job"; job: DownloadJob }
  | { kind: "saved"; saved: SavedTrack }
  | { kind: "gone"; trackId: number };

export interface DownloadsListing {
  /** Newest first. */
  saved: SavedTrack[];
  /** In the order they were asked for. */
  jobs: DownloadJob[];
}

/** What became of a request to save some tracks. */
export interface DownloadAsked {
  queued: number;
  already: number;
  refused: { trackId: number; reason: DownloadReason }[];
}

export interface DownloadsSize {
  tracks: number;
  bytes: number;
}
