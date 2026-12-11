import type { MixIntent, Step, TrackFilter, WordsIntent } from "@/api/ai";
import { PLAYING } from "@/api/ai";
import { diaryStats } from "@/api/diary";
import { myPlaylists, playlist as wholePlaylist } from "@/api/library";
import { addToPlaylist, createPlaylist, deletePlaylist, renamePlaylist } from "@/api/myPlaylists";
import { artistTopTracks } from "@/api/people";
import { searchAlbums, searchPlaylists, searchTracks, searchUsers } from "@/api/search";
import { followUser, repostTrack, unfollowUser } from "@/api/social";
import type { Playlist, StatsPeriod, Track, User } from "@/api/types";
import { useTab } from "@/app/history";
import { queryClient } from "@/app/queryClient";
import { steerBy } from "@/features/ai/steer";
import { allLikes, type Found, find } from "@/features/assistant/find";
import { like, takeBack as takeBackLike, unlike, unlikeMany } from "@/features/library/likes";
import { type SectionId, useLibraryNav } from "@/features/library/nav";
import { playInOrder, playlistSource, playRadio, playShuffled } from "@/features/library/play";
import { openMini, useMini } from "@/features/mini/link";
import { usePanels } from "@/features/player/panels";
import { useSleep } from "@/features/player/sleep";
import { useSpeed } from "@/features/player/speed";
import { currentTrack, type QueueSource, usePlayer } from "@/features/player/store";
import { useSearch } from "@/features/search/store";
import { canPlayHere, tracksOf } from "@/features/selection/engine";
import { focusFrom, growFocus, squash, useFocus } from "@/features/selection/focus";
import { endOfDay, genreKey, useHidden } from "@/features/selection/hidden";
import { build, start, useSelectionSession } from "@/features/selection/session";
import { whyLine } from "@/features/selection/why";
import { useSettingsNav } from "@/features/settings/nav";
import { DRAWINGS, type Drawing, usePrefs } from "@/features/settings/prefs";
import { PRESETS, useSound } from "@/features/sound/settings";
import { tr } from "@/i18n";

// «Помощник» does what the model planned, one step after another, with the
// app's own code: the same functions the buttons call. Each step comes back as
// a card for the conversation: a line of what was done (often with
// «Вернуть»), a list of what was found, or a question — anything that cannot
// simply be taken back (many likes off, a playlist deleted, an artist
// unfollowed) waits for the person's own «Да».

export interface Action {
  label: string;
  run: () => Promise<Card[]> | Card[] | undefined;
}

export type Card =
  /** What was done, with how to take it back when it can be. */
  | { kind: "done"; text: string; undo?: Action | undefined }
  /** What was found: a count, a ranking. */
  | {
      kind: "list";
      text: string;
      tracks: readonly Track[];
      lines?: readonly string[];
      play?: Action | undefined;
    }
  /** Waits for a «Да»: the tracks it is about, and what «Да» does. */
  | { kind: "ask"; text: string; tracks: readonly Track[]; yes: Action }
  /** A step that could not be done, and why. */
  | { kind: "fail"; text: string };

const words = () => tr().assistant;
const player = () => usePlayer.getState();
const fail = (text: string): Card[] => [{ kind: "fail", text }];
const done = (text: string, undo?: Action): Card[] => [{ kind: "done", text, undo }];

/** Most tracks one step adds to a playlist or plays. */
const MOST_TRACKS = 500;

// --- Finding what was named ----------------------------------------------------------

const playable = (track: Track) => canPlayHere(track) && !track.access.preview;

export async function findTrack(name: string): Promise<Track | null> {
  try {
    const found = await searchTracks(name);
    return found.items.find(playable) ?? found.items[0] ?? null;
  } catch {
    return null;
  }
}

export async function findUser(name: string): Promise<User | null> {
  try {
    return (await searchUsers(name)).items[0] ?? null;
  } catch {
    return null;
  }
}

