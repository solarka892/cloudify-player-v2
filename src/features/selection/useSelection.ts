import { type UseQueryResult, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { diaryTaste } from "@/api/diary";
import { isLocal } from "@/api/localFiles";
import { relatedTracks, trackStation } from "@/api/player";
import { soundProfilesKnown } from "@/api/sound";
import type { DiaryTaste, LikedTrack, Track } from "@/api/types";
import { weatherNow } from "@/api/weather";
import { useDiarySettings } from "@/features/diary/queries";
import { onDiaryWritten } from "@/features/diary/record";
import { useAllLikes, useLikes, useRecentPlays } from "@/features/library/queries";
import { continueAfterTheEnd, usePlayer } from "@/features/player/store";
import {
  type CheckResult,
  checkResult,
  momentNow,
  momentTaste,
  useMoment,
} from "@/features/selection/context";
import {
  canPlayHere,
  LEARNING_PLAYS,
  type Pick,
  type Pool,
  type Seed,
  type Selection,
  type SourceId,
  tracksOf,
} from "@/features/selection/engine";
import { sinceReset, useFresh } from "@/features/selection/fresh";
import { idsKey, useHearing } from "@/features/selection/hearing";
import { useHidden } from "@/features/selection/hidden";
import type { MoodId } from "@/features/selection/moods";
import {
  build,
  chooseMood,
  LIST_STALE_MS,
  provide,
  start,
  useSelectionSession,
} from "@/features/selection/session";
import { useSelectionSettings } from "@/features/selection/settings";
import type { Sounds } from "@/features/selection/sound";
import { learn, type Taste } from "@/features/selection/taste";
import { tr } from "@/i18n";

// «Подборка» as the screens need it. The shell gathers what it is made from —
// your likes, SoundCloud's history, the listening diary, radios and related
// tracks grown from what you heard to the end — once, and every screen reads
// the same answer: what would play now, and how much it has learned.

const NO_TRACKS: readonly Track[] = [];
const NO_LIKED: readonly LikedTrack[] = [];
const NO_PICKS: readonly Pick[] = [];
const NO_POOLS: readonly Pool[] = [];
/** Radios and related lists grow from the track heard to the end last… */
const SEEDS = 1;
/**
 * …and three favourites of the last months, by other artists and other genres
 * where it can, so the wave follows what you hear now without folding into
 * it: when the radios all grew from the last few tracks, each one heard out
 * pulled the next radio closer still.
 */
const ANCHORS = 3;
/** What counts as a favourite now: liked or heard out more than once in this long. */
const TASTE_SPAN_MS = 90 * 86_400_000;
/** Fewer than this many likes in that span: the latest likes stand in, this many. */
const ANCHOR_LEAST = 20;
const ANCHOR_FALLBACK = 150;
/** The favourites the radios grow from change this often. */
const ANCHOR_SLOT_MS = 3 * 3_600_000;
/** The diary is read again at most this often while music plays. */
const TASTE_EVERY_MS = 20_000;

export type SelectionStatus = "loading" | "ready" | "empty" | "error";

/** What the diary means to the selection right now. */
export type Learning =
  /** Nothing in the diary yet: the rules it starts with. */
  | "rules"
  /** Some plays: it leans on them a little. */
  | "learning"
  /** Enough plays that what it learned has most of the say. */
  | "learned"
  /** The diary cannot be read: the rules, until it can. */
  | "unreadable";

interface Feed {
  status: SelectionStatus;
  error: unknown;
  preview: Selection | null;
  /** What the radios and related lists grow from now. */
  seeds: { stations: readonly Seed[]; related: readonly Seed[] };
  /** How many likes the selection reads. */
  likes: number;
  /** What the diary taught, and the artists it names. */
  taste: Taste | null;
  names: ReadonlyMap<number, string>;
  /** Plays the diary has taught it from. */
  plays: number;
  learning: Learning;
  /** The diary reaches back to: when last winter and a year ago will have something. */
  since: number | null;
  windows: { winter: { from: number; to: number }; yearAgo: { from: number; to: number } } | null;
  /** The diary's plays at moments like this one. */
  momentPlays: number;
  /** The check «does the setting help?» as the diary has it now. */
  check: CheckResult | null;
  retry: () => void;
}

const NO_NAMES: ReadonlyMap<number, string> = new Map();

const useFeed = create<Feed>()(() => ({
  status: "loading",
  error: null,
  preview: null,
  seeds: { stations: [], related: [] },
  likes: 0,
  taste: null,
  names: NO_NAMES,
  plays: 0,
  learning: "rules",
  since: null,
  windows: null,
  momentPlays: 0,
  check: null,
  retry: () => {},
}));

/** The moment, worked out again every minute (the sliders fade, the day turns) and on every change. */
function useMomentOf(diary: DiaryTaste | undefined) {
  const activity = useMoment((s) => s.activity);
  const hard = useMoment((s) => s.hard);
  const dark = useMoment((s) => s.dark);
  const weatherOn = useMoment((s) => s.weatherOn);
  const weather = useMoment((s) => s.weather);
  const checking = useMoment((s) => s.checking);
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60_000));
  useEffect(() => {
    const timer = setInterval(() => setMinute(Math.floor(Date.now() / 60_000)), 60_000);
    return () => clearInterval(timer);
  }, []);
  // The weather, only when turned on and a city is named in the diary.
  const settings = useDiarySettings();
  const city = settings.data?.city ?? null;
  const asked = useQuery({
    queryKey: ["weather", city?.lat, city?.lon],
    queryFn: () => weatherNow(city?.lat ?? 0, city?.lon ?? 0),
    enabled: weatherOn && city !== null,
    staleTime: 30 * 60_000,
    refetchInterval: 30 * 60_000,
    retry: false,
  });
  useEffect(() => {
    useMoment.getState().setWeather(weatherOn ? (asked.data ?? null) : null);
  }, [weatherOn, asked.data]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each of these changes the moment
  const moment = useMemo(
    () => momentNow(Date.now()),
    [activity, hard, dark, weatherOn, weather, checking, minute],
  );
  const atMoments = useMemo(
    () => (diary ? momentTaste(diary.plays, moment, Date.now()) : null),
    [diary, moment],
  );
  return { moment, atMoments };
}

