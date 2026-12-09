import { Sparkles } from "lucide-react";
import { plannedParts, tellSelection } from "@/features/ai/steer";
import { aiReady, useAi } from "@/features/ai/store";
import { ruleIntent } from "@/features/ai/words";
import type { Row } from "@/features/command/find";
import type { Words } from "@/i18n";

// «Подборка: …» in the command line: «подборка: что-то грустное под дождь»
// (or just «что-то грустное под дождь») offers to set the selection by those
// words, read the same way as the hero's field.

/** «подборка: …», «mix: …» — the words after it are the wish. */
const NAMED = /^(?:подборк[аиуе]|подбери|mix|selection)\s*[:\-–—]?\s+(.+)$/iu;
/** «что-то грустное…», «хочу…», «something calm…» — the whole line is the wish. */
const WISH =
  /^(?:(?:давай\s+)?что-(?:то|нибудь)|хочу|включи что|музык[уа] для|давай|без этого|поменьше|побольше|больше такого|не то\b|сбрось|похож\p{L}* на|в духе|something|music for|play something|let'?s|more like|not this|reset the mix|similar to)(?:\s|$)/iu;

/** The wish in what was typed, or `null` when the line is not asking for a selection. */
export function wishIn(typed: string): string | null {
  const text = typed.trim();
  const named = text.match(NAMED);
  if (named?.[1]?.trim()) return named[1].trim();
  return WISH.test(text) ? text : null;
}

/** The row for a wish, first in the line; none when nothing could read it. */
export function wordsRows(typed: string, t: Words): Row[] {
  const wish = wishIn(typed);
  if (!wish) return [];
  const rules = ruleIntent(wish);
  const model = aiReady(useAi.getState().view, "words");
  if (!rules.understood && !model) return [];
  const words = t.ai.words;
  return [
    {
      id: "words",
      kind: "command",
      title: words.row(wish),
      line: rules.understood ? plannedParts(rules, t).join(" · ") || words.asUsual : words.rowAsk,
      icon: Sparkles,
      run: () => {
        void tellSelection(wish);
      },
    },
  ];
}
