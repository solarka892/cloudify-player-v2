import type { StaleLike } from "@/features/library/cleanup";
import { type Kept, resting } from "@/features/library/kept";

// «Чистка лайков» one card at a time: the round's own bookkeeping, with no
// sound, no SoundCloud and no screen in it. What a decision does to the likes
// (taking one off, remembering «оставить») is the view's to do; this only
// says which card is up, what was decided, and how to take the last one back.

/** What was done with a card: taken off, kept, or left for another time. */
export type Verdict = "remove" | "keep" | "skip";

export interface Decision {
  id: number;
  verdict: Verdict;
}

export interface Round {
  /** The cards, in the order they come up; fixed when the round starts. */
  cards: readonly StaleLike[];
  /** One for each card already decided, in order. */
  decisions: readonly Decision[];
}

/**
 * What a round offers: the stale likes, most left first, without those you
 * kept not long ago. The order is fixed here, so a like that leaves the list
 * as it is taken off does not shift the cards still to come.
 */
export function startRound(stale: readonly StaleLike[], kept: Kept, now: number): Round {
  return { cards: stale.filter((one) => !resting(kept, one.track.id, now)), decisions: [] };
}

/** The card up now; `null` once every card is decided. */
export function current(round: Round): StaleLike | null {
  return round.cards[round.decisions.length] ?? null;
}

/** The card after the one up now, to stand behind it (and to get ready). */
export function upNext(round: Round): StaleLike | null {
  return round.cards[round.decisions.length + 1] ?? null;
}

/** «3 из 12»: which card this is, counting from one, and how many there are. */
export function place(round: Round): { at: number; of: number } {
  return { at: Math.min(round.decisions.length + 1, round.cards.length), of: round.cards.length };
}

/** Decides the card up now; nothing changes once every card is decided. */
export function decide(round: Round, verdict: Verdict): Round {
  const card = current(round);
  if (!card) return round;
  return { ...round, decisions: [...round.decisions, { id: card.track.id, verdict }] };
}

/**
 * Takes the last decision back: its card is up again. Says which decision it
 * was, so what it did can be undone too; `null` when nothing is decided yet.
 */
export function undo(round: Round): { round: Round; undone: Decision } | null {
  const undone = round.decisions.at(-1);
  if (!undone) return null;
  return { round: { ...round, decisions: round.decisions.slice(0, -1) }, undone };
}

/** The card a decision was about. */
export function cardOf(round: Round, id: number): StaleLike | null {
  return round.cards.find((card) => card.track.id === id) ?? null;
}

export interface Tally {
  removed: number;
  kept: number;
  skipped: number;
  /**
   * Meant to go, but in the likes again: SoundCloud refused (and «Что не так»
   * says why), or it was taken back from the player's notice.
   */
  stayed: number;
}

/**
 * How the round went, honestly: a like counts as removed only while it is
 * really out of the likes — `liked` is what the likes hold right now.
 */
export function tally(round: Round, liked: ReadonlySet<number>): Tally {
  const out: Tally = { removed: 0, kept: 0, skipped: 0, stayed: 0 };
  for (const { id, verdict } of round.decisions) {
    if (verdict === "keep") out.kept++;
    else if (verdict === "skip") out.skipped++;
    else if (liked.has(id)) out.stayed++;
    else out.removed++;
  }
  return out;
}

/** How long a card's piece plays, in seconds. */
export const PIECE_SECONDS = 25;

/**
 * Where a card's piece starts, in seconds: the loudest stretch of `PIECE`
 * seconds by the waveform (`loudness`, 0…1 at even steps over the track) —
 * usually the chorus or the drop, not the intro — or, without one, a little
 * before the middle. A track barely longer than the piece plays from its start.
 */
export function pieceStart(
  loudness: readonly number[] | null,
  seconds: number,
  piece = PIECE_SECONDS,
): number {
  if (!(seconds > piece + 5)) return 0;
  const last = seconds - piece;
  if (!loudness || loudness.length < 8) return Math.round(Math.min(last, seconds * 0.4));
  const steps = loudness.length;
  const width = Math.max(1, Math.round((piece / seconds) * steps));
  // Not from the very first second: an intro that starts loud is still an intro.
  const first = Math.min(steps - width, Math.floor(steps * 0.05));
  let sum = 0;
  for (let i = first; i < first + width; i++) sum += loudness[i] ?? 0;
  let best = sum;
  let bestAt = first;
  for (let i = first + 1; i + width <= steps; i++) {
    sum += (loudness[i + width - 1] ?? 0) - (loudness[i - 1] ?? 0);
    // A clearly louder stretch only: a long even track keeps the earlier start.
    if (sum > best + 1e-9) {
      best = sum;
      bestAt = i;
    }
  }
  const start = (bestAt / steps) * seconds;
  return Math.round(Math.max(0, Math.min(last, start)));
}
