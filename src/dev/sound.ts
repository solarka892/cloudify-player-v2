// Development only: how tracks «sound», made up from their ids so every
// track always gets the same answer, after a short wait as if measured.

import type { KnownSound } from "@/api/sound";

const known = new Map<number, KnownSound>();

function madeUp(trackId: number): KnownSound {
  const seed = (n: number) =>
    (((Math.sin(trackId * 12.9898 + n * 78.233) * 43_758.5453) % 1) + 1) % 1;
  return {
    trackId,
    whole: false,
    profile: {
      lufs: -16 + seed(1) * 9,
      peakDb: -1.5 + seed(2) * 1.4,
      bpm: seed(3) > 0.2 ? Math.round(80 + seed(4) * 90) : null,
      bpmConfidence: seed(5),
      energy: seed(6),
      brightness: seed(7),
      seconds: 30,
    },
  };
}

/** The sound commands' answers; `undefined` for any other command. */
export async function answerSound(
  command: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  switch (command) {
    case "sound_profile": {
      const id = Number(args.trackId);
      const found = known.get(id) ?? madeUp(id);
      if (!known.has(id)) await new Promise((resolve) => setTimeout(resolve, 600));
      known.set(id, found);
      return found;
    }
    case "sound_profiles_known":
      return ((args.trackIds as number[]) ?? []).flatMap((id) => {
        const found = known.get(id);
        return found ? [found] : [];
      });
    case "sound_forget": {
      const count = known.size;
      known.clear();
      return count;
    }
    default:
      return undefined;
  }
}