/** One of your own playlists by name: the same name first, then one that holds it. */
export async function findMine(name: string): Promise<Playlist | null> {
  const want = squash(name);
  if (!want) return null;
  const all: Playlist[] = [];
  let page = await myPlaylists({ limit: 200 });
  all.push(...page.items);
  for (let n = 0; page.next && n < 20; n++) {
    page = await myPlaylists({ cursor: page.next });
    all.push(...page.items);
  }
  return (
    all.find((one) => squash(one.title) === want) ??
    all.find((one) => squash(one.title).includes(want)) ??
    all.find((one) => want.includes(squash(one.title)) && squash(one.title).length > 2) ??
    null
  );
}

/** The track a step is about: the playing one for `playing` (or nothing said), else a search. */
async function trackOf(query: string | null): Promise<Track | null> {
  if (!query || query === PLAYING) return currentTrack(player());
  return findTrack(query);
}

async function userOf(query: string | null): Promise<User | null> {
  if (!query || query === PLAYING) return currentTrack(player())?.user ?? null;
  return findUser(query);
}

/** The tracks a filter finds, or a failure to say. */
async function tracksFor(filter: TrackFilter): Promise<Track[] | string> {
  try {
    const taste = useSelectionSession.getState().base?.taste ?? null;
    return await find(filter, taste);
  } catch {
    return filter.from === "played" ? words().diaryFailed : words().likesFailed;
  }
}

/** A filter in a few words: «лайки за 01.09.2025 – 30.09.2025 · Скриптонит». */
export function filterWords(filter: TrackFilter): string {
  const w = words();
  const parts: string[] = [filter.from === "played" ? w.filter.played : w.filter.likes];
  const day = (text: string) => {
    const [y, m, d] = text.split("-");
    return `${d}.${m}.${y}`;
  };
  if (filter.since && filter.until)
    parts.push(w.filter.between(day(filter.since), day(filter.until)));
  else if (filter.since) parts.push(w.filter.since(day(filter.since)));
  else if (filter.until) parts.push(w.filter.until(day(filter.until)));
  if (filter.artist) parts.push(filter.artist);
  if (filter.genre) parts.push(filter.genre);
  if (filter.title) parts.push(`«${filter.title}»`);
  if (filter.neverFinished) parts.push(w.filter.neverFinished);
  if (filter.longerThan !== null) parts.push(w.filter.longer(filter.longerThan));
  if (filter.shorterThan !== null) parts.push(w.filter.shorter(filter.shorterThan));
  if (filter.limit !== null) parts.push(w.filter.limit(filter.limit, Boolean(filter.oldest)));
  return parts.join(" · ");
}

// --- The selection -------------------------------------------------------------------

const clampUnit = (n: number) => Math.max(-1, Math.min(1, n));

/** The rich controls as the words-field's simpler ones, plus the kind of music. */
export function intentOf(mix: MixIntent): WordsIntent {
  const tempo = mix.tempo === "slow" ? -0.3 : mix.tempo === "fast" ? 0.3 : 0;
  return {
    hard: clampUnit(mix.hard + tempo),
    dark: clampUnit(mix.dark),
    activity: mix.activity,
    newness: mix.newness,
    like: mix.like,
    more: mix.more,
    less: mix.less,
    hideArtist: mix.hideArtist,
    hideGenre: mix.avoidGenres[0] ?? null,
    sources: mix.sources,
    reset: false,
    understood: true,
  };
}

