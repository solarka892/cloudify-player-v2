// Development only: the notifications, answered from the stand-in library in
// `backend.ts`, so the bell works in a plain browser tab. Times are counted back from when the page loaded: a
// few things from minutes ago, more from yesterday, then weeks of older ones,
// enough to page in while the panel scrolls.

import type {
  Notification,
  NotificationKind,
  Page,
  PageRequest,
  Playlist,
  Track,
  TrackOrPlaylist,
  User,
} from "@/api/types";

export interface InboxPools {
  me: User;
  /** Artists and listeners from the stand-in library. */
  people: Record<
    | "kateNv"
    | "depo"
    | "pyro"
    | "bicep"
    | "archive"
    | "slowed"
    | "rapScene"
    | "nightdrive"
    | "house",
    User
  >;
  /** The stand-in likes and mixes, by title. */
  tracks: Track[];
  /** The account's own playlists and the liked ones. */
  playlists: Playlist[];
}

const NOW = Date.now();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const ago = (ms: number) => new Date(NOW - ms).toISOString();
/** `days` ago at `hour:minute` on this computer's clock. */
function daysAgoAt(days: number, hour: number, minute = 0): string {
  const at = new Date(NOW);
  at.setDate(at.getDate() - days);
  at.setHours(hour, minute, 0, 0);
  return at.toISOString();
}

const asItem = (thing: Track | Playlist): TrackOrPlaylist =>
  "isAlbum" in thing ? { kind: "playlist", ...thing } : { kind: "track", ...thing };

function find(tracks: readonly Track[], title: string): Track {
  // A library of one language (`?songs=`) may not have it: then its first track stands in.
  const found = tracks.find((track) => track.title === title) ?? tracks[0];
  if (!found) throw new Error(`dev inbox: no stand-in track «${title}»`);
  return found;
}

/** The account's own uploads: stand-in covers under its own name. */
function ownTracks(pools: InboxPools) {
  const own = (base: Track, id: number, title: string, minutes: number): Track => ({
    ...base,
    id,
    urn: `soundcloud:tracks:${id}`,
    title,
    user: pools.me,
    genre: "Lo-fi",
    durationMs: minutes * 60_000,
    fullDurationMs: minutes * 60_000,
    access: { ...base.access, policy: "allow", goPlus: false, preview: false, playable: true },
  });
  return {
    loop: own(find(pools.tracks, "Kata"), 9101, "ночной луп #3", 2.6),
    snow: own(find(pools.tracks, "Plans"), 9102, "демо — снег на проводах", 3.1),
    homework: own(find(pools.tracks, "Альма-матер"), 9103, "битик для домашки", 2.2),
  };
}

let built: Notification[] | null = null;

function build(pools: InboxPools) {
  if (built) return built;
  const p = pools.people;
  const mine = ownTracks(pools);
  const myPlaylist: Playlist = { ...(pools.playlists[0] as Playlist), user: pools.me };
  const album = pools.playlists.find(
    (playlist) => playlist.isAlbum && playlist.user?.id === p.depo.id,
  );

  let n = 0;
  const note = (
    kind: NotificationKind,
    user: User,
    at: string,
    thing: Track | Playlist | null,
    comment: string | null = null,
  ): Notification => ({
    id: `dev-notification-${++n}`,
    kind,
    createdAt: at,
    user,
    item: thing ? asItem(thing) : null,
    comment,
  });

  const recent: Notification[] = [
    note("like", p.kateNv, ago(4 * MINUTE), mine.loop),
    note(
      "comment",
      p.nightdrive,
      ago(38 * MINUTE),
      mine.loop,
      "на 1:12 мурашки. можно ещё такого?",
    ),
    note("upload", p.pyro, ago(2 * HOUR + 10 * MINUTE), find(pools.tracks, "Цветами радуги")),
    note("follow", p.slowed, ago(5 * HOUR), null),
    note("repost", p.depo, daysAgoAt(1, 21, 40), mine.snow),
    note("like", p.archive, daysAgoAt(1, 18, 5), myPlaylist),
    note("upload", p.bicep, daysAgoAt(1, 9, 30), find(pools.tracks, "Apricots")),
    note(
      "comment",
      p.kateNv,
      daysAgoAt(2, 23, 15),
      mine.snow,
      "очень тёплое, сохранила в плейлист",
    ),
    note("like", p.rapScene, daysAgoAt(3, 16, 50), mine.homework),
    ...(album ? [note("upload", p.depo, daysAgoAt(4, 12, 0), album)] : []),
  ];
  // Weeks of the quieter kind, a day or two apart: enough to page in.
  const older: Notification[] = Array.from({ length: 34 }, (_, i) => {
    const who = [p.archive, p.slowed, p.rapScene, p.nightdrive, p.house][i % 5] as User;
    const what = [mine.loop, mine.snow, mine.homework][i % 3] as Track;
    const kind: NotificationKind = i % 7 === 3 ? "follow" : i % 3 === 1 ? "repost" : "like";
    return note(
      kind,
      who,
      daysAgoAt(5 + Math.floor(i * 1.4), 10 + (i % 12), (i * 17) % 60),
      kind === "follow" ? null : what,
    );
  });

  built = [...recent, ...older];
  return built;
}

/** Pages `items` like SoundCloud does, with an opaque cursor for the next page. */
function paged<T>(name: string, items: readonly T[], request: unknown): Page<T> {
  const asked = (request ?? {}) as PageRequest;
  const [, offset, kept] = asked.cursor?.split(":") ?? [];
  const from = Number(offset ?? 0);
  // A cursor carries its page size, as SoundCloud's `next_href` does.
  const size = Math.min(Number(kept ?? asked.limit ?? 50), 200);
  const to = from + size;
  return { items: items.slice(from, to), next: to < items.length ? `${name}:${to}:${size}` : null };
}

/** Answers the inbox commands, or returns `undefined` for any other. */
export function answerInbox(
  pools: InboxPools,
  command: string,
  args: Record<string, unknown>,
): unknown {
  switch (command) {
    case "notifications":
      return paged("notifications", build(pools), args.page);
    default:
      return undefined;
  }
}
