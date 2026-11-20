import { LEARNING_PLAYS } from "@/features/selection/engine";
import type { Learning } from "@/features/selection/useSelection";
import { useT } from "@/i18n";

// The honest note of how much the selection has learned: ten marks filling up
// over its first thirty plays, «Правила по умолчанию» before the first one.
// Gone once it has learned enough to have most of the say.

export function LearnBadge({
  learning,
  plays,
  onLight = false,
}: {
  learning: Learning;
  plays: number;
  /** On the light it is smoke with a rim; on a panel, a quiet well. */
  onLight?: boolean;
}) {
  const t = useT();
  if (learning === "learned") return null;
  const said = t.selection.badge;
  const lit = learning === "learning" ? Math.min(10, Math.round((plays / LEARNING_PLAYS) * 10)) : 0;
  const words =
    learning === "learning"
      ? said.learning(plays, LEARNING_PLAYS)
      : learning === "unreadable"
        ? said.unreadable
        : said.rules;
  return (
    <span
      title={learning === "learning" ? said.learningHint(LEARNING_PLAYS) : said.rulesHint}
      className={`inline-flex h-7 shrink-0 items-center gap-2 rounded-full pr-3 pl-2.5 font-bold text-[12.5px] ${
        onLight
          ? "bg-[var(--color-smoke)] text-tint/85 shadow-[inset_0_0_0_1px_var(--color-rim)] backdrop-blur-[6px]"
          : "bg-tint/[0.06] text-fg-muted"
      }`}
    >
      <span aria-hidden="true" className="flex gap-0.5">
        {Array.from({ length: 10 }, (_, i) => (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: ten fixed marks
            key={i}
            className={`h-2.5 w-1 rounded-sm ${i < lit ? "bg-glow-1" : "bg-tint/[0.22]"}`}
          />
        ))}
      </span>
      {words}
    </span>
  );
}
