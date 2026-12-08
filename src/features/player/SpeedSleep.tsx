import { useEffect, useState } from "react";
import { minutesLeft, SLEEP_MINUTES, useSleep } from "@/features/player/sleep";
import { SPEEDS, speedLabel, useSpeed } from "@/features/player/speed";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useT } from "@/i18n";

// Two rows of chips for the «…» menus (the bar's and «Сейчас играет»'s): how
// fast the music plays, and when it stops by itself.

const chip = (on: boolean) =>
  `h-8 min-w-0 rounded-lg px-1 font-bold text-[13px] tabular-nums transition-colors ${on ? "bg-pill text-ink" : "text-fg-muted hover:text-fg"}`;

/** Re-renders once in a while, for «через 12 мин». */
function useMinuteTick(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, [on]);
  return now;
}

export function SpeedSleep() {
  const t = useT();
  const words = t.player.bar;
  const speed = useSpeed((s) => s.speed);
  const sleep = useSleep((s) => s.sleep);
  const hasTrack = usePlayer((s) => currentTrack(s) !== null);
  const now = useMinuteTick(sleep?.kind === "minutes");
  const left = minutesLeft(sleep, now);
  const { setSpeed } = useSpeed.getState();
  const { setSleep } = useSleep.getState();

  return (
    <>
      <div className="px-3 pt-2 pb-1 font-extrabold text-[12.5px] text-fg-faint">{words.speed}</div>
      {/* biome-ignore lint/a11y/useSemanticElements: options of one menu, not a form */}
      <div
        role="group"
        aria-label={words.speed}
        className="mx-1.5 grid grid-cols-4 gap-1 rounded-xl bg-tint/[0.04] p-1"
      >
        {SPEEDS.map((value) => (
          <button
            key={value}
            type="button"
            role="menuitemradio"
            aria-checked={speed === value}
            aria-label={words.speedSet(speedLabel(value))}
            onClick={() => setSpeed(value)}
            className={chip(speed === value)}
          >
            {speedLabel(value)}
          </button>
        ))}
      </div>
      <div className="flex items-baseline justify-between gap-2 px-3 pt-3 pb-1 font-extrabold text-[12.5px] text-fg-faint">
        {words.sleepTimer}
        {sleep && (
          <span className="truncate font-bold text-glow-1">
            {left !== null ? words.sleepLeft(left) : words.sleepLeftTrack}
          </span>
        )}
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: options of one menu, not a form */}
      <div
        role="group"
        aria-label={words.sleepTimer}
        className="mx-1.5 grid grid-cols-3 gap-1 rounded-xl bg-tint/[0.04] p-1"
      >
        <button
          type="button"
          role="menuitemradio"
          aria-checked={sleep === null}
          onClick={() => sleep && setSleep(null)}
          className={chip(sleep === null)}
        >
          {words.sleepOff}
        </button>
        {SLEEP_MINUTES.map((minutes) => {
          const on = sleep?.kind === "minutes" && sleep.minutes === minutes;
          return (
            <button
              key={minutes}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              onClick={() => setSleep(minutes)}
              className={chip(on)}
            >
              {words.sleepMinutes(minutes)}
            </button>
          );
        })}
        <button
          type="button"
          role="menuitemradio"
          aria-checked={sleep?.kind === "track"}
          aria-label={words.sleepTrackLong}
          title={words.sleepTrackLong}
          disabled={!hasTrack}
          onClick={() => setSleep("track")}
          className={`${chip(sleep?.kind === "track")} disabled:opacity-40`}
        >
          {words.sleepTrack}
        </button>
      </div>
    </>
  );
}
