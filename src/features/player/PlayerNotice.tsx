import { X } from "lucide-react";
import { useEffect } from "react";
import { usePlayer } from "@/features/player/store";
import { useT } from "@/i18n";
import { Presence, useLast } from "@/ui/presence";

/** How long a notice stays before it steps aside on its own. */
const SHOWN_MS = 7000;

/**
 * What the player has to say — «Трек убран», «Свой файл нельзя…», a refusal —
 * floats over the page just above the player, in the middle, and leaves after
 * a while. The player's own line keeps the artist: a notice never takes its
 * place. Its «Вернуть», when there is one, stands beside the words.
 */
export function PlayerNotice() {
  const t = useT();
  const notice = usePlayer((s) => s.notice);
  const action = usePlayer((s) => s.noticeAction);
  const short = usePlayer((s) => s.noticeShort);
  const say = usePlayer((s) => s.say);
  // While it leaves, it keeps showing what it said.
  const shown = useLast(notice ? { notice, action, short } : null);

  // A notice is news, not a state: it steps aside after a while.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => say(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [notice, say]);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-[22] flex justify-center px-4">
      <Presence show={notice !== null}>
        {shown && (
          <div
            role="status"
            style={{ transformOrigin: "50% 100%" }}
            className="sheet-rise pointer-events-auto flex max-w-[min(560px,100%)] items-center gap-3 rounded-full border border-line bg-panel py-2 pr-2 pl-5 font-bold text-[13.5px] text-fg shadow-[0_18px_40px_-16px_var(--color-shadow)]"
          >
            <span className="min-w-0 py-1 leading-snug" title={shown.notice}>
              {shown.short ? (
                <>
                  <span className="phone:hidden">{shown.notice}</span>
                  <span className="hidden phone:inline">{shown.short}</span>
                </>
              ) : (
                shown.notice
              )}
            </span>
            {shown.action && (
              <button
                type="button"
                onClick={() => {
                  shown.action?.run();
                  say(null);
                }}
                className="shrink-0 rounded-full px-2 py-1 font-extrabold text-glow-1 underline-offset-2 hover:underline"
              >
                {shown.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => say(null)}
              aria-label={t.common.close}
              title={t.common.close}
              className="grid size-7 shrink-0 place-content-center rounded-full text-fg-faint transition-colors hover:bg-tint/10 hover:text-fg"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </Presence>
    </div>
  );
}