async function tuneMix(mix: MixIntent): Promise<Card[]> {
  const w = words();
  const t = tr();
  const focusBefore = useFocus.getState().focus;
  const hiddenBefore = useHidden.getState().items;
  // The focus first, so the selection that starts already leans its way.
  const focus = focusFrom({
    genres: mix.genres,
    tags: mix.tags,
    only: mix.only,
    language: mix.language,
    tempo: mix.tempo,
  });
  useFocus.getState().set(focus);
  const until = endOfDay(Date.now());
  for (const genre of mix.avoidGenres.slice(1)) {
    useHidden.getState().hide({ kind: "genre", genre: genreKey(genre), until });
  }
  const change = await steerBy(intentOf(mix), t);
  if (focus) void growFocus(focus);
  const parts = [...change.parts];
  if (mix.genres.length > 0) {
    parts.push(mix.only ? w.mix.only(mix.genres.join(", ")) : w.mix.genres(mix.genres.join(", ")));
  }
  if (mix.avoidGenres.length > 1) parts.push(w.mix.without(mix.avoidGenres.slice(1).join(", ")));
  if (mix.tags.length > 0) parts.push(mix.tags.join(", "));
  if (mix.language) parts.push(w.mix.language(mix.language));
  if (mix.tempo) parts.push(w.mix.tempo[mix.tempo]);
  const text = parts.length > 0 ? w.mix.tuned(parts.join(" · ")) : w.mix.playing;
  return done(text, {
    label: w.undo,
    run: () => {
      change.undo?.();
      useFocus.getState().set(focusBefore);
      useHidden.getState().set(hiddenBefore);
      return done(w.mix.undone);
    },
  });
}

function playMix(): Card[] {
  if (player().source?.kind === "selection") {
    if (!player().playing) player().setPlaying(true);
    return done(words().mix.playing);
  }
  const fresh = build({});
  if (!fresh) return fail(words().mix.notReady);
  start(fresh);
  return done(words().mix.playing);
}

// --- Playing ---------------------------------------------------------------------

async function play(step: Step): Promise<Card[]> {
  const w = words();
  const what = step.what ?? (step.query ? "track" : "mix");
  const query = step.query ?? "";
  switch (what) {
    case "mix":
      return playMix();
    case "likes": {
      const likes = await allLikes().catch(() => null);
      if (!likes) return fail(w.likesFailed);
      const tracks = likes.map((found: Found) => found.track);
      return playShuffled(tracks, { kind: "likes" })
        ? done(w.play.likes(tracks.length))
        : fail(w.nothingToPlay);
    }
    case "artist": {
      const user = await userOf(query);
      const top = user ? await artistTopTracks(user.id, { limit: 50 }).catch(() => null) : null;
      const tracks = top?.items.filter(playable) ?? [];
      if (user && tracks.length > 0) {
        playInOrder(tracks, { kind: "artist", title: user.username });
        return done(w.play.artist(user.username));
      }
      // A band with no account of its own (Nirvana): what others uploaded of it.
      return playSearch(query || user?.username || "");
    }
    case "search":
      return playSearch(query);
    case "playlist":
    case "album": {
      const mine = what === "playlist" ? await findMine(query).catch(() => null) : null;
      let found = mine;
      if (!found) {
        const page = await (what === "album" ? searchAlbums(query) : searchPlaylists(query)).catch(
          () => null,
        );
        found = page?.items[0] ?? null;
      }
      if (!found) return fail(w.notFound.playlist(query));
      const full = await wholePlaylist(found.id).catch(() => null);
      const tracks = (full?.tracks ?? []).filter(playable);
      if (tracks.length === 0) return fail(w.notFound.playlistTracks(found.title));
      playInOrder(tracks, playlistSource(full ?? found));
      return done(w.play.playlist(found.title));
    }
    default: {
      const track = await findTrack(query);
      if (!track) return fail(w.notFound.track(query));
      // A song alone ends in a moment: its station follows, as «Радио по треку».
      await playRadio(track);
      return done(w.play.track(track.title, track.user?.username ?? ""));
    }
  }
}

/** How many tracks a search brings at most: two pages. */
const SEARCH_PAGES = 2;

/** Plays what SoundCloud's search finds for `query`: reuploads, covers, a band with no account. */
async function playSearch(query: string): Promise<Card[]> {
  const w = words();
  if (!query.trim()) return fail(w.unclear);
  const tracks: Track[] = [];
  let offset: number | null = 0;
  for (let n = 0; n < SEARCH_PAGES && offset !== null; n++) {
    const page: Awaited<ReturnType<typeof searchTracks>> | null = await searchTracks(
      query,
      undefined,
      {
        offset,
        limit: 50,
      },
    ).catch(() => null);
    if (!page) break;
    tracks.push(...page.items.filter(playable));
    offset = page.nextOffset;
  }
  const seen = new Set<number>();
  const unique = tracks.filter((track) => !seen.has(track.id) && seen.add(track.id));
  if (unique.length === 0) return fail(w.notFound.track(query));
  playInOrder(unique, { kind: "search", title: query });
  return done(w.play.found(unique.length, `«${query}»`));
}

