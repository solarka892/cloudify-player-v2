import { useEffect, useRef, useState } from "react";
import { keptCityName } from "@/features/diary/cities";
import { useDiarySettings } from "@/features/diary/queries";
import {
  ACTIVITIES,
  type Activity,
  checkWords,
  faded,
  partOf,
  type Slider,
  strictActivity,
  useMoment,
} from "@/features/selection/context";
import { beforeHand, momentChanged } from "@/features/selection/session";
import { useSelection } from "@/features/selection/useSelection";
import { useT, type Words } from "@/i18n";
import { StepSlider } from "@/ui/StepSlider";

// «Сейчас» in «Настроить подборку»: the moment the selection leans on. The
// mood sliders (they fade back by themselves), what you are doing (never
// guessed), the part of the day, the weather (only when turned on), and the
// check of whether any of it helps.

type MomentWords = Words["selection"]["moment"];
type Shift = keyof MomentWords["shifts"];

const columnName = "mb-3 font-extrabold text-[13px] text-fg-faint";
const note = "font-bold text-[12.5px] text-fg-faint leading-snug";

/** Minutes until a slider is back where it was; `null` when it already is. */
function fadeMinutes(slider: Slider | null, now: number): number | null {
  const left = faded(slider, now);
  if (left === 0) return null;
  return Math.ceil(30 * Math.log(Math.abs(left) / 0.04));
}

/** A slider's sentence: «как обычно», «жёстче», «чуть спокойнее». */
function sliderWords(words: MomentWords, value: number, less: Shift, more: Shift): string {
  if (value === 0) return words.usual;
  const size = Math.abs(value);
  return words.degree(
    words.shifts[value < 0 ? less : more],
    size < 0.4 ? "slight" : size > 0.75 ? "much" : "plain",
  );
}

function Switch({
  on,
  label,
  onChange,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className="relative h-[22px] w-[38px] shrink-0 rounded-full bg-tint/[0.16] transition-colors after:absolute after:top-[3px] after:left-[3px] after:size-4 after:rounded-full after:bg-pill after:transition-transform after:duration-200 aria-checked:bg-glow-1 aria-checked:after:translate-x-4 motion-reduce:after:transition-none"
    />
  );
}

export function MomentBlock() {
  const t = useT();
  const words = t.selection.moment;
  const hard = useMoment((s) => s.hard);
  const dark = useMoment((s) => s.dark);
  const activity = useMoment((s) => s.activity);
  const weatherOn = useMoment((s) => s.weatherOn);
  const weather = useMoment((s) => s.weather);
  const checking = useMoment((s) => s.checking);
  const { setHard, setDark, setActivity, setWeatherOn, setChecking } = useMoment.getState();
  const selection = useSelection();
  const city = useDiarySettings().data?.city ?? null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // A slider moved: what comes next is picked again once the hand rests.
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null);
  const later = () => {
    if (rest.current) clearTimeout(rest.current);
    rest.current = setTimeout(momentChanged, 400);
  };
  useEffect(
    () => () => {
      if (rest.current) clearTimeout(rest.current);
    },
    [],
  );

  const hardNow = Math.round(faded(hard, now) * 10) / 10;
  const darkNow = Math.round(faded(dark, now) * 10) / 10;
  const hardWords = sliderWords(words, hardNow, "calmer", "harder");
  const darkWords = sliderWords(words, darkNow, "lighter", "darker");
  const pick = (id: Activity) => {
    beforeHand();
    setActivity(activity === id ? null : id);
    momentChanged();
  };

  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.85fr)] gap-8 border-tint/[0.06] border-t pt-6 max-[1179px]:grid-cols-2 phone:mt-6 phone:grid-cols-1 phone:gap-7">
      <div className="min-w-0">
        <h3 className={columnName}>{words.mood}</h3>
        <StepSlider
          name={words.hardName}
          value={hardNow}
          min={-1}
          max={1}
          step={0.1}
          text={hardWords}
          left={words.calmer}
          right={words.harder}
          onChange={(value) => {
            beforeHand();
            setHard(value);
            later();
          }}
        />
        <StepSlider
          name={words.darkName}
          value={darkNow}
          min={-1}
          max={1}
          step={0.1}
          text={darkWords}
          left={words.lighter}
          right={words.darker}
          onChange={(value) => {
            beforeHand();
            setDark(value);
            later();
          }}
        />
        <p className={note}>
          {hardNow === 0 && darkNow === 0
            ? words.moodHint
            : words.moodNow(
                hardWords,
                darkWords,
                fadeMinutes(Math.abs(hardNow) >= Math.abs(darkNow) ? hard : dark, now),
              )}
        </p>
      </div>
      <div className="min-w-0">
        <h3 className={columnName}>{words.doing}</h3>
        <div className="flex flex-wrap gap-1.5">
          {ACTIVITIES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={activity === id}
              onClick={() => pick(id)}
              className={`h-[30px] rounded-full px-3 font-bold text-[13px] transition-colors ${activity === id ? "bg-pill text-ink" : "bg-tint/[0.06] text-fg-muted hover:text-fg"}`}
            >
              {words.activities[id]}
            </button>
          ))}
        </div>
        <p className={`mt-2.5 ${note}`}>
          {activity ? words.activityNote(activity, strictActivity(activity)) : words.noActivity}
        </p>
        <p className={`mt-3 ${note}`}>{words.partNow(partOf(now), selection.momentPlays)}</p>
      </div>
      <div className="min-w-0">
        <h3 className={columnName}>{words.weatherAndCheck}</h3>
        <div className="flex items-start gap-3 py-1">
          <div className="min-w-0 flex-1">
            <b className="block font-extrabold text-[14px]">{words.weather}</b>
            <span className={note}>
              {!weatherOn
                ? words.weatherOff
                : !city
                  ? words.weatherNoCity
                  : weather
                    ? words.weatherNow(keptCityName(city), weather.kind, weather.temp)
                    : words.weatherAsking}
            </span>
          </div>
          <Switch on={weatherOn} label={words.weather} onChange={setWeatherOn} />
        </div>
        <div className="mt-3 flex items-start gap-3 py-1">
          <div className="min-w-0 flex-1">
            <b className="block font-extrabold text-[14px]">{words.checkTitle}</b>
            <span className={note}>
              {checking
                ? words.checking(selection.check ? checkWords(selection.check) : null)
                : words.checkOff}
            </span>
          </div>
          <Switch on={checking} label={words.checkName} onChange={setChecking} />
        </div>
      </div>
    </div>
  );
}
