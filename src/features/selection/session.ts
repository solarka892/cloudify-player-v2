import { create } from "zustand";
import { relatedTracks, trackStation } from "@/api/player";
import type { Track } from "@/api/types";
import { queryClient } from "@/app/queryClient";
import { noteMore, takeBackRejected } from "@/features/diary/record";
import { isTrack, leanTrack } from "@/features/player/resume";
import { onLeave, type QueueOptions, usePlayer } from "@/features/player/store";
import { useMoment } from "@/features/selection/context";
import {
  explainer,
  NOVELTY_STEPS,
  type Pick,
  type Pool,
  type Seed,
  type Selection,
  type SelectionInput,
  type SelectionSettings,
  type SessionPlay,
  SOURCES,
  type SourceId,
  type SourceSetting,
  type Steer,
  select,
  tracksOf,
} from "@/features/selection/engine";
import { focusNow, leanOf, leftOutBy, useFocus } from "@/features/selection/focus";
import { hiddenNow, useHidden } from "@/features/selection/hidden";
import { MOODS, type MoodId } from "@/features/selection/moods";
import { nextSeed } from "@/features/selection/random";
import { useSelectionSettings } from "@/features/selection/settings";
import {
  EARLY_SKIP_SECONDS,
  forgetSkip,
  rememberSkip,
  skippedTracks,
} from "@/features/selection/skipped";
import { tr } from "@/i18n";

// «Подборка» while it plays: the mood, the order's seed, what was pressed this
// session («больше такого», «не то», early skips), what was heard out, liked
// and left (the session's short memory) and why each queued track was picked.
// Every one of these changes what comes next at once: the part of the queue
// after the playing track is picked again, and «Вернуть» takes a press back.
// What the diary learns a little later, and the radios that grow from it,
// reach the playing queue the same way.

/** Everything the engine reads that comes from the library and the diary, not from this session. */
export interface BaseInput {
  likes: SelectionInput["likes"];
  history: SelectionInput["history"];
  pools: SelectionInput["pools"];
  taste: SelectionInput["taste"];
  sounds?: SelectionInput["sounds"];
  moment?: SelectionInput["moment"];
  momentTaste?: SelectionInput["momentTaste"];
  /** What the app hears in the tracks' prints, where it can: the long memory, this session, the twins. */
  alike?: SelectionInput["alike"];
  sessionAlike?: SelectionInput["sessionAlike"];
  twins?: SelectionInput["twins"];
}

/** How long a SoundCloud list stays fresh for the selection. */
export const LIST_STALE_MS = 30 * 60_000;

interface SessionState {
  mood: MoodId;
  /** One order per run; a refill moves it on. */
  seed: number;
  steers: readonly Steer[];
  /** What was heard out, liked and left in the middle while the selection played: its short memory. */
  heard: readonly SessionPlay[];
  /** Radios and related lists fetched for «больше такого» (and a like), by the track it was pressed on. */
  extra: ReadonlyMap<number, readonly Pool[]>;
  /** Why each track of the queue the player holds was picked: the «почему» line reads it. */
  picks: ReadonlyMap<number, Pick>;
  /** The last build's places, so a rebuild moves only what a press changed. */
  places: ReadonlyMap<number, number> | null;
  /** Bumped when a skip is remembered, so the preview leaves that track out. */
  skips: number;
  /** The library and the diary as the shell last read them. */
  base: BaseInput | null;
}

export const useSelectionSession = create<SessionState>()(() => ({
  mood: "usual",
  seed: Math.floor(Math.random() * 2 ** 31),
  steers: [],
  heard: [],
  extra: new Map(),
  picks: new Map(),
  places: null,
  skips: 0,
  base: null,
}));

/** The shell's latest reading of the library and the diary. */
export function provide(base: BaseInput) {
  const before = useSelectionSession.getState().base;
  useSelectionSession.setState({ base });
  const liked = before ? noticeLikes(before.likes, base.likes) : false;
  // The diary closed a play, or the radios grew from what was just heard out: the
  // playing queue follows at once, not only after its two hundred tracks.
  const moved =
    before !== null &&
    ((before.taste?.plays ?? 0) !== (base.taste?.plays ?? 0) ||
      poolsKey(before.pools) !== poolsKey(base.pools));
  // Heard out, liked, or the radios grew: what comes next was already planned and
  // stays (as «Моя волна» keeps its next few); only the rest is picked again.
  if (liked || moved) rebuild(PLANNED);
  // The diary changed (a play written, a play forgotten, everything erased): the reasons say so.
  // The first reading also explains a queue the last run left, kept without its reasons.
  if (
    !before ||
    before.taste !== base.taste ||
    before.sounds !== base.sounds ||
    before.alike !== base.alike
  )
    refreshFacts();
}

