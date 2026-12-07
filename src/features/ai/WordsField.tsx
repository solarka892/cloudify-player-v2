import { ArrowRight, Sparkles } from "lucide-react";
import { useState } from "react";
import { applyIntent, intentParts, interpret } from "@/features/ai/words";
import { useT } from "@/i18n";

// «Подборка по словам» on the home hero, under the moods: write what you
// want to hear, press Enter, and the selection's own controls move to it
// (the moment's sliders, what you are doing, the balance) and it plays.
// Simple words work by rules alone; a model, if set up and allowed, reads
// anything. The line under it says how the words were read, and by whom.

export function WordsField() {
  const t = useT();
  const words = t.ai.words;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  const submit = async () => {
    const typed = text.trim();
    if (!typed || busy) return;
    setBusy(true);
    setSaid(words.thinking);
    try {
      const reading = await interpret(typed);
      if (!reading.intent.understood) {
        setSaid(words.notUnderstood);
        return;
      }
      const playing = applyIntent(reading.intent);
      const parts = intentParts(reading.intent, t).join(" · ") || words.asUsual;
      const by = reading.by === "model" ? words.byModel : words.byRules;
      setSaid(`${words.understood(parts)} · ${by}${playing ? "" : ` — ${words.gathering}`}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="mt-4 max-w-[460px] phone:max-w-none"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <label className="flex h-10 items-center gap-2 rounded-[20px] bg-[var(--color-smoke)] pr-1 pl-3.5 shadow-[inset_0_0_0_1px_var(--color-rim)] backdrop-blur-[6px] transition-colors duration-150 focus-within:bg-[var(--color-smoke-hover)]">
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
          className="mt-2 pl-3.5 font-bold text-[13px] text-tint/70 [text-shadow:0_2px_12px_var(--color-haze)]"
        >
          {said}
        </p>
      )}
    </form>
  );
}
