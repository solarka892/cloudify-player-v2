import type { Track } from "@/api/types";
import type { Evidence, Taste } from "@/features/selection/taste";
import { tr } from "@/i18n";

// The likes' cleanup: what you liked once but now leave again and again, as
// the diary saw it. The app only finds them and says why; taking a like off
// is always your own press.

export interface StaleLike {
  track: Track;
  /** Why, in the diary's own figures. */
  plays: number;
  /** Left in its first half-minute. */
  early: number;
  /** Sent away with «не то». */
  rejected: number;
}

/** Heard out, started over, or left in its last quarter: as good as heard. */
const heardOut = (e: Evidence) => e.finished + e.again + e.late;

/**
 * Liked tracks the diary says you leave: never heard out, and left early or
 * sent away at least twice — or nearly always left early over four plays or
 * more. The most left first.
 */
export function staleLikes(likes: readonly Track[], taste: Taste | null): StaleLike[] {
  if (!taste) return [];
  const found: StaleLike[] = [];
  for (const track of likes) {
    const e = taste.tracks.get(track.id);
    if (!e) continue;
    const left = e.early + e.rejected;
    const never = heardOut(e) === 0 && left >= 2;
    const nearlyAlways = e.plays >= 4 && left / e.plays >= 0.75 && heardOut(e) <= 1;
    if (never || nearlyAlways || (e.rejected >= 1 && heardOut(e) === 0)) {
      found.push({ track, plays: e.plays, early: e.early, rejected: e.rejected });
    }
  }
  return found.sort((a, b) => b.early + b.rejected - (a.early + a.rejected) || b.plays - a.plays);
}

/** Why it is offered, in plain words: «пропускал в первые секунды 4 раза из 5». */
export function staleWords(stale: StaleLike): string {
  return tr().library.cleanup.why(stale.plays, stale.early, stale.rejected);
}