/** What the pools hold, in short: the same lists read again are not a change. */
function poolsKey(pools: readonly Pool[]): string {
  return pools
    .map(
      (pool) =>
        `${pool.source}:${pool.seed?.track.id ?? ""}:${pool.tracks.length}:${pool.tracks[0]?.id ?? ""}`,
    )
    .join("|");
}

/** How far down the likes a just-put heart can be. */
const FRESH_TOP = 5;
/** The session's memory keeps this many plays, and none older than this. */
const HEARD_MOST = 60;
const HEARD_MS = 3 * 3_600_000;

function hear(play: SessionPlay) {
  useSelectionSession.setState((s) => ({
    heard: [...s.heard.filter((one) => play.at - one.at < HEARD_MS), play].slice(-HEARD_MOST),
  }));
}

/**
 * A heart put on (or taken off) a track the selection played: the session
 * leans towards it at once and its radio joins. Returns whether anything changed.
 */
function noticeLikes(before: readonly Track[], now: readonly Track[]): boolean {
  if (before === now || before.length === 0 || !playingSelection()) return false;
  const player = usePlayer.getState();
  // Only the tracks this queue has played, up to the one playing now.
  const played = new Map(
    player.queue.slice(0, player.index + 1).map((entry) => [entry.track.id, entry.track]),
  );
  const was = new Set(before.map((track) => track.id));
  const is = new Set(now.map((track) => track.id));
  // A new heart goes to the top of the likes; one further down is only the full list arriving.
  const fresh = new Set(now.slice(0, FRESH_TOP).map((track) => track.id));
  let changed = false;
  for (const [id, track] of played) {
    const heardLiked = useSelectionSession
      .getState()
      .heard.some((play) => play.how === "liked" && play.track.id === id);
    if (fresh.has(id) && !was.has(id) && !heardLiked) {
      hear({ track, how: "liked", from: fromOf(track), at: Date.now() });
      void grow(track, "liked");
      changed = true;
    } else if (!is.has(id) && was.has(id) && heardLiked) {
      useSelectionSession.setState((s) => {
        const extra = new Map(s.extra);
        if (extra.get(id)?.[0]?.seed?.reason === "liked") extra.delete(id);
        return {
          heard: s.heard.filter((play) => !(play.how === "liked" && play.track.id === id)),
          extra,
        };
      });
      changed = true;
    }
  }
  return changed;
}

/** Works out again why each queued track is there, from the diary as it is now. */
function refreshFacts() {
  const s = useSelectionSession.getState();
  if (!s.base || s.picks.size === 0) return;
  const explain = explainer({
    ...s.base,
    pools: [...morePools(s.extra), ...s.base.pools],
    steers: s.steers,
    session: s.heard,
    now: Date.now(),
  });
  const picks = new Map<number, Pick>();
  for (const [id, pick] of s.picks) picks.set(id, { ...pick, facts: explain(pick) });
  useSelectionSession.setState({ picks });
}

const playingSelection = () => {
  const player = usePlayer.getState();
  return player.source?.kind === "selection" && player.index >= 0;
};

/** The pools the session added for «больше такого», before the library's own. */
function morePools(extra: ReadonlyMap<number, readonly Pool[]>): Pool[] {
  return [...extra.values()].flat();
}

/** Builds a queue from the latest library and diary and this session's presses. */
export function build(patch: {
  seed?: number;
  exclude?: ReadonlySet<number>;
  places?: ReadonlyMap<number, number> | null;
  before?: readonly Track[];
}): Selection | null {
  const s = useSelectionSession.getState();
  if (!s.base) return null;
  const focus = focusNow();
  const found = focus ? useFocus.getState().found : [];
  const focusPools: Pool[] = found.length > 0 ? [{ source: "stations", tracks: found }] : [];
  return select({
    ...s.base,
    pools: [...focusPools, ...morePools(s.extra), ...s.base.pools],
    describedBy: focus ? leanOf(focus) : undefined,
    keepOut: focus ? (leftOutBy(focus) ?? undefined) : undefined,
    mood: s.mood,
    seed: patch.seed ?? s.seed,
    skipped: skippedTracks(),
    hidden: hiddenNow(),
    steers: s.steers,
    session: s.heard,
    settings: useSelectionSettings.getState().settings,
    exclude: patch.exclude,
    places: patch.places ?? undefined,
    before: patch.before,
    now: Date.now(),
  });
}