/** The most track ids asked about at once. */
const SOUND_IDS = 6000;
const NO_SOUNDS: Sounds = new Map();

/** The tracks whose sound is asked about: the diary's tracks, the candidates and the likes. */
function useSoundIds(
  likes: readonly Track[],
  pools: readonly Pool[],
  taste: Taste | null,
): readonly number[] {
  return useMemo(() => {
    const all = new Set<number>(taste ? taste.tracks.keys() : []);
    for (const pool of pools) for (const track of pool.tracks) all.add(track.id);
    for (const track of likes) all.add(track.id);
    return [...all].slice(0, SOUND_IDS);
  }, [likes, pools, taste]);
}

/**
 * What is already known of how these tracks sound (measured as they played
 * or were saved). Asked again when the set changes, and every few minutes as
 * more gets measured.
 */
function useKnownSounds(ids: readonly number[]): Sounds {
  const key = useMemo(() => idsKey(ids), [ids]);
  const known = useQuery({
    queryKey: ["sounds", "known", key],
    queryFn: async () => {
      const found = await soundProfilesKnown([...ids]);
      return new Map(found.map((one) => [one.trackId, one.profile])) as Sounds;
    },
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    placeholderData: (previous) => previous,
    retry: false,
  });
  return known.data ?? NO_SOUNDS;
}

/** A few lists' answers, in order; the same array while none of them changes. */
const answersOf = (results: UseQueryResult<Track[]>[]) => ({
  lists: results.map((result) => result.data),
  pending: results.length > 0 && results.every((result) => result.isPending),
});

