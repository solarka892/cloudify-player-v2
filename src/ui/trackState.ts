import type { Track } from "@/api/types";
import { tr } from "@/i18n";

/** Why a track won't play in full, said before anyone presses play. */
export function stateBadge(track: Track): string | null {
  const badges = tr().ui.badges;
  if (track.access.policy === "block") return badges.blocked;
  if (!track.access.playable) return track.access.encrypted ? badges.protected : badges.unplayable;
  if (track.access.preview) return badges.preview;
  return null;
}