/** Keeps why each track was picked, for the queue the player now holds. */
function remember(selection: Selection, fresh: boolean) {
  useSelectionSession.setState((s) => {
    const picks = new Map(fresh ? [] : s.picks);
    for (const pick of selection.picks) picks.set(pick.track.id, pick);
    return { picks, places: selection.places };
  });
}

/**
 * How many of the next tracks a quiet change (a track heard out, a like) leaves
 * where they are. «Моя волна» does the same: it plays its planned five and only
 * then asks again, while a skip or a press replans at once. Without it the
 * queue changed under you after every track.
 */
const PLANNED = 4;

/** The queue after the playing track is picked again: a press, a mood or a setting changed. */
export function rebuild(keepAhead = 0) {
  if (!playingSelection()) return;
  const player = usePlayer.getState();
  const { queue, index } = player;
  // What played, what plays and what the person added stay, and the next
  // `keepAhead` of the selection's own; the rest is picked again.
  const planned = queue
    .slice(index + 1)
    .filter((entry) => !entry.added)
    .slice(0, keepAhead)
    .map((entry) => entry.track);
  const plannedIds = new Set(planned.map((track) => track.id));
  const kept = queue.filter(
    (entry, i) => i <= index || (i > index && (entry.added || plannedIds.has(entry.track.id))),
  );
  const selection = build({
    exclude: new Set(kept.map((entry) => entry.track.id)),
    places: useSelectionSession.getState().places,
    // What plays now and what the person added come first: the new part starts after them.
    before: kept.map((entry) => entry.track),
  });
  if (!selection) return;
  player.replaceUpcoming([...planned, ...tracksOf(selection)]);
  remember(selection, false);
}

/** The player's side of the endless queue: more tracks when it runs low, and what skips teach. */
function options(): QueueOptions {
  return {
    refill: (exclude) => {
      const seed = nextSeed(useSelectionSession.getState().seed);
      useSelectionSession.setState({ seed });
      const before = usePlayer.getState().queue.map((entry) => entry.track);
      let selection = build({ seed, exclude, before });
      // Everything has had a turn: start the round again rather than stop, keeping only
      // the last few songs and artists apart.
      if (selection && selection.picks.length === 0)
        selection = build({ seed, before: before.slice(-20) });
      if (!selection) return [];
      remember(selection, false);
      return tracksOf(selection);
    },
    onSkip: (track, reason, position) => {
      if (reason === "dislike") {
        steer({ kind: "less", track, from: fromOf(track), at: Date.now() });
        rememberSkip(track.id);
        useSelectionSession.setState((s) => ({ skips: s.skips + 1 }));
        const said = tr().selection.said;
        usePlayer
          .getState()
          .say(
            said.notThis(track.title),
            { label: said.undo, run: () => takeBackNotThis(track) },
            said.notThisShort,
          );
      } else if (reason === "skip" && position < EARLY_SKIP_SECONDS) {
        steer({ kind: "skip", track, from: fromOf(track), at: Date.now() });
        // A favourite skipped early is «not now», not «never»: the diary rests it a while.
        if (!isLiked(track.id)) {
          rememberSkip(track.id);
          useSelectionSession.setState((s) => ({ skips: s.skips + 1 }));
        }
      } else {
        return;
      }
      // The player moves on after telling: what comes next is picked again once it has.
      queueMicrotask(rebuild);
    },
  };
}

function isLiked(id: number): boolean {
  return useSelectionSession.getState().base?.likes.some((track) => track.id === id) ?? false;
}

/** Leaving the last quarter is as good as hearing it out; the middle says a little against. */
const LATE_SHARE = 0.75;