async function playFiltered(step: Step): Promise<Card[]> {
  const w = words();
  if (!step.filter) return fail(w.unclear);
  const found = await tracksFor(step.filter);
  if (typeof found === "string") return fail(found);
  const tracks = found.filter(playable).slice(0, MOST_TRACKS);
  if (tracks.length === 0) return fail(w.found.none(filterWords(step.filter)));
  const source: QueueSource = { kind: "search", title: filterWords(step.filter) };
  const ok = step.what === "shuffle" ? playShuffled(tracks, source) : playInOrder(tracks, source);
  return ok ? done(w.play.found(tracks.length, filterWords(step.filter))) : fail(w.nothingToPlay);
}

function volume(step: Step): Card[] {
  const w = words();
  const now = player().volume;
  let next = now;
  if (step.what === "up") next = now + 0.1;
  else if (step.what === "down") next = now - 0.1;
  else if (step.value !== null) next = step.value / 100;
  else return fail(w.unclear);
  player().setVolume(next);
  if (player().muted && next > 0) player().toggleMute();
  return done(w.player.volume(Math.round(Math.max(0, Math.min(1, next)) * 100)), {
    label: w.undo,
    run: () => {
      player().setVolume(now);
      return done(w.player.volume(Math.round(now * 100)));
    },
  });
}

// --- The library -------------------------------------------------------------------

function refresh(...keys: string[]) {
  for (const key of keys) void queryClient.invalidateQueries({ queryKey: ["library", key] });
}

async function likeStep(step: Step): Promise<Card[]> {
  const w = words();
  const track = await trackOf(step.query);
  if (!track) return fail(step.query ? w.notFound.track(step.query) : w.nothingPlays);
  like(queryClient, track);
  return done(w.library.liked(track.title));
}

async function unlikeStep(step: Step): Promise<Card[]> {
  const w = words();
  if (!step.filter) {
    const track = await trackOf(step.query);
    if (!track) return fail(step.query ? w.notFound.track(step.query) : w.nothingPlays);
    // Its own notice in the player has «Вернуть».
    unlike(queryClient, track);
    return done(w.library.unliked(track.title));
  }
  const filter = { ...step.filter, from: "likes" as const };
  const found = await tracksFor(filter);
  if (typeof found === "string") return fail(found);
  if (found.length === 0) return fail(w.found.none(filterWords(filter)));
  return [
    {
      kind: "ask",
      text: w.library.unlikeAsk(found.length, filterWords(filter)),
      tracks: found,
      yes: {
        label: w.library.unlikeYes,
        run: () => {
          unlikeMany(queryClient, found);
          return done(w.library.unlikedMany(found.length), {
            label: w.undo,
            run: () => {
              for (const track of found) if (!takeBackLike(track.id)) like(queryClient, track);
              return done(w.library.likedBack(found.length));
            },
          });
        },
      },
    },
  ];
}

/** The tracks a playlist step names: its filter, the selection's next minutes, or the playing one. */
async function tracksForPlaylist(step: Step): Promise<Track[] | string> {
  const w = words();
  if (step.filter) return tracksFor(step.filter);
  if (step.what === "mix") {
    const selection = build({});
    if (!selection) return w.mix.notReady;
    const minutes = step.value && step.value > 0 ? step.value : 60;
    const out: Track[] = [];
    let ms = 0;
    for (const track of tracksOf(selection)) {
      if (ms >= minutes * 60_000) break;
      out.push(track);
      ms += track.fullDurationMs || track.durationMs;
    }
    return out;
  }
  if (step.query) {
    const track = await trackOf(step.query);
    return track ? [track] : w.notFound.track(step.query);
  }
  return [];
}

