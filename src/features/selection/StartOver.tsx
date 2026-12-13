import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { START_OVER_WORD, saysStartOver, useFresh } from "@/features/selection/fresh";
import { bringBack, startOver } from "@/features/selection/startAgain";
import { actionPill, yesPill } from "@/features/settings/parts";
import { useT } from "@/i18n";

/**
 * «Сбросить подборку» at the foot of «Настроить подборку»: asked in place, and
 * said yes to only by typing the word — it sets aside everything learned.
 */
export function StartOver() {
  const t = useT();
  const words = t.selection.startOver;
  const learnFrom = useFresh((s) => s.learnFrom);
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (asking) field.current?.focus();
  }, [asking]);
  const ready = saysStartOver(typed);
  const close = () => {
    setAsking(false);
    setTyped("");
  };

  return (
    <div className="mt-7 border-line border-t pt-5">
      {asking ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!ready) return;
            startOver();
            close();
          }}
        >
          <p className="max-w-[560px] font-bold text-[13.5px] text-fg-muted leading-snug">
            {words.ask}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="flex h-[34px] w-[220px] items-center rounded-full bg-tint/[0.06] px-3.5 transition-colors focus-within:bg-tint/[0.1] phone:w-full">
              <span className="sr-only">{words.typeLabel(START_OVER_WORD)}</span>
              <input
                ref={field}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                // The window's own keys (space plays) stay out of the field; Esc only steps back.
                onKeyDown={(event) => {
                  event.stopPropagation();
                  if (event.key === "Escape") close();
                }}
                placeholder={START_OVER_WORD}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={40}
                className="min-w-0 flex-1 bg-transparent font-bold text-[14px] text-fg outline-none placeholder:text-tint/35"
              />
            </label>
            <button type="submit" disabled={!ready} className={`${yesPill} disabled:opacity-40`}>
              {words.yes}
            </button>
            <button type="button" onClick={close} className={actionPill}>
              {words.no}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            onClick={() => setAsking(true)}
            title={words.hint}
            className={actionPill}
          >
            <RotateCcw aria-hidden="true" />
            {words.button}
          </button>
          {learnFrom !== null && (
            <button type="button" onClick={bringBack} className={actionPill}>
              {words.bringBack}
            </button>
          )}
          {learnFrom !== null && (
            <span className="font-bold text-[13px] text-fg-faint">{words.since(learnFrom)}</span>
          )}
        </div>
      )}
    </div>
  );
}