// Heard out or left after the first half-minute while the selection plays: the
// session's short memory takes it, and what comes next is picked again. Early
// skips and «не то» come through the queue's own `onSkip`.
onLeave((track, reason, position) => {
  if (!playingSelection()) return;
  let how: SessionPlay["how"];
  if (reason === "ended") how = "finished";
  else if (reason === "skip" && position >= EARLY_SKIP_SECONDS) {
    const duration = track.durationMs / 1000;
    how = duration > 0 && position >= duration * LATE_SHARE ? "finished" : "mid";
  } else return;
  hear({ track, how, from: fromOf(track), at: Date.now() });
  // The player moves on after telling: what comes next is picked again once it has.
  // Heard out keeps the planned few; left in the middle is a skip and replans at once.
  const keep = how === "finished" ? PLANNED : 0;
  queueMicrotask(() => rebuild(keep));
});

/** The track a queued track's radio or related list grew from, if it came from one. */
function fromOf(track: Track): number | null {
  return useSelectionSession.getState().picks.get(track.id)?.seed?.track.id ?? null;
}

function steer(press: Steer) {
  useSelectionSession.setState((s) => ({ steers: [...s.steers, press] }));
}

/** Plays the selection from its `index`-th track. */
export function start(selection: Selection, index = 0) {
  const tracks = tracksOf(selection);
  if (tracks.length === 0) return;
  usePlayer.getState().playQueue(tracks, index, { kind: "selection" }, options());
  remember(selection, true);
  // The plain selection leans on no started-from track: an earlier start lets go.
  for (const press of useSelectionSession.getState().steers) {
    if (press.kind === "from") takeBackFrom(press.track);
  }
}

/**
 * «Подборка по треку»: our own selection, pushed off from `track`. The track
 * plays at once and leans the rest — its artist, genre and sound, its radio
 * and related tracks once SoundCloud answers — and from there the selection
 * learns as it always does: the lean fades like any press. Not SoundCloud's
 * «радио по треку», which is its own station. Returns whether it started.
 */
export function startFrom(track: Track): boolean {
  const s = useSelectionSession.getState();
  if (!s.base) return false;
  const at = Date.now();
  // A new start replaces an older one, and its lists leave with it; other presses stay.
  const extra = new Map(s.extra);
  for (const old of s.steers) {
    if (old.kind === "from" && extra.get(old.track.id)?.[0]?.seed?.reason === "from") {
      extra.delete(old.track.id);
    }
  }
  useSelectionSession.setState({
    steers: [
      ...s.steers.filter((press) => press.kind !== "from"),
      { kind: "from", track, from: null, at },
    ],
    extra,
  });
  const selection = build({ exclude: new Set([track.id]), before: [track] });
  const tracks = selection ? tracksOf(selection) : [];
  // Started from the playing track: it goes on from where it is, not from the start.
  const player = usePlayer.getState();
  const playing = player.queue[player.index]?.track.id === track.id;
  player.playQueue(
    [track, ...tracks],
    0,
    { kind: "selection", title: track.title },
    { ...options(), startAt: playing ? player.position : 0 },
  );
  if (selection) remember(selection, true);
  void growFrom(track, at);
  return true;
}

/** The started-from track's radio and related tracks join, while that start still stands. */
async function growFrom(track: Track, at: number) {
  const pools = await fetchMore(track, "from");
  const standing = () =>
    useSelectionSession
      .getState()
      .steers.some(
        (press) => press.kind === "from" && press.track.id === track.id && press.at === at,
      );
  if (!standing() || pools.length === 0) return;
  useSelectionSession.setState((s) => ({ extra: new Map(s.extra).set(track.id, pools) }));
  rebuild();
}

/** «Подборка по треку» from a button: starts it, or says the selection is not ready yet. */
export function playMixFrom(track: Track) {
  if (!startFrom(track)) usePlayer.getState().say(tr().library.menu.fromTrackWait);
}

/** The track the selection is pushed off from now, if it still is. */
export function useStartedFrom(): Track | null {
  return useSelectionSession((s) => s.steers.find((press) => press.kind === "from")?.track ?? null);
}

/**
 * «✕» on the home's «Подборка по „…“»: the selection lets go of the track it
 * was started from and goes on as the usual one, from the next track.
 */
export function letGoFrom() {
  for (const press of useSelectionSession.getState().steers) {
    if (press.kind === "from") takeBackFrom(press.track);
  }
  const player = usePlayer.getState();
  if (player.source?.kind === "selection" && player.source.title) {
    usePlayer.setState({ source: { kind: "selection" } });
  }
}