async function createStep(step: Step): Promise<Card[]> {
  const w = words();
  const title = step.text ?? w.library.newPlaylist;
  const tracks = await tracksForPlaylist(step);
  if (typeof tracks === "string") return fail(tracks);
  const ids = tracks.slice(0, MOST_TRACKS).map((track) => track.id);
  try {
    const made = await createPlaylist(title, false, ids);
    refresh("playlists");
    return [
      {
        kind: "list",
        text: w.library.made(made.title, ids.length),
        tracks: tracks.slice(0, MOST_TRACKS),
        play: {
          label: w.playIt,
          run: () => {
            playInOrder(tracks.slice(0, MOST_TRACKS), playlistSource(made));
            return done(w.play.playlist(made.title));
          },
        },
      },
    ];
  } catch {
    return fail(w.library.writeFailed);
  }
}

async function addStep(step: Step): Promise<Card[]> {
  const w = words();
  const target = step.text ? await findMine(step.text).catch(() => null) : null;
  if (!target) return fail(w.notFound.mine(step.text ?? ""));
  const tracks = await tracksForPlaylist(
    step.filter || step.what === "mix" ? step : { ...step, query: step.query ?? PLAYING },
  );
  if (typeof tracks === "string") return fail(tracks);
  if (tracks.length === 0) return fail(w.nothingPlays);
  let added = 0;
  try {
    for (const track of tracks.slice(0, MOST_TRACKS)) {
      if (await addToPlaylist(target.id, track.id)) added += 1;
    }
  } catch {
    if (added === 0) return fail(w.library.writeFailed);
  }
  refresh("playlists");
  void queryClient.invalidateQueries({ queryKey: ["playlist", target.id] });
  return done(w.library.added(added, target.title));
}

async function deleteStep(step: Step): Promise<Card[]> {
  const w = words();
  const target = step.text ? await findMine(step.text).catch(() => null) : null;
  if (!target) return fail(w.notFound.mine(step.text ?? ""));
  return [
    {
      kind: "ask",
      text: w.library.deleteAsk(target.title, target.trackCount),
      tracks: [],
      yes: {
        label: w.library.deleteYes,
        run: async () => {
          try {
            await deletePlaylist(target.id);
            refresh("playlists");
            return done(w.library.deleted(target.title));
          } catch {
            return fail(w.library.writeFailed);
          }
        },
      },
    },
  ];
}

async function renameStep(step: Step): Promise<Card[]> {
  const w = words();
  const target = step.text ? await findMine(step.text).catch(() => null) : null;
  if (!target) return fail(w.notFound.mine(step.text ?? ""));
  if (!step.query) return fail(w.unclear);
  const title = step.query;
  try {
    await renamePlaylist(target.id, title);
    refresh("playlists");
    return done(w.library.renamed(target.title, title), {
      label: w.undo,
      run: async () => {
        await renamePlaylist(target.id, target.title).catch(() => undefined);
        refresh("playlists");
        return done(w.library.renamed(title, target.title));
      },
    });
  } catch {
    return fail(w.library.writeFailed);
  }
}

async function followStep(step: Step, on: boolean): Promise<Card[]> {
  const w = words();
  const user = await userOf(step.query);
  if (!user) return fail(step.query ? w.notFound.artist(step.query) : w.nothingPlays);
  const act = async (follow: boolean) => {
    try {
      await (follow ? followUser(user.id) : unfollowUser(user.id));
      refresh("followings");
      return true;
    } catch {
      return false;
    }
  };
  if (on) {
    return (await act(true))
      ? done(w.library.followed(user.username))
      : fail(w.library.writeFailed);
  }
  return [
    {
      kind: "ask",
      text: w.library.unfollowAsk(user.username),
      tracks: [],
      yes: {
        label: w.library.unfollowYes,
        run: async () =>
          (await act(false))
            ? done(w.library.unfollowed(user.username), {
                label: w.undo,
                run: async () =>
                  (await act(true))
                    ? done(w.library.followed(user.username))
                    : fail(w.library.writeFailed),
              })
            : fail(w.library.writeFailed),
      },
    },
  ];
}

