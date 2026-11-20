import type { Play } from "@/api/types";
import { type PartGroup, partTitle } from "@/features/diary/days";
import { usePlayer } from "@/features/player/store";
import { canPlay } from "@/features/selection/engine";
import { tr } from "@/i18n";

/**
 * Plays a part of a day again from one of its plays (its first without one),
 * in the order it was heard, skipping what can no longer play here. The
 * player names it: «Из дневника · ночь на 4-е».
 */
export function playPart(part: PartGroup, today: string, from?: Play) {
  const heard = [...part.plays].reverse().filter((play) => canPlay(play.track));
  const at = from ? heard.findIndex((play) => play.id === from.id) : 0;
  if (at < 0 || heard.length === 0) {
    usePlayer.getState().say(tr().diary.gone);
    return;
  }
  usePlayer.getState().playQueue(
    heard.map((play) => play.track),
    at,
    { kind: "diary", title: partTitle(part.part, part.day, today) },
  );
}