function takeBackFrom(track: Track) {
  useSelectionSession.setState((s) => {
    const extra = new Map(s.extra);
    if (extra.get(track.id)?.[0]?.seed?.reason === "from") extra.delete(track.id);
    return {
      steers: s.steers.filter((press) => !(press.kind === "from" && press.track.id === track.id)),
      extra,
    };
  });
  rebuild();
}

/** The selection's side of a queue kept for the next run. */
interface SelectionSave {
  mood: MoodId;
  seed: number;
  /** The tracks radios and related lists grew from, each once. */
  seeds: Track[];
  /** Where each queued track came from; why is worked out again from the diary as it is then. */
  picks: {
    id: number;
    source: SourceId;
    seed: { id: number; reason: Seed["reason"]; at: number | null } | null;
  }[];
}

/** What a selection queue of `tracks` needs to go on after a restart: its mood, its order and its picks. */
export function saveSelection(tracks: readonly Track[]): SelectionSave {
  const s = useSelectionSession.getState();
  const seeds = new Map<number, Track>();
  const picks: SelectionSave["picks"] = [];
  for (const track of tracks) {
    const pick = s.picks.get(track.id);
    if (!pick) continue;
    if (pick.seed) seeds.set(pick.seed.track.id, leanTrack(pick.seed.track));
    picks.push({
      id: track.id,
      source: pick.source,
      seed: pick.seed && { id: pick.seed.track.id, reason: pick.seed.reason, at: pick.seed.at },
    });
  }
  return { mood: s.mood, seed: s.seed, seeds: [...seeds.values()], picks };
}

const MOOD_IDS = new Set<unknown>(MOODS.map((mood) => mood.id));
const SOURCE_IDS = new Set<unknown>(SOURCES);
const SEED_REASONS = new Set<unknown>(["finished", "played", "liked", "more", "from"]);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** A kept selection side that holds together; a pick that does not is left out. */
function selectionSaveOf(value: unknown): SelectionSave | null {
  if (!isObject(value) || !MOOD_IDS.has(value.mood) || !isNumber(value.seed)) return null;
  if (!Array.isArray(value.seeds) || !value.seeds.every(isTrack) || !Array.isArray(value.picks)) {
    return null;
  }
  const picks = value.picks.filter((pick: unknown): pick is SelectionSave["picks"][number] => {
    if (!isObject(pick) || !isNumber(pick.id) || !SOURCE_IDS.has(pick.source)) return false;
    const seed = pick.seed;
    return (
      seed === null ||
      (isObject(seed) &&
        isNumber(seed.id) &&
        SEED_REASONS.has(seed.reason) &&
        (seed.at === null || isNumber(seed.at)))
    );
  });
  return { mood: value.mood as MoodId, seed: value.seed, seeds: value.seeds, picks };
}

/**
 * Picks a selection queue the last run left back up: its mood, its order and
 * where each track came from (why is worked out again from the diary as it is
 * now). Returns what the player needs to keep refilling it.
 */
export function resumeSelection(saved: unknown, tracks: readonly Track[]): QueueOptions {
  const save = selectionSaveOf(saved);
  if (save) {
    const queued = new Map(tracks.map((track) => [track.id, track]));
    const seeds = new Map(save.seeds.map((track) => [track.id, track]));
    const picks = new Map<number, Pick>();
    for (const kept of save.picks) {
      const track = queued.get(kept.id);
      if (!track) continue;
      const grewFrom = kept.seed ? seeds.get(kept.seed.id) : undefined;
      const seed: Seed | null =
        kept.seed && grewFrom
          ? { track: grewFrom, reason: kept.seed.reason, at: kept.seed.at }
          : null;
      picks.set(track.id, { track, source: kept.source, seed, facts: [] });
    }
    useSelectionSession.setState({ mood: save.mood, seed: save.seed, picks, places: null });
    refreshFacts();
  }
  return options();
}

/** A new mood: a playing selection keeps its track and changes what follows. */
export function chooseMood(mood: MoodId) {
  beforeHand();
  useSelectionSession.setState({ mood });
  rebuild();
  changedByHand();
}

/** What you are doing or the mood sliders changed: what comes next is picked again. */
export function momentChanged() {
  rebuild();
  changedByHand();
}

/**
 * «Больше такого» on the playing track: its artist and tracks like it come
 * sooner, from now on, and the diary remembers it.
 */