// --- Questions ------------------------------------------------------------------------

async function countStep(step: Step): Promise<Card[]> {
  const w = words();
  if (!step.filter) return fail(w.unclear);
  const filter = step.filter;
  const found = await tracksFor(filter);
  if (typeof found === "string") return fail(found);
  return [
    {
      kind: "list",
      text: w.found.count(found.length, filterWords(filter)),
      tracks: found,
      ...(found.length > 0
        ? {
            play: {
              label: w.playIt,
              run: () =>
                playInOrder(found.filter(playable), {
                  kind: "search",
                  title: filterWords(filter),
                })
                  ? done(w.play.found(found.length, filterWords(filter)))
                  : fail(w.nothingToPlay),
            },
          }
        : {}),
    },
  ];
}

const PERIODS: readonly StatsPeriod[] = ["week", "month", "year", "all"];

async function topStep(step: Step): Promise<Card[]> {
  const w = words();
  const period = (PERIODS as readonly string[]).includes(step.query ?? "")
    ? (step.query as StatsPeriod)
    : "month";
  const stats = await diaryStats(period).catch(() => null);
  if (!stats || stats.plays === 0) return fail(w.top.empty);
  const title = w.top.periods[period];
  if (step.what === "artists") {
    const lines = stats.artists
      .slice(0, 10)
      .map((one, i) => `${i + 1}. ${one.user.username} — ${w.top.plays(one.plays)}`);
    return [{ kind: "list", text: w.top.artists(title), tracks: [], lines }];
  }
  if (step.what === "genres") {
    const counts = new Map<string, number>();
    for (const one of stats.top) {
      const genre = (one.track.genre ?? "").trim().toLowerCase();
      if (genre) counts.set(genre, (counts.get(genre) ?? 0) + one.plays);
    }
    const lines = [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([genre, plays], i) => `${i + 1}. ${genre} — ${w.top.plays(plays)}`);
    if (lines.length === 0) return fail(w.top.empty);
    return [{ kind: "list", text: w.top.genres(title), tracks: [], lines }];
  }
  const tracks = stats.top.slice(0, 20).map((one) => one.track);
  return [
    {
      kind: "list",
      text: w.top.tracks(title),
      tracks,
      play: {
        label: w.playIt,
        run: () =>
          playInOrder(tracks.filter(playable), { kind: "diary", title })
            ? done(w.play.top(title))
            : fail(w.nothingToPlay),
      },
    },
  ];
}

function whyStep(): Card[] {
  const w = words();
  const track = currentTrack(player());
  if (!track) return fail(w.nothingPlays);
  const pick = useSelectionSession.getState().picks.get(track.id);
  if (player().source?.kind !== "selection" || !pick) return done(w.why.notMix(track.title));
  return done(w.why.line(track.title, whyLine(pick.facts, Date.now())));
}

function nowStep(): Card[] {
  const w = words();
  const track = currentTrack(player());
  if (!track) return fail(w.nothingPlays);
  return [
    {
      kind: "list",
      text: w.now(track.title, track.user?.username ?? "", track.genre ?? ""),
      tracks: [track],
    },
  ];
}

// --- The window ---------------------------------------------------------------------

const SECTIONS: Partial<Record<string, SectionId>> = {
  library: "all",
  likes: "likes",
  playlists: "playlists",
  albums: "albums",
  reposts: "reposts",
  followings: "followings",
  stations: "stations",
  history: "history",
  later: "later",
};

const SETTING_SECTIONS = ["look", "sound", "ai", "app", "storage", "about"];