/** A number from 0 to 1 that stays the same for the same id and slot. */
function spread(id: number, slot: number): number {
  let h = (id ^ Math.imul(slot, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296;
}

const genreOfTrack = (track: Track) => (track.genre ?? "").trim().toLowerCase();

/**
 * The favourites of the last months, in an order that changes every few
 * hours: the tracks heard out more than once, and the likes of the last three
 * months (the latest likes when there are few).
 */
export function favouritesOf(
  kept: readonly Track[],
  liked: readonly LikedTrack[],
  now: number,
): Track[] {
  const from = now - TASTE_SPAN_MS;
  let recent = liked.filter((item) => item.likedAt && Date.parse(item.likedAt) >= from);
  if (recent.length < ANCHOR_LEAST) recent = liked.slice(0, ANCHOR_FALLBACK);
  const seen = new Set<number>();
  const all: Track[] = [];
  for (const track of [...kept, ...recent.map((item) => item.track)]) {
    if (seen.has(track.id) || !canPlayHere(track) || isLocal(track)) continue;
    seen.add(track.id);
    all.push(track);
  }
  const slot = Math.floor(now / ANCHOR_SLOT_MS);
  return all
    .map((track) => ({ track, at: spread(track.id, slot) }))
    .sort((a, b) => a.at - b.at)
    .map((one) => one.track);
}

/**
 * Where the radios and related lists grow from: the track you heard to the end
 * last (or, before that, the one that played last), and three favourites of
 * the last months by other artists, in other genres where it can.
 */
export function seedsOf(
  taste: DiaryTaste | undefined,
  history: readonly Track[],
  liked: readonly LikedTrack[],
  now = Date.now(),
): { stations: Seed[]; related: Seed[] } {
  const last = (taste?.finished ?? []).find((f) => canPlayHere(f.track) && !isLocal(f.track));
  const played = history.find((track) => canPlayHere(track) && !isLocal(track));
  const seeds: Seed[] = last
    ? [{ track: last.track, reason: "finished", at: last.at }]
    : played
      ? [{ track: played, reason: "played", at: null }]
      : [];
  const taken = new Set(seeds.map((seed) => seed.track.id));
  const artists = new Set(seeds.map((seed) => seed.track.user?.id));
  const genres = new Set(seeds.map((seed) => genreOfTrack(seed.track)).filter(Boolean));
  const favourites = favouritesOf(taste?.kept ?? [], liked, now);
  // Twice through: first only other genres, then any genre by another artist.
  for (const strict of [true, false]) {
    for (const track of favourites) {
      if (seeds.length >= SEEDS + ANCHORS) break;
      if (taken.has(track.id) || artists.has(track.user?.id)) continue;
      const genre = genreOfTrack(track);
      if (strict && (!genre || genres.has(genre))) continue;
      taken.add(track.id);
      artists.add(track.user?.id);
      if (genre) genres.add(genre);
      seeds.push({ track, reason: "finished", at: null });
    }
  }
  return { stations: seeds, related: seeds };
}

/**
 * Gathers what the selection is made from and keeps the answer current. The
 * shell calls it once; screens read it with {@link useSelection}.
 */
export function useSelectionFeed() {
  const client = useQueryClient();
  // A queue that runs out goes on as the selection, which grows from the tracks just heard.
  useEffect(() => {
    continueAfterTheEnd(() => {
      const preview = useFeed.getState().preview;
      if (!preview || tracksOf(preview).length === 0) return false;
      start(preview);
      usePlayer.getState().say(tr().player.says.endedIntoSelection);
      return true;
    });
    return () => continueAfterTheEnd(null);
  }, []);
  const firstLikes = useLikes();
  const allLikes = useAllLikes();
  const history = useRecentPlays();
  const taste = useQuery({
    queryKey: ["diary", "taste"],
    queryFn: diaryTaste,
    staleTime: TASTE_EVERY_MS,
    retry: false,
  });
  // After «Сбросить подборку» only the plays since then teach it; the diary keeps the rest.
  const learnFrom = useFresh((s) => s.learnFrom);
  const tasteData = useMemo(
    () => (taste.data ? sinceReset(taste.data, learnFrom) : undefined),
    [taste.data, learnFrom],
  );

  // What the player writes to the diary reaches the selection, a little later.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const stop = onDiaryWritten(() => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        void client.invalidateQueries({ queryKey: ["diary", "taste"] });
      }, TASTE_EVERY_MS);
    });
    return () => {
      stop();
      if (timer) clearTimeout(timer);
    };
  }, [client]);

  // All your likes once they are in; the latest two hundred until then.
  const liked = useMemo(() => {
    if (allLikes.complete) return allLikes.items;
    return firstLikes.data?.items ?? NO_LIKED;
  }, [allLikes.complete, allLikes.items, firstLikes.data]);
  const likes = useMemo(() => liked.map((item) => item.track), [liked]);
  const played = useMemo(() => history.items.map((item) => item.track), [history.items]);

  const seeds = useMemo(() => seedsOf(tasteData, played, liked), [tasteData, played, liked]);
  const stations = useQueries({
    queries: seeds.stations.map((seed) => ({
      queryKey: ["station", seed.track.id],
      queryFn: () => trackStation(seed.track.id),
      staleTime: LIST_STALE_MS,
    })),
    combine: answersOf,
  });
  const related = useQueries({
    queries: seeds.related.map((seed) => ({
      queryKey: ["related", seed.track.id],
      queryFn: () => relatedTracks(seed.track.id),
      staleTime: LIST_STALE_MS,
    })),
    combine: answersOf,
  });

  const pools = useMemo((): readonly Pool[] => {
    const out: Pool[] = [];
    seeds.stations.forEach((seed, i) => {
      const tracks = stations.lists[i];
      if (tracks) out.push({ source: "stations", seed, tracks });
    });
    seeds.related.forEach((seed, i) => {
      const tracks = related.lists[i];
      if (tracks) out.push({ source: "related", seed, tracks });
    });
    const diary = tasteData;
    out.push({
      source: "history",
      tracks: diary ? [...played, ...diary.kept] : played,
    });
    if (diary) {
      out.push({
        source: "winter",
        tracks: diary.winter.tracks.map((t) => t.track),
        heard: new Map(diary.winter.tracks.map((t) => [t.track.id, t.times])),
      });
      out.push({
        source: "yearAgo",
        tracks: diary.yearAgo.tracks.map((t) => t.track),
        heard: new Map(diary.yearAgo.tracks.map((t) => [t.track.id, t.times])),
      });
    }
    return out.length > 0 ? out : NO_POOLS;
  }, [seeds, played, tasteData, stations.lists, related.lists]);

  const learned = useMemo(
    () => (tasteData ? learn(tasteData.plays, Date.now()) : null),
    [tasteData],
  );
  const names = useMemo(
    () => (tasteData ? new Map(tasteData.artists.map((a) => [a.id, a.name])) : NO_NAMES),
    [tasteData],
  );

  // How the tracks it could pick and the ones it learned from sound, where that was measured.
  const soundIds = useSoundIds(likes, pools, learned);
  const sounds = useKnownSounds(soundIds);
  // What plays and is pressed this session.
  const steers = useSelectionSession((s) => s.steers);
  const heard = useSelectionSession((s) => s.heard);
  // Where the app can hear: how alike the candidates sound, by their prints, and which are twins.
  const { alike, sessionAlike, twins } = useHearing(soundIds, learned, steers, heard, likes);
  // The moment: the part of the day, what you are doing, the weather, the fading mood sliders.
  const { moment, atMoments } = useMomentOf(tasteData);

  useEffect(() => {
    provide({
      likes,
      history: played,
      pools,
      taste: learned,
      sounds,
      moment,
      momentTaste: atMoments,
      alike,
      sessionAlike,
      twins,
    });
  }, [likes, played, pools, learned, sounds, moment, atMoments, alike, sessionAlike, twins]);

  // What would play now: rebuilt when the library, the diary, the mood or a setting changes.
  const base = useSelectionSession((s) => s.base);
  const mood = useSelectionSession((s) => s.mood);
  const seed = useSelectionSession((s) => s.seed);
  const extra = useSelectionSession((s) => s.extra);
  const skips = useSelectionSession((s) => s.skips);
  const settings = useSelectionSettings((s) => s.settings);
  const hidden = useHidden((s) => s.items);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each of these changes what would play
  const preview = useMemo(
    () => (base ? build({}) : null),
    [base, mood, seed, steers, heard, extra, skips, settings, hidden],
  );

  const pending = firstLikes.isPending || history.pending || taste.isPending;
  const waitingForRadio = mood === "new" && stations.pending;
  const queue = preview?.picks.length ?? 0;
  let status: SelectionStatus;
  if (pending || waitingForRadio) status = "loading";
  else if (firstLikes.isError && queue === 0) status = "error";
  else status = queue > 0 ? "ready" : "empty";

  const plays = learned?.plays ?? 0;
  const learning: Learning = taste.isError
    ? "unreadable"
    : plays === 0
      ? "rules"
      : plays < LEARNING_PLAYS
        ? "learning"
        : "learned";
  const diary = tasteData;
  // «Повторить» asks the lists that failed again; the store keeps one function that reads the latest.
  const again = useRef(() => {});
  again.current = () => {
    void firstLikes.refetch();
    history.retry();
  };

  useEffect(() => {
    useFeed.setState({
      status,
      error: firstLikes.error,
      preview,
      seeds,
      likes: likes.length,
      taste: learned,
      names,
      plays,
      learning,
      since: diary?.since ?? null,
      windows: diary
        ? {
            winter: { from: diary.winter.from, to: diary.winter.to },
            yearAgo: { from: diary.yearAgo.from, to: diary.yearAgo.to },
          }
        : null,
      momentPlays: atMoments?.plays ?? 0,
      check: diary ? checkResult(diary.plays) : null,
    });
  }, [
    status,
    firstLikes.error,
    preview,
    seeds,
    likes,
    learned,
    names,
    plays,
    learning,
    diary,
    atMoments,
  ]);
  useEffect(() => {
    useFeed.setState({ retry: () => again.current() });
  }, []);
}