export function moreLikeThis() {
  if (!playingSelection()) return;
  const player = usePlayer.getState();
  const track = player.queue[player.index]?.track;
  if (!track) return;
  const s = useSelectionSession.getState();
  const said = tr().selection.said;
  if (s.steers.some((press) => press.kind === "more" && press.track.id === track.id)) {
    player.say(said.alreadyMore(track.title));
    return;
  }
  steer({ kind: "more", track, from: fromOf(track), at: Date.now() });
  noteMore(track.id, true);
  rebuild();
  player.say(
    said.more(track.title),
    { label: said.undo, run: () => takeBackMore(track) },
    said.moreShort,
  );
  // Its own radio and related tracks join as soon as SoundCloud answers.
  void grow(track, "more");
}

/** Whether a «больше такого» or a like on `track` still stands. */
function stillAsked(track: Track, reason: "more" | "liked"): boolean {
  const s = useSelectionSession.getState();
  return reason === "more"
    ? s.steers.some((press) => press.kind === "more" && press.track.id === track.id)
    : s.heard.some((play) => play.how === "liked" && play.track.id === track.id);
}

/** A track's own radio and related tracks join the session's pools, then what comes next is picked again. */
async function grow(track: Track, reason: "more" | "liked") {
  // A like on a track «больше такого» already grew from adds nothing new.
  if (reason === "liked" && useSelectionSession.getState().extra.has(track.id)) return;
  const pools = await fetchMore(track, reason);
  if (!stillAsked(track, reason) || pools.length === 0) return;
  const now = useSelectionSession.getState();
  useSelectionSession.setState({ extra: new Map(now.extra).set(track.id, pools) });
  // A like leans what comes after the planned few; «больше такого» is asked for now.
  rebuild(reason === "liked" ? PLANNED : 0);
}

/** «Не то» on the playing track: skipped, never offered again, and less of what is like it. */
export function notThis() {
  if (!playingSelection()) return;
  usePlayer.getState().next("dislike");
}

async function fetchMore(track: Track, reason: "more" | "liked" | "from"): Promise<Pool[]> {
  const seed: Seed = { track, reason, at: Date.now() };
  const [station, related] = await Promise.allSettled([
    queryClient.fetchQuery({
      queryKey: ["station", track.id],
      queryFn: () => trackStation(track.id),
      staleTime: LIST_STALE_MS,
    }),
    queryClient.fetchQuery({
      queryKey: ["related", track.id],
      queryFn: () => relatedTracks(track.id),
      staleTime: LIST_STALE_MS,
    }),
  ]);
  // Whatever did not come is simply missing: the artist's lean still works.
  const pools: Pool[] = [];
  if (station.status === "fulfilled")
    pools.push({ source: "stations", seed, tracks: station.value });
  if (related.status === "fulfilled")
    pools.push({ source: "related", seed, tracks: related.value });
  return pools;
}

function takeBackMore(track: Track) {
  useSelectionSession.setState((s) => {
    const extra = new Map(s.extra);
    extra.delete(track.id);
    return {
      steers: s.steers.filter((press) => !(press.kind === "more" && press.track.id === track.id)),
      extra,
    };
  });
  noteMore(track.id, false);
  rebuild();
}

function takeBackNotThis(track: Track) {
  useSelectionSession.setState((s) => ({
    steers: s.steers.filter((press) => !(press.kind === "less" && press.track.id === track.id)),
    skips: s.skips + 1,
  }));
  forgetSkip(track.id);
  takeBackRejected(track.id);
  rebuild();
}

/** A press taken back from the desk, as its «Вернуть» would. */
export function takeBack(press: Steer) {
  if (press.kind === "more") takeBackMore(press.track);
  else if (press.kind === "less") takeBackNotThis(press.track);
  else if (press.kind === "from") takeBackFrom(press.track);
}

/** How much is new, as the balance shows it: «Любимое» and «Незнакомое» pin it to its ends. */
export function balanceOf(mood: MoodId, novelty: number): number {
  if (mood === "fav") return 0;
  if (mood === "new") return NOVELTY_STEPS;
  return novelty;
}