async function open(step: Step): Promise<Card[]> {
  const w = words();
  const page = step.what ?? "home";
  const tab = useTab.getState();
  const section = SECTIONS[page];
  if (section) {
    useSearch.getState().close();
    tab.setTab("library");
    useLibraryNav.getState().open({ kind: "section", section });
    return done(w.opened);
  }
  switch (page) {
    case "home":
    case "diary":
    case "stats":
      useSearch.getState().close();
      tab.setTab(page === "home" ? "home" : "diary");
      return done(w.opened);
    case "settings": {
      useSearch.getState().close();
      tab.setTab("settings");
      const wanted = step.query && SETTING_SECTIONS.includes(step.query) ? step.query : null;
      if (wanted) useSettingsNav.getState().open(wanted);
      return done(w.opened);
    }
    case "search":
      if (!step.query) return fail(w.unclear);
      useSearch.getState().run(step.query);
      return done(w.searched(step.query));
    case "artist": {
      const user = await userOf(step.query);
      if (!user) return fail(w.notFound.artist(step.query ?? ""));
      useSearch.getState().close();
      tab.setTab("library");
      useLibraryNav.getState().open({ kind: "artist", user, from: "all" });
      return done(w.opened);
    }
    case "playlist": {
      const query = step.query ?? "";
      const found =
        (await findMine(query).catch(() => null)) ??
        (await searchPlaylists(query).catch(() => null))?.items[0] ??
        null;
      if (!found) return fail(w.notFound.playlist(query));
      useSearch.getState().close();
      tab.setTab("library");
      useLibraryNav.getState().open({ kind: "playlist", playlist: found, from: "playlists" });
      return done(w.opened);
    }
    case "track": {
      const track = await trackOf(step.query);
      if (!track) return fail(step.query ? w.notFound.track(step.query) : w.nothingPlays);
      useSearch.getState().close();
      tab.setTab("library");
      useLibraryNav.getState().open({ kind: "track", track, from: "all" });
      return done(w.opened);
    }
    case "now_playing":
      usePanels.getState().showFull(true);
      return done(w.opened);
    case "lyrics":
      usePanels.getState().showLyrics(true);
      return done(w.opened);
    case "queue":
      usePanels.getState().showQueue(true);
      return done(w.opened);
    default:
      return fail(w.unclear);
  }
}

function setting(step: Step): Card[] {
  const w = words();
  const sound = useSound.getState();
  const on = step.value === null ? true : step.value > 0;
  switch (step.what) {
    case "night":
      sound.setNight(on);
      return done(on ? w.settings.nightOn : w.settings.nightOff);
    case "level":
      sound.setLevel(on);
      return done(on ? w.settings.levelOn : w.settings.levelOff);
    case "equaliser":
      sound.setEqualiserOn(on);
      return done(on ? w.settings.eqOn : w.settings.eqOff);
    case "crossfade": {
      const seconds = step.value === null ? 6 : Math.max(0, Math.min(12, Math.round(step.value)));
      sound.setCrossfade(seconds);
      return done(seconds > 0 ? w.settings.crossfade(seconds) : w.settings.crossfadeOff);
    }
    case "preset": {
      const want = squash(step.query ?? "");
      const presets = tr().sound.presets as Partial<Record<string, string>>;
      const preset = PRESETS.find(
        (one) => squash(one.id) === want || squash(presets[one.id] ?? "") === want,
      );
      if (!preset) return fail(w.unclear);
      sound.pickPreset(preset.id);
      return done(w.settings.preset(presets[preset.id] ?? preset.id));
    }
    case "drawing": {
      const drawing = (DRAWINGS as readonly string[]).includes(step.query ?? "")
        ? (step.query as Drawing)
        : "auto";
      usePrefs.getState().set("drawing", drawing);
      return done(w.settings.drawing[drawing]);
    }
    case "mini":
      if (!useMini.getState().open && on) openMini();
      return done(w.opened);
    default:
      return fail(w.unclear);
  }
}

// --- One step ------------------------------------------------------------------------

