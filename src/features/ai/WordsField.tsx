import { ArrowRight, Sparkles } from "lucide-react";
import { useState } from "react";
import { type Told, tellSelection } from "@/features/ai/steer";
import { aiReady, ensureAi } from "@/features/ai/store";
import { useAssistant } from "@/features/assistant/store";
import { useT } from "@/i18n";

// «Подборка по словам» on the home hero, under the moods, and «Сказать
// подборке» on the desk: write what you want, press Enter, and the
// selection's own knobs move — the mood sliders, what you are doing, the
// balance, its sources, «больше такого» / «не то», a start from a track, an
// artist or a genre left out for today. Simple words work by rules alone; a
// model, if set up and allowed, reads anything. The line under it says what
// moved and by whom; the player's notice has «Вернуть».

export function WordsField({ look = "hero" }: { look?: "hero" | "desk" }) {
  const t = useT();
  const words = look === "hero" ? t.ai.words : t.ai.steer;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Told | null>(null);

  // With a model the words go to «Помощник», which understands anything and
  // answers in its own panel; without one the rules read them right here.
  const submit = async () => {
    const typed = text.trim();
    if (!typed || busy) return;
    const view = await ensureAi();
    if (aiReady(view, "words")) {
      setText("");
      setSaid(null);
      void useAssistant.getState().ask(typed);
      return;
    }
    setBusy(true);
    setSaid({ line: t.ai.words.thinking, action: null });
    try {
      setSaid(await tellSelection(typed));
    } finally {
      setBusy(false);
    }
  };

  const desk = look === "desk";
  return (
    <form
      className={desk ? "mt-4" : "mt-4 max-w-[460px] phone:max-w-none"}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <label
        className={
          desk
            ? "flex h-10 items-center gap-2 rounded-[20px] bg-tint/[0.06] pr-1 pl-3.5 transition-colors duration-150 focus-within:bg-tint/[0.1]"
            : "flex h-10 items-center gap-2 rounded-[20px] bg-[var(--color-smoke)] pr-1 pl-3.5 shadow-[inset_0_0_0_1px_var(--color-rim)] backdrop-blur-[6px] transition-colors duration-150 focus-within:bg-[var(--color-smoke-hover)]"
        }
      >
        <Sparkles className="size-4 shrink-0 text-tint/70" aria-hidden="true" />
        <span className="sr-only">{words.label}</span>
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          // The window's own keys (space plays) stay out of the field.
          onKeyDown={(event) => event.stopPropagation()}
          placeholder={words.placeholder}
          title={words.hint}
          maxLength={200}
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent font-bold text-[14px] text-fg caret-glow-1 outline-none placeholder:text-tint/55"
        />
        {text.trim() && (
          <button
            type="submit"
            disabled={busy}
            aria-label={words.go}
            title={words.go}
            className="grid size-8 shrink-0 place-content-center rounded-full bg-pill text-ink transition-transform duration-150 hover:scale-[1.05] active:scale-[0.95] disabled:opacity-60"
          >
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        )}
      </label>
      {said && (
        <p
          aria-live="polite"
          className={`mt-2 pl-3.5 font-bold text-[13px] text-tint/70 ${desk ? "" : "[text-shadow:0_2px_12px_var(--color-haze)]"}`}
        >
          {said.line}
          {said.action && (
            <>
              {" "}
              <button
                type="button"
                onClick={() => {
                  const next = said.action?.run();
                  if (next) setSaid(next);
                }}
                className="rounded font-extrabold text-glow-1 underline-offset-2 hover:underline"
              >
                {said.action.label}
              </button>
            </>
          )}
        </p>
      )}
    </form>
  );
}