/** The balance moved: a pinned mood lets go of it, and what follows follows the new balance. */
export function setBalance(novelty: number) {
  beforeHand();
  const pinned = ["fav", "new"].includes(useSelectionSession.getState().mood);
  if (pinned) useSelectionSession.setState({ mood: "usual" });
  const settings = useSelectionSettings.getState();
  const before = settings.settings;
  settings.setNovelty(novelty);
  // The same number as before: no setting changed, but the mood did.
  if (pinned && useSelectionSettings.getState().settings === before) rebuild();
  changedByHand();
}

/** A source switched or weighed on the desk: as any setting, and the wave starts anew. */
export function setSourceByHand(id: SourceId, patch: Partial<SourceSetting>) {
  beforeHand();
  useSelectionSettings.getState().setSource(id, patch);
  changedByHand();
}

// «Моя волна» starts anew when its settings change: a fresh track at once, picked by
// the new settings, and «Вернуть» brings back the old ones and the track where it was.
// A change by hand is a burst (a slider dragged, a few chips pressed): the state as it
// stood before the first of them is kept, and the wave starts once the hand rests.

/** How long the hand rests before the wave starts anew. */
const HAND_RESTS_MS = 700;

interface BeforeHand {
  mood: MoodId;
  settings: SelectionSettings;
  moment: {
    hard: ReturnType<typeof useMoment.getState>["hard"];
    dark: ReturnType<typeof useMoment.getState>["dark"];
    activity: ReturnType<typeof useMoment.getState>["activity"];
  };
  queue: Track[];
  index: number;
  position: number;
}

let handBefore: BeforeHand | null = null;
let handTimer: ReturnType<typeof setTimeout> | null = null;

/** Keeps the state as it stands, unless a burst of changes already kept it. */
export function beforeHand() {
  if (handBefore || !playingSelection()) return;
  const player = usePlayer.getState();
  const { hard, dark, activity } = useMoment.getState();
  handBefore = {
    mood: useSelectionSession.getState().mood,
    settings: useSelectionSettings.getState().settings,
    moment: { hard, dark, activity },
    queue: player.queue.map((entry) => entry.track),
    index: player.index,
    position: player.position,
  };
}

function changedByHand() {
  if (!handBefore) return;
  if (handTimer) clearTimeout(handTimer);
  handTimer = setTimeout(startAnew, HAND_RESTS_MS);
}

/** The wave from a fresh track, picked by the settings as they are now. */
function startAnew() {
  handTimer = null;
  const old = handBefore;
  handBefore = null;
  if (!old || !playingSelection()) return;
  const player = usePlayer.getState();
  const heard = player.queue.slice(0, player.index + 1).map((entry) => entry.track);
  const added = player.queue
    .slice(player.index + 1)
    .filter((entry) => entry.added)
    .map((entry) => entry.track);
  const selection = build({
    exclude: new Set([...heard, ...added].map((track) => track.id)),
    places: useSelectionSession.getState().places,
    before: heard,
  });
  const [first, ...rest] = selection ? tracksOf(selection) : [];
  if (!selection || !first) return;
  // What the person queued plays right after the first new track.
  player.playQueue(
    [...heard, first, ...added, ...rest],
    heard.length,
    { kind: "selection" },
    options(),
  );
  remember(selection, false);
  const said = tr().selection.said;
  usePlayer
    .getState()
    .say(said.anew, { label: said.undo, run: () => backToBefore(old) }, said.anewShort);
}

/** «Вернуть»: the settings as they were, and the old track from where it was left. */
function backToBefore(old: BeforeHand) {
  if (handTimer) clearTimeout(handTimer);
  handTimer = null;
  handBefore = null;
  useSelectionSession.setState({ mood: old.mood });
  useSelectionSettings.getState().put(old.settings);
  useMoment.setState(old.moment);
  if (old.queue.length === 0 || old.index < 0) return;
  usePlayer.getState().playQueue(
    old.queue,
    old.index,
    { kind: "selection" },
    {
      ...options(),
      startAt: old.position,
    },
  );
}

/** A setting changed while the selection plays: what follows follows it at once. */
useSelectionSettings.subscribe((now, before) => {
  if (now.settings !== before.settings) rebuild();
});

/** An artist or a genre left out (or let back) for today: what follows follows it at once. */
useHidden.subscribe((now, before) => {
  if (now.items !== before.items) rebuild();
});

/** The kind of music asked for changed, or its tracks arrived: what follows follows it at once. */
useFocus.subscribe((now, before) => {
  if (now.focus !== before.focus || now.found !== before.found) rebuild();
});
