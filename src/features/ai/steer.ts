import { PLAYING, type SourceAmount, type WordsIntent } from "@/api/ai";
import { searchTracks, searchUsers } from "@/api/search";
import type { Track } from "@/api/types";
import { genresIn } from "@/features/ai/genreWords";
import { openAiSettings } from "@/features/ai/open";
import { aiReady, useAi } from "@/features/ai/store";
import { balanceFor, intentParts, interpret } from "@/features/ai/words";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useMoment } from "@/features/selection/context";
import { canPlayHere, SOURCES } from "@/features/selection/engine";
import { focusFrom, growFocus, useFocus } from "@/features/selection/focus";
import { endOfDay, genreKey, type Hidden, useHidden } from "@/features/selection/hidden";
import { nextSeed } from "@/features/selection/random";
import {
  build,
  moreLikeThis,
  notThis,
  rebuild,
  setBalance,
  start,
  startFrom,
  takeBack,
  useSelectionSession,
} from "@/features/selection/session";
import { useSelectionSettings } from "@/features/selection/settings";
import { tr, type Words } from "@/i18n";

// «Управлять подборкой словами»: «давай что-нибудь новенькое», «похожее на X»,
// «без этого артиста на сегодня», «поменьше лайков», «сбрось волну». The words
// (read by the model, or by the rules for simple ones) only turn the knobs the
// desk and the player already have — the mood sliders, the balance, each
// source, «больше такого» / «не то», a start from a track, an artist or a
// genre left out for today. The selection's own code still picks every track.
// Whatever one request changed comes back with one «Вернуть».

/** Everything a request can move, as it was before it. */
interface Snapshot {
  mood: ReturnType<typeof useSelectionSession.getState>["mood"];
  steers: ReturnType<typeof useSelectionSession.getState>["steers"];
  heard: ReturnType<typeof useSelectionSession.getState>["heard"];
  extra: ReturnType<typeof useSelectionSession.getState>["extra"];
  settings: ReturnType<typeof useSelectionSettings.getState>["settings"];
  hard: ReturnType<typeof useMoment.getState>["hard"];
  dark: ReturnType<typeof useMoment.getState>["dark"];
  activity: ReturnType<typeof useMoment.getState>["activity"];
  hidden: readonly Hidden[];
}

function take(): Snapshot {
  const session = useSelectionSession.getState();
  const moment = useMoment.getState();
  return {
    mood: session.mood,
    steers: session.steers,
    heard: session.heard,
    extra: session.extra,
    settings: useSelectionSettings.getState().settings,
    hard: moment.hard,
    dark: moment.dark,
    activity: moment.activity,
    hidden: useHidden.getState().items,
  };
}

/** Puts every knob back as `snapshot` had it; a press made since is taken back as its own «Вернуть» would. */
function putBack(snapshot: Snapshot) {
  const before = new Set(snapshot.steers);
  for (const press of useSelectionSession.getState().steers) {
    if (!before.has(press)) takeBack(press);
  }
  useSelectionSession.setState({
    mood: snapshot.mood,
    steers: snapshot.steers,
    heard: snapshot.heard,
    extra: snapshot.extra,
  });
  useMoment.setState({ hard: snapshot.hard, dark: snapshot.dark, activity: snapshot.activity });
  useHidden.getState().set(snapshot.hidden);
  useSelectionSettings.getState().put(snapshot.settings);
  rebuild();
}

/** What one request did. */
export interface Change {
  /** What moved, in words, in the order it was done. */
  parts: string[];
  /** Puts everything back; `null` when nothing moved. */
  undo: (() => void) | null;
  /** The selection plays now; `false` while it is still gathering. */
  playing: boolean;
  /** «Сбрось»: nothing was changed — the person is asked first (see {@link resetSelection}). */
  askReset: boolean;
}

