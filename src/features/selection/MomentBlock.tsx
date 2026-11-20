import { useEffect, useRef, useState } from "react";
import { useDiarySettings } from "@/features/diary/queries";
import {
  ACTIVITIES,
  type Activity,
  checkWords,
  faded,
  type Part,
  partOf,
  type Slider,
  strictActivity,
  useMoment,
} from "@/features/selection/context";
import { momentChanged } from "@/features/selection/session";
import { useSelection } from "@/features/selection/useSelection";
import { StepSlider } from "@/ui/StepSlider";

// «Сейчас» in «Настроить подборку»: the moment the selection leans on. The
// mood sliders (they fade back by themselves), what you are doing (never
// guessed), the part of the day, the weather (only when turned on), and the
// check of whether any of it helps.

const PARTS: Readonly<Record<Part, [string, string]>> = {
  0: ["ночь", "по ночам"],
  1: ["утро", "по утрам"],
  2: ["день", "днём"],
  3: ["вечер", "по вечерам"],
};

const WEATHER_WORDS: Readonly<Record<string, string>> = {
  clear: "ясно",
  clouds: "облачно",
  rain: "дождь",
  snow: "снег",
  fog: "туман",
  storm: "гроза",
};

const columnName = "mb-3 font-extrabold text-[13px] text-fg-faint";
const note = "font-bold text-[12.5px] text-fg-faint leading-snug";

/** Minutes until a slider is back where it was, said plainly. */
function fadeWords(slider: Slider | null, now: number): string | null {
  const left = faded(slider, now);
  if (left === 0) return null;
  const minutes = Math.ceil(30 * Math.log(Math.abs(left) / 0.04));
  return `вернётся к обычному примерно через ${minutes} мин`;
}

/** A slider's sentence: «как обычно», «жёстче», «чуть спокойнее». */
function sliderWords(value: number, less: string, more: string): string {
  if (value === 0) return "как обычно";
  const how = Math.abs(value) < 0.4 ? "чуть " : Math.abs(value) > 0.75 ? "намного " : "";
  return `${how}${value < 0 ? less : more}`;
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
      className="relative h-[22px] w-[38px] shrink-0 rounded-full bg-white/[0.16] transition-colors after:absolute after:top-[3px] after:left-[3px] after:size-4 after:rounded-full after:bg-white after:transition-transform after:duration-200 aria-checked:bg-glow-1 aria-checked:after:translate-x-4 motion-reduce:after:transition-none"
    />
  );
}

export function MomentBlock() {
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
  const part = PARTS[partOf(now)];
  const pick = (id: Activity) => {
    setActivity(activity === id ? null : id);
    momentChanged();
  };

  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.85fr)] gap-8 border-white/[0.06] border-t pt-6 max-[1179px]:grid-cols-2">
      <div className="min-w-0">
        <h3 className={columnName}>Настроение сейчас</h3>
        <StepSlider
          name="Спокойнее или жёстче"
          value={hardNow}
          min={-1}
          max={1}
          step={0.1}
          text={sliderWords(hardNow, "спокойнее", "жёстче")}
          left="Спокойнее"
          right="Жёстче"
          onChange={(value) => {
            setHard(value);
            later();
          }}
        />
        <StepSlider
          name="Светлее или темнее"
          value={darkNow}
          min={-1}
          max={1}
          step={0.1}
          text={sliderWords(darkNow, "светлее", "темнее")}
          left="Светлее"
          right="Темнее"
          onChange={(value) => {
            setDark(value);
            later();
          }}
        />
        <p className={note}>
          {hardNow === 0 && darkNow === 0
            ? "Сдвинь — и подборка подстроится по самому звуку: энергии и яркости. Сами ползунки за час-полтора вернутся к обычному."
            : [
                `Сейчас: ${sliderWords(hardNow, "спокойнее", "жёстче")}, ${sliderWords(darkNow, "светлее", "темнее")}`,
                fadeWords(Math.abs(hardNow) >= Math.abs(darkNow) ? hard : dark, now),
              ]
                .filter(Boolean)
                .join(" · ")}
        </p>
      </div>
      <div className="min-w-0">
        <h3 className={columnName}>Чем занят</h3>
        <div className="flex flex-wrap gap-1.5">
          {ACTIVITIES.map((one) => (
            <button
              key={one.id}
              type="button"
              aria-pressed={activity === one.id}
              onClick={() => pick(one.id)}
              className={`h-[30px] rounded-full px-3 font-bold text-[13px] transition-colors ${activity === one.id ? "bg-white text-ink" : "bg-white/[0.06] text-fg-muted hover:text-fg"}`}
            >
              {one.name}
            </button>
          ))}
        </div>
        <p className={`mt-2.5 ${note}`}>
          {activity
            ? `${ACTIVITIES.find((one) => one.id === activity)?.line ?? ""}${
                strictActivity(activity)
                  ? ". Строго: только то, у чего приложение уже измерило темп и громкость"
                  : ""
              }. Приложение само не угадывает — нажми ещё раз, чтобы снять.`
            : "Скажи, чем занят, — подборка подстроится и запомнит, что ты дослушиваешь за этим."}
        </p>
        <p className={`mt-3 ${note}`}>
          Сейчас {part[0]}: подборка тянется к тому, что ты дослушиваешь {part[1]}
          {selection.momentPlays > 0
            ? ` (в дневнике таких прослушиваний ${selection.momentPlays})`
            : " — как только такие прослушивания появятся в дневнике"}
          .
        </p>
      </div>
      <div className="min-w-0">
        <h3 className={columnName}>Погода и проверка</h3>
        <div className="flex items-start gap-3 py-1">
          <div className="min-w-0 flex-1">
            <b className="block font-extrabold text-[14px]">Погода</b>
            <span className={note}>
              {!weatherOn
                ? "Выключена: приложение погоду не спрашивает."
                : !city
                  ? "Назови свой город в «Дневнике» — погода спрашивается только для него, без точного места."
                  : weather
                    ? `${city.name}: ${WEATHER_WORDS[weather.kind] ?? weather.kind}, ${weather.temp > 0 ? "+" : ""}${Math.round(weather.temp)}° — от Open-Meteo, раз в полчаса.`
                    : "Спрашиваю погоду… Без сети подборка просто обходится без неё."}
            </span>
          </div>
          <Switch on={weatherOn} label="Погода" onChange={setWeatherOn} />
        </div>
        <div className="mt-3 flex items-start gap-3 py-1">
          <div className="min-w-0 flex-1">
            <b className="block font-extrabold text-[14px]">Проверить, помогает ли</b>
            <span className={note}>
              {checking
                ? `Неделю подборка учитывает обстановку, неделю нет. ${selection.check ? checkWords(selection.check) : ""}`
                : "Неделя с обстановкой, неделя без — и честное сравнение, сколько дослушиваешь."}
            </span>
          </div>
          <Switch on={checking} label="Проверить, помогает ли обстановка" onChange={setChecking} />
        </div>
      </div>
    </div>
  );
}