export interface SourceView {
  id: SourceId;
  /** Candidates it offers now, and how many of them are in the queue. */
  offered: number;
  picked: number;
}

/** The «Подборка» as the screen needs it: what would play now, and the actions that start and steer it. */
export function useSelection() {
  const feed = useFeed();
  const mood = useSelectionSession((s) => s.mood);
  const queue = useMemo(() => (feed.preview ? tracksOf(feed.preview) : NO_TRACKS), [feed.preview]);
  return {
    mood,
    status: feed.status,
    queue,
    preview: queue[0] ?? null,
    error: feed.error,
    retry: feed.retry,
    /** How much of the score is learned (0 … almost 1). */
    learned: feed.preview?.learned ?? 0,
    plays: feed.plays,
    learning: feed.learning,
    since: feed.since,
    windows: feed.windows,
    sources: feed.preview?.sources ?? null,
    /** The preview's picks, with why each is there. */
    picks: feed.preview?.picks ?? NO_PICKS,
    seeds: feed.seeds,
    likesCount: feed.likes,
    taste: feed.taste,
    names: feed.names,
    momentPlays: feed.momentPlays,
    check: feed.check,
    start: (index = 0) => {
      if (feed.preview) start(feed.preview, index);
    },
    chooseMood: (next: MoodId) => chooseMood(next),
  };
}
