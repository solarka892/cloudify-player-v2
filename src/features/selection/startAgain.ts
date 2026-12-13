import { resetSelection } from "@/features/ai/steer";
import { usePlayer } from "@/features/player/store";
import { useFresh } from "@/features/selection/fresh";
import { tr } from "@/i18n";

/**
 * «Сбросить подборку», once the word was typed: everything the selection
 * learned is set aside — the diary's plays until now, this session's presses,
 * the sliders, the panel's settings, what is left out for today — and it
 * learns again from now. The diary keeps every play. «Вернуть» puts it all back.
 */
export function startOver(now = Date.now()): () => void {
  const before = useFresh.getState().learnFrom;
  useFresh.getState().set(now);
  const undoRest = resetSelection();
  const undo = () => {
    useFresh.getState().set(before);
    undoRest();
  };
  const words = tr().selection.startOver;
  usePlayer.getState().say(words.done, { label: words.undo, run: undo });
  return undo;
}

/**
 * «Вернуть выученное», any time later: the selection reads the whole diary
 * again. The sliders and the panel's settings stay as they are now.
 */
export function bringBack() {
  useFresh.getState().set(null);
  usePlayer.getState().say(tr().selection.startOver.broughtBack);
}
