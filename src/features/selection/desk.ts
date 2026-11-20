import {
  NOVELTY_STEPS,
  type Seed,
  SOURCES,
  type SourceCount,
  type SourceId,
  type SourceSetting,
} from "@/features/selection/engine";
import type { Evidence, Taste } from "@/features/selection/taste";
import { monthYear } from "@/features/selection/why";
import { tr } from "@/i18n";

// The words of «Настроить подборку»: what the balance means, what each source
// holds now (or honestly why it holds nothing yet), and what the diary taught.
// Only counts the engine itself uses; the words are in the dictionary
// (`t.selection.mix`, `t.selection.source`).

/** What a position of the balance means, in one sentence. */
export function sayMix(novelty: number): string {
  const words = tr().selection.mix;
  if (novelty <= 0) return words.familiarOnly;
  if (novelty >= NOVELTY_STEPS) return words.newOnly;
  if (novelty * 2 === NOVELTY_STEPS) return words.even;
  if (novelty * 2 < NOVELTY_STEPS) return words.everyNew(Math.round(NOVELTY_STEPS / novelty));
  return words.everyFamiliar(Math.round(NOVELTY_STEPS / (NOVELTY_STEPS - novelty)));
}

/** The first two tracks a source grew from, by title. */
const titles = (seeds: readonly Seed[]) => seeds.slice(0, 2).map((seed) => seed.track.title);

/** What the desk knows when it describes the sources. */
export interface SourcesInput {
  likes: number;
  counts: Readonly<Record<SourceId, SourceCount>> | null;
  settings: Readonly<Record<SourceId, SourceSetting>>;
  stations: readonly Seed[];
  related: readonly Seed[];
  /** Plays the diary has taught from. */
  plays: number;
  /** When the diary's oldest play started; `null` when it is empty. */
  since: number | null;
  windows: { winter: { from: number; to: number }; yearAgo: { from: number; to: number } } | null;
  now: number;
}

export interface SourceRow extends SourceSetting {
  id: SourceId;
  name: string;
  /** What it holds now, or why it holds nothing. */
  line: string;
  /** Nothing to offer yet: the weight does not apply. */
  empty: boolean;
}

const YEAR_MS = 365.25 * 86_400_000;

/** Every source as the desk lists it, in the engine's order. */
export function sourceRows(input: SourcesInput): SourceRow[] {
  const words = tr().selection;
  const say = words.source;
  const offered = (id: SourceId) => input.counts?.[id].offered ?? 0;
  const since = input.since ?? input.now;
  return SOURCES.map((id): SourceRow => {
    let line: string;
    let empty = false;
    switch (id) {
      case "likes":
        empty = input.likes === 0;
        line = empty ? say.likesEmpty : say.likes(input.likes);
        break;
      case "history":
        empty = offered(id) === 0;
        // History is what played on SoundCloud (and here) that the diary says you hear out.
        line = !empty
          ? say.history(offered(id))
          : input.plays === 0
            ? say.historyLater
            : say.historyEmpty;
        break;
      case "stations": {
        const reason = input.stations[0]?.reason;
        empty = input.stations.length === 0;
        line =
          reason === "finished" || reason === "played" || reason === "liked"
            ? say.stations(titles(input.stations), reason)
            : say.stationsEmpty;
        break;
      }
      case "related":
        empty = input.related.length === 0;
        line = empty ? say.relatedEmpty : say.related(titles(input.related));
        break;
      case "winter":
      case "yearAgo": {
        const window = input.windows?.[id];
        empty = offered(id) === 0;
        if (!empty) {
          line = id === "winter" ? say.winter(offered(id)) : say.yearAgo(offered(id));
        } else if (!window || since > window.from) {
          // The diary does not reach back that far yet: say when it will.
          // A few days past the date, so a time zone never tips it into the month before.
          const ready = (id === "winter" && window ? window.to : since) + YEAR_MS + 3 * 86_400_000;
          line =
            id === "winter"
              ? say.winterLater(monthYear(ready))
              : say.yearAgoLater(monthYear(ready));
        } else {
          line = id === "winter" ? say.winterEmpty : say.yearAgoEmpty;
        }
        break;
      }
    }
    return { id, name: words.sourceNames[id], ...input.settings[id], line, empty };
  });
}

/** One artist the diary knows, with the counts that say how it goes. */
export interface ArtistFact {
  id: number;
  name: string;
  plays: number;
  /** Heard to the end, started over, or left in the last quarter. */
  heardOut: number;
  /** Left within the first half-minute. */
  early: number;
}

export interface Known {
  plays: number;
  /** Artists heard out most, surest first. */
  loved: ArtistFact[];
  /** Artists mostly left in seconds. */
  left: ArtistFact[];
  /** Tracks sent away with «не то». */
  rejected: number;
}

const heardOut = (e: Evidence) => e.finished + e.again + e.late;

/** What the diary has taught, in the engine's own counts. */
export function whatItKnows(taste: Taste | null, names: ReadonlyMap<number, string>): Known {
  if (!taste) return { plays: 0, loved: [], left: [], rejected: 0 };
  const facts = [...taste.artists.entries()].flatMap(([id, e]): ArtistFact[] => {
    const name = names.get(id);
    return name ? [{ id, name, plays: e.plays, heardOut: heardOut(e), early: e.early }] : [];
  });
  // Few plays are little proof: two plays' worth of doubt before the share speaks.
  const sure = (a: ArtistFact) => a.heardOut / (a.plays + 2);
  const loved = facts
    .filter((a) => a.plays >= 3 && a.heardOut * 2 >= a.plays)
    .sort((a, b) => sure(b) - sure(a) || b.plays - a.plays)
    .slice(0, 4);
  const left = facts
    .filter((a) => a.early >= 2 && a.early * 2 >= a.plays)
    .sort((a, b) => b.early - a.early || b.plays - a.plays)
    .slice(0, 3);
  const rejected = [...taste.tracks.values()].filter((e) => e.rejected > 0).length;
  return { plays: taste.plays, loved, left, rejected };
}