export async function runStep(step: Step): Promise<Card[]> {
  const w = words();
  const p = player();
  switch (step.do) {
    case "mix":
      return step.mix ? tuneMix(step.mix) : playMix();
    case "mix_reset":
      return [
        {
          kind: "ask",
          text: w.mix.resetAsk,
          tracks: [],
          yes: {
            label: w.mix.resetYes,
            run: async () => {
              const { resetSelection } = await import("@/features/ai/steer");
              const back = resetSelection();
              const focusBefore = useFocus.getState().focus;
              useFocus.getState().set(null);
              return done(w.mix.resetDone, {
                label: w.undo,
                run: () => {
                  back();
                  useFocus.getState().set(focusBefore);
                  return done(w.mix.undone);
                },
              });
            },
          },
        },
      ];
    case "play":
      return play(step);
    case "pause":
      p.setPlaying(false);
      return done(w.player.paused);
    case "resume":
      if (!currentTrack(p)) return playMix();
      p.setPlaying(true);
      return done(w.player.resumed);
    case "next":
      if (!currentTrack(p)) return fail(w.nothingPlays);
      p.next("skip");
      return done(w.player.next);
    case "previous":
      if (!currentTrack(p)) return fail(w.nothingPlays);
      p.previous();
      return done(w.player.previous);
    case "shuffle": {
      const want = step.value === null ? true : step.value > 0;
      const is = p.original !== null;
      if (want !== is) p.toggleShuffle();
      return done(want ? w.player.shuffleOn : w.player.shuffleOff);
    }
    case "repeat": {
      const mode = step.what === "one" || step.what === "all" ? step.what : "off";
      p.setRepeat(mode);
      return done(w.player.repeat[mode]);
    }
    case "volume":
      return volume(step);
    case "seek":
      if (!currentTrack(p) || step.value === null) return fail(w.nothingPlays);
      p.seek(Math.max(0, step.value));
      return done(w.player.seek(Math.round(step.value)));
    case "speed": {
      const speed = step.value ?? 1;
      useSpeed.getState().setSpeed(speed);
      return done(w.player.speed(useSpeed.getState().speed));
    }
    case "sleep": {
      const minutes = step.value ?? 0;
      useSleep.getState().setSleep(minutes > 0 ? Math.round(minutes) : null);
      return done(minutes > 0 ? w.player.sleep(Math.round(minutes)) : w.player.sleepOff);
    }
    case "queue_add": {
      const track = await findTrack(step.query ?? "");
      if (!track) return fail(w.notFound.track(step.query ?? ""));
      if (!currentTrack(p)) {
        await playRadio(track);
        return done(w.play.track(track.title, track.user?.username ?? ""));
      }
      p.playNext(track, { kind: "search", title: step.query ?? track.title });
      return done(w.player.queued(track.title));
    }
    case "queue_clear":
      p.clearAhead();
      return done(w.player.cleared);
    case "radio": {
      const track = await trackOf(step.query);
      if (!track) return fail(step.query ? w.notFound.track(step.query) : w.nothingPlays);
      await playRadio(track);
      return done(w.play.radio(track.title));
    }
    case "like":
      return likeStep(step);
    case "unlike":
      return unlikeStep(step);
    case "repost": {
      const track = await trackOf(step.query);
      if (!track) return fail(step.query ? w.notFound.track(step.query) : w.nothingPlays);
      try {
        await repostTrack(track.id);
        refresh("reposts");
        return done(w.library.reposted(track.title));
      } catch {
        return fail(w.library.writeFailed);
      }
    }
    case "follow":
      return followStep(step, true);
    case "unfollow":
      return followStep(step, false);
    case "play_filter":
      return playFiltered(step);
    case "playlist_create":
      return createStep(step);
    case "playlist_add":
      return addStep(step);
    case "playlist_delete":
      return deleteStep(step);
    case "playlist_rename":
      return renameStep(step);
    case "count":
      return countStep(step);
    case "top":
      return topStep(step);
    case "why":
      return whyStep();
    case "now":
      return nowStep();
    case "open":
      return open(step);
    case "setting":
      return setting(step);
    case "say":
      return [];
  }
}

/** Every step in order; one that breaks says so and the rest still run. */
export async function runSteps(steps: readonly Step[]): Promise<Card[]> {
  const cards: Card[] = [];
  for (const step of steps) {
    try {
      cards.push(...(await runStep(step)));
    } catch {
      cards.push({ kind: "fail", text: words().stepFailed });
    }
  }
  return cards;
}
