import { type UseQueryResult, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { diaryTaste } from "@/api/diary";
import { isLocal } from "@/api/localFiles";
import { relatedTracks, trackStation } from "@/api/player";
import { soundProfilesKnown } from "@/api/sound";
import type { DiaryTaste, Track } from "@/api/types";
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
const NO_PICKS: readonly Pick[] = [];
const NO_POOLS: readonly Pool[] = [];
/** Radios and related lists grow from the track heard to the end last… */
const SEEDS = 1;
/**
 * …and two long-time favourites by other artists (different ones each day), so
 * the wave follows what you hear now without folding into it: when the radios
 * all grew from the last few tracks, each one heard out pulled the next radio
 * closer still.
 */
const ANCHORS = 2;
const ANCHOR_FROM = 30;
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

/**
 * What is already known of how these tracks sound (measured as they played
 * or were saved): the diary's tracks, the candidates and the likes. Asked
 * again when that set changes, and every few minutes as more gets measured.
 */
function useKnownSounds(
  likes: readonly Track[],
  pools: readonly Pool[],
  taste: Taste | null,
): Sounds {
  const ids = useMemo(() => {
    const all = new Set<number>(taste ? taste.tracks.keys() : []);
    for (const pool of pools) for (const track of pool.tracks) all.add(track.id);
    for (const track of likes) all.add(track.id);
    return [...all].slice(0, SOUND_IDS);
  }, [likes, pools, taste]);
  const key = useMemo(
    () => `${ids.length}:${ids.reduce((sum, id) => (sum + id) % 1e15, 0)}`,
    [ids],
  );
  const known = useQuery({
    queryKey: ["sounds", "known", key],
    queryFn: async () => {
      const found = await soundProfilesKnown(ids);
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

/**
 * Where the radios and related lists grow from: the two tracks you heard to the
 * end last, and one long-time favourite by another artist (a different one each
 * day); else what played last.
 */
function seedsOf(
  taste: DiaryTaste | undefined,
  history: readonly Track[],
  likes: readonly Track[],
  now = Date.now(),
): { stations: Seed[]; related: Seed[] } {
  const finished = (taste?.finished ?? [])
    .filter((f) => canPlayHere(f.track) && !isLocal(f.track))
    .slice(0, SEEDS)
    .map((f): Seed => ({ track: f.track, reason: "finished", at: f.at }));
  if (finished.length > 0) {
    const taken = new Set(finished.map((seed) => seed.track.id));
    const artists = new Set(finished.map((seed) => seed.track.user?.id));
    // Favourites heard out more than once, then the likes, for a short diary.
    const anchors = [...(taste?.kept ?? []).slice(0, ANCHOR_FROM), ...likes.slice(0, ANCHOR_FROM)];
    const day = Math.floor(now / 86_400_000);
    const seeds = [...finished];
    for (let i = 0; i < anchors.length && seeds.length < SEEDS + ANCHORS; i++) {
      const track = anchors[(day * 7 + i) % anchors.length] as Track;
      if (!canPlayHere(track) || isLocal(track) || taken.has(track.id)) continue;
      if (artists.has(track.user?.id)) continue;
      taken.add(track.id);
      artists.add(track.user?.id);
      seeds.push({ track, reason: "finished", at: null });
    }
    return { stations: seeds, related: seeds };
  }
  // Nothing heard out yet: the radio grows from what played last, as it always did.
  const played = history.find((track) => canPlayHere(track) && !isLocal(track));
  if (played) return { stations: [{ track: played, reason: "played", at: null }], related: [] };
  const liked = likes.find(canPlayHere);
  return { stations: liked ? [{ track: liked, reason: "liked", at: null }] : [], related: [] };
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
  const likes = useMemo(() => {
    if (allLikes.complete) return allLikes.items.map((item) => item.track);
    return firstLikes.data?.items.map((item) => item.track) ?? NO_TRACKS;
  }, [allLikes.complete, allLikes.items, firstLikes.data]);
  const played = useMemo(() => history.items.map((item) => item.track), [history.items]);

  const seeds = useMemo(() => seedsOf(tasteData, played, likes), [tasteData, played, likes]);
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
  const sounds = useKnownSounds(likes, pools, learned);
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
    });
  }, [likes, played, pools, learned, sounds, moment, atMoments]);

  // What would play now: rebuilt when the library, the diary, the mood or a setting changes.
  const base = useSelectionSession((s) => s.base);
  const mood = useSelectionSession((s) => s.mood);
  const seed = useSelectionSession((s) => s.seed);
  const steers = useSelectionSession((s) => s.steers);
  const heard = useSelectionSession((s) => s.heard);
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