const WEIGHT: Readonly<Record<Exclude<SourceAmount, "off">, number>> = {
  less: 0.5,
  usual: 1,
  more: 2,
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** An artist by name: one the selection already knows first, else SoundCloud's first match. */
async function findArtist(name: string): Promise<{ id: number; name: string } | null> {
  const base = useSelectionSession.getState().base;
  const known = [
    ...usePlayer.getState().queue.map((entry) => entry.track),
    ...(base?.likes ?? []),
    ...(base?.pools.flatMap((pool) => pool.tracks) ?? []),
  ];
  const user = known.find((track) => track.user && same(track.user.username, name))?.user;
  if (user) return { id: user.id, name: user.username };
  try {
    const found = (await searchUsers(name)).items[0];
    return found ? { id: found.id, name: found.username } : null;
  } catch {
    return null;
  }
}

/** The first track SoundCloud finds for `name` that can play here in full. */
async function findTrack(name: string): Promise<Track | null> {
  try {
    const found = await searchTracks(name);
    return found.items.find((track) => canPlayHere(track) && !track.access.preview) ?? null;
  } catch {
    return null;
  }
}

/**
 * Turns the knobs `intent` names, then plays the selection if it is not
 * playing yet. Returns what moved, in words, and how to take it all back.
 */
export async function steerBy(intent: WordsIntent, t: Words): Promise<Change> {
  const words = t.ai.steer;
  if (intent.reset) return { parts: [], undo: null, playing: false, askReset: true };
  const snapshot = take();
  const parts: string[] = [];
  const player = () => usePlayer.getState();
  const playingTrack = currentTrack(player());
  const inSelection = () => player().source?.kind === "selection";

  // The mood: the sliders, what you are doing, the balance — as the hero's field always did.
  const moodSaid = intent.hard !== 0 || intent.dark !== 0 || intent.activity !== null;
  if (moodSaid) {
    const moment = useMoment.getState();
    moment.setHard(intent.hard);
    moment.setDark(intent.dark);
    moment.setActivity(intent.activity);
    // «Бодрее» and «Спокойнее» would pull against the sliders; the words win.
    const { mood } = useSelectionSession.getState();
    if (mood === "up" || mood === "calm") useSelectionSession.setState({ mood: "usual" });
  }
  if (intent.newness !== null) setBalance(balanceFor(intent.newness));
  parts.push(...intentParts(intent, t));

  // Each source: off, less often, as usual, more often.
  for (const source of SOURCES) {
    const amount = intent.sources?.[source];
    if (!amount) continue;
    useSelectionSettings
      .getState()
      .setSource(source, amount === "off" ? { on: false } : { on: true, weight: WEIGHT[amount] });
    parts.push(words.source(t.selection.sourceNames[source], words.amounts[amount]));
  }

  // Left out for today.
  const until = endOfDay(Date.now());
  if (intent.hideArtist) {
    const artist =
      intent.hideArtist === PLAYING
        ? playingTrack?.user
          ? { id: playingTrack.user.id, name: playingTrack.user.username }
          : null
        : await findArtist(intent.hideArtist);
    if (artist) {
      useHidden.getState().hide({ kind: "artist", ...artist, until });
      parts.push(words.hideArtist(artist.name));
    } else {
      parts.push(
        intent.hideArtist === PLAYING
          ? words.nothingPlaying
          : words.artistNotFound(intent.hideArtist),
      );
    }
  }
  if (intent.hideGenre) {
    const genre =
      intent.hideGenre === PLAYING ? (playingTrack?.genre ?? "").trim() : intent.hideGenre;
    if (genre) {
      useHidden.getState().hide({ kind: "genre", genre: genreKey(genre), until });
      parts.push(words.hideGenre(genreKey(genre)));
    } else {
      parts.push(intent.hideGenre === PLAYING ? words.noGenre : words.nothingPlaying);
    }
  }

  // The playing track: «больше такого», «не то», or a selection from a track.
  let started = false;
  if (intent.like) {
    const from = intent.like === PLAYING ? playingTrack : await findTrack(intent.like);
    if (from && startFrom(from)) {
      started = true;
      parts.push(words.like(from.title));
    } else if (!from) {
      parts.push(intent.like === PLAYING ? words.nothingPlaying : words.trackNotFound(intent.like));
    }
  }
  if (intent.more && !started) {
    if (playingTrack && inSelection()) {
      moreLikeThis();
      parts.push(words.more(playingTrack.title));
    } else if (playingTrack && startFrom(playingTrack)) {
      started = true;
      parts.push(words.like(playingTrack.title));
    } else parts.push(words.nothingPlaying);
  }
  if (intent.less) {
    if (playingTrack && inSelection()) {
      notThis();
      parts.push(words.less(playingTrack.title));
    } else if (playingTrack) {
      player().next("dislike");
      parts.push(words.less(playingTrack.title));
    } else parts.push(words.nothingPlaying);
  }

  // Not playing yet: the selection starts, set the way the words asked.
  let playing = inSelection();
  if (!playing) {
    const fresh = build({});
    if (fresh) {
      start(fresh);
      playing = true;
    }
  }
  return { parts, undo: () => putBack(snapshot), playing, askReset: false };
}

/**
 * «Сбрось подборку», once the person said yes: this session's presses and
 * plays, the moment's sliders, the panel's settings and what is left out for
 * today go back to the start. The diary keeps everything it learned. Returns
 * how to put it all back.
 */
export function resetSelection(): () => void {
  const snapshot = take();
  useSelectionSession.setState((s) => ({
    mood: "usual",
    steers: [],
    heard: [],
    extra: new Map(),
    seed: nextSeed(s.seed),
    places: null,
  }));
  useMoment.setState({ hard: null, dark: null, activity: null });
  useHidden.getState().set([]);
  useSelectionSettings.getState().reset();
  rebuild();
  return () => putBack(snapshot);
}

/** What a reading would do, said before anything moves (the command line's row). */
export function plannedParts(intent: WordsIntent, t: Words): string[] {
  const words = t.ai.steer;
  if (intent.reset) return [words.resetYes.toLowerCase()];
  const playing = currentTrack(usePlayer.getState());
  const title = playing?.title ?? "…";
  const parts = intentParts(intent, t);
  for (const source of SOURCES) {
    const amount = intent.sources?.[source];
    if (amount) parts.push(words.source(t.selection.sourceNames[source], words.amounts[amount]));
  }
  if (intent.hideArtist) {
    const name =
      intent.hideArtist === PLAYING ? (playing?.user?.username ?? "…") : intent.hideArtist;
    parts.push(words.hideArtist(name));
  }
  if (intent.hideGenre) {
    const genre = intent.hideGenre === PLAYING ? (playing?.genre ?? "…") : intent.hideGenre;
    parts.push(words.hideGenre(genreKey(genre)));
  }
  if (intent.like) parts.push(words.like(intent.like === PLAYING ? title : intent.like));
  if (intent.more) parts.push(words.more(title));
  if (intent.less) parts.push(words.less(title));
  return parts;
}

/** How one request went, for the field it was typed in. */
export interface Told {
  /** The line under the field. */
  line: string;
  /** What the line offers to do next: connect a model, say yes to a reset, take it back. */
  action: { label: string; run: () => Told | undefined } | null;
}

/** A reset, said yes to: it is done, and the line and the player offer «Вернуть». */
function resetNow(): Told {
  const words = tr().ai.steer;
  const undo = resetSelection();
  const back = (): Told => {
    undo();
    return { line: tr().ai.steer.undone, action: null };
  };
  usePlayer.getState().say(words.resetDone, { label: words.undo, run: undo });
  return { line: words.resetDone, action: { label: words.undo, run: back } };
}

/**
 * «Сказать подборке»: reads `text` (the model when it may, else the rules),
 * turns the knobs it names and says what moved, with «Вернуть» in the line
 * and in the player — or asks first, for a reset. Every field and the
 * command line go through here.
 */
export async function tellSelection(text: string): Promise<Told> {
  const reading = await interpret(text);
  // Genres the rules read themselves («гранжа побольше», «без техно»): a model's reading
  // of the words knows no genres to lean to, so these always count.
  const kinds = genresIn(text);
  const saidKinds = kinds.genres.length > 0 || kinds.avoid.length > 0;
  if (saidKinds) {
    reading.intent = {
      ...reading.intent,
      understood: true,
      hideGenre: reading.intent.hideGenre ?? kinds.avoid[0] ?? null,
    };
  }
  const t = tr();
  const words = t.ai.steer;
  const player = usePlayer.getState();
  const focusBefore = useFocus.getState().focus;
  if (kinds.genres.length > 0) {
    const focus = focusFrom({
      genres: kinds.genres,
      tags: [],
      only: kinds.only,
      language: null,
      tempo: null,
    });
    useFocus.getState().set(focus);
    if (focus) void growFocus(focus);
  }
  if (!reading.intent.understood) {
    const needsModel = !aiReady(useAi.getState().view, "words");
    return needsModel
      ? {
          line: words.needsModel,
          action: {
            label: words.connect,
            run: () => {
              openAiSettings();
              return undefined;
            },
          },
        }
      : { line: t.ai.words.notUnderstood, action: null };
  }
  const steered = await steerBy(reading.intent, t);
  const change = saidKinds
    ? {
        ...steered,
        parts: [
          ...steered.parts.filter((part) => !kinds.avoid.some((g) => part.includes(g))),
          ...(kinds.genres.length > 0
            ? [
                kinds.only
                  ? t.assistant.mix.only(kinds.genres.join(", "))
                  : t.assistant.mix.genres(kinds.genres.join(", ")),
              ]
            : []),
          ...(kinds.avoid.length > 0 ? [t.assistant.mix.without(kinds.avoid.join(", "))] : []),
        ],
        undo: () => {
          steered.undo?.();
          useFocus.getState().set(focusBefore);
        },
      }
    : steered;
  if (change.askReset) {
    // The question waits in the field, and in the player for the command line.
    player.say(words.resetAsk, { label: words.resetYes, run: () => void resetNow() });
    return { line: words.resetAsk, action: { label: words.resetYes, run: resetNow } };
  }
  const by = reading.by === "model" ? t.ai.words.byModel : t.ai.words.byRules;
  const said =
    change.parts.length > 0 ? words.changed(change.parts.join(" · ")) : t.ai.words.asUsual;
  const line = `${change.playing ? said : `${said} — ${t.ai.words.gathering}`} · ${by}`;
  const undo = change.undo;
  if (!undo) return { line, action: null };
  player.say(said, { label: words.undo, run: undo });
  return {
    line,
    action: {
      label: words.undo,
      run: () => {
        undo();
        return { line: words.undone, action: null };
      },
    },
  };
}
