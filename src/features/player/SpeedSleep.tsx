import { Minus, Plus } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { minutesLeft, useSleep } from "@/features/player/sleep";
import { SPEED_MAX, SPEED_MIN, SPEED_STEP, speedLabel, useSpeed } from "@/features/player/speed";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useT } from "@/i18n";

// Two steppers for the «…» menus (the bar's and «Сейчас играет»'s): how fast
// the music plays, and when it stops by itself.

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

/** The longest a sleep timer goes, and how far each press moves it, in minutes. */
const SLEEP_MAX = 180;
const SLEEP_STEP = 5;

const stepRound =
  "grid size-8 shrink-0 place-content-center rounded-full bg-tint/[0.06] text-fg-muted transition-colors hover:text-fg disabled:opacity-30";

/**
 * One line: a name, then «−  value  +». The value itself is a press too
 * (`onValue`): back to normal speed, or the timer off.
 */
function Stepper({
  name,
  value,
  on,
  onLess,
  onMore,
  onValue,
  lessOff,
  moreOff,
  extra,
}: {
  name: string;
  value: string;
  on: boolean;
  onLess: () => void;
  onMore: () => void;
  onValue: () => void;
  lessOff: boolean;
  moreOff: boolean;
  extra?: ReactNode;
}) {
  return (
    <div className="flex h-11 items-center gap-1.5 px-3">
      <span className="min-w-0 flex-1 truncate font-bold text-[14px] text-fg-muted">{name}</span>
      {extra}
      <button
        type="button"
        onClick={onLess}
        disabled={lessOff}
        aria-label={`${name} −`}
        className={stepRound}
      >
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onValue}
        className={`h-8 min-w-[64px] rounded-full px-2 font-extrabold text-[13.5px] tabular-nums transition-colors ${on ? "bg-pill text-ink" : "text-fg"}`}
      >
        {value}
      </button>
      <button
        type="button"
        onClick={onMore}
        disabled={moreOff}
        aria-label={`${name} +`}
        className={stepRound}
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * The phone's «…» in «Сейчас играет», kept small: speed and sleep as two
 * steppers, any value rather than four chips. The sleep timer is set a moment
 * after the last press, so stepping through 5, 10, 15 says so once.
 */
export function CompactSpeedSleep() {
  const t = useT();
  const words = t.player.bar;
  const speed = useSpeed((s) => s.speed);
  const sleep = useSleep((s) => s.sleep);
  const hasTrack = usePlayer((s) => currentTrack(s) !== null);
  const now = useMinuteTick(sleep?.kind === "minutes");
  const left = minutesLeft(sleep, now);
  const { setSpeed } = useSpeed.getState();
  const { setSleep } = useSleep.getState();
  // What the stepper shows while presses come in; `null` once it has been set.
  const [draft, setDraft] = useState<number | null>(null);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (wait.current) clearTimeout(wait.current);
    },
    [],
  );
  const minutes = draft ?? left ?? 0;
  const stepSleep = (by: number) => {
    const next = Math.min(
      SLEEP_MAX,
      Math.max(0, Math.round((minutes + by) / SLEEP_STEP) * SLEEP_STEP),
    );
    setDraft(next);
    if (wait.current) clearTimeout(wait.current);
    wait.current = setTimeout(() => {
      wait.current = null;
      setDraft(null);
      setSleep(next === 0 ? null : next);
    }, 700);
  };
  const atTrack = sleep?.kind === "track" && draft === null;

  return (
    <>
      <Stepper
        name={words.speed}
        value={speedLabel(speed)}
        on={speed !== 1}
        onLess={() => setSpeed(speed - SPEED_STEP)}
        onMore={() => setSpeed(speed + SPEED_STEP)}
        onValue={() => setSpeed(1)}
        lessOff={speed <= SPEED_MIN}
        moreOff={speed >= SPEED_MAX}
      />
      <Stepper
        name={words.sleepTimer}
        value={
          atTrack ? words.sleepTrack : minutes > 0 ? words.sleepMinutes(minutes) : words.sleepOff
        }
        on={atTrack || minutes > 0}
        onLess={() => stepSleep(-SLEEP_STEP)}
        onMore={() => stepSleep(SLEEP_STEP)}
        onValue={() => {
          if (wait.current) clearTimeout(wait.current);
          setDraft(null);
          // Off when on; when off, «at the end of this track».
          if (sleep) setSleep(null);
          else if (hasTrack) setSleep("track");
        }}
        lessOff={!atTrack && minutes <= 0}
        moreOff={minutes >= SLEEP_MAX}
      />
    </>
  );
}
