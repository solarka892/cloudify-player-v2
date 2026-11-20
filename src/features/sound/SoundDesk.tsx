import { X } from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { usePanels } from "@/features/player/panels";
import { currentTrack, usePlayer } from "@/features/player/store";
import { curveDb, logFrequencies } from "@/features/sound/curve";
import { useRouting } from "@/features/sound/graph";
import {
  BANDS,
  bandName,
  EQ_RANGE,
  MAX_CROSSFADE,
  PRESETS,
  useSound,
} from "@/features/sound/settings";

// «Звук»: the sound desk rises out of the player bar across the window, in
// the selection desk's material. The equaliser with its curve, levelling and
// the night mode, the balance, the crossfade and the dancing light.

export function SoundDesk() {
  // The key help covers the bar's width: the desk steps aside meanwhile and comes back after.
  const open = usePanels((s) => s.sound && !s.keys);
  return open ? <Desk /> : null;
}

const columnName = "mb-3 font-extrabold text-[13px] text-fg-faint";
const note = "font-bold text-[12.5px] text-fg-faint leading-snug";

function Desk() {
  const box = useRef<HTMLElement>(null);
  const direct = useRouting((s) => s.mode === "direct");
  const reason = useRouting((s) => s.reason);
  const close = () => usePanels.getState().showSound(false);

  // Outside presses close it; the player bar and the buttons that open it do not count.
  useEffect(() => {
    const onPointer = (event: globalThis.PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || box.current?.contains(target)) return;
      if (target.closest("[data-player-bar], [data-sound-toggle]")) return;
      usePanels.getState().showSound(false);
    };
    window.addEventListener("pointerdown", onPointer, true);
    return () => window.removeEventListener("pointerdown", onPointer, true);
  }, []);

  // The sheet takes the focus — so space still plays — and gives it back when it closes.
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = box.current;
    node?.focus({ preventScroll: true });
    return () => {
      const here = document.activeElement;
      if (here === document.body || (node && here && node.contains(here))) {
        before?.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <section
      ref={box}
      id="sound-desk"
      role="dialog"
      aria-labelledby="sound-title"
      tabIndex={-1}
      className="sheet-up fixed inset-x-0 bottom-[84px] z-[45] max-h-[calc(100vh-84px-76px)] overflow-y-auto overscroll-contain rounded-t-[22px] border border-line border-b-0 bg-panel px-8 pt-[22px] pb-[26px] shadow-[0_-24px_60px_-20px_rgb(0_0_0/0.8)] outline-none"
    >
      <header className="flex items-center gap-3.5">
        <h2
          id="sound-title"
          className="font-bold font-display text-[19px] leading-none tracking-[-0.02em]"
        >
          Звук
        </h2>
        {direct && (
          <span
            title={reason ?? undefined}
            className="rounded-full bg-white/[0.06] px-3 py-1.5 font-bold text-[12.5px] text-fg-muted"
          >
            Звук идёт напрямую — эквалайзер и переходы отдыхают
          </span>
        )}
        <button
          type="button"
          onClick={close}
          aria-label="Закрыть"
          title="Закрыть (Esc)"
          className="ml-auto grid size-8 place-content-center rounded-full text-fg-muted transition-colors hover:bg-white/[0.08] hover:text-fg"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      {direct && reason && <p className={`mt-2 ${note}`}>Почему: {reason}.</p>}
      <div className="mt-[18px] grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)] gap-8 max-[1179px]:grid-cols-2">
        <Equaliser />
        <Loudness />
        <Transitions />
      </div>
    </section>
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
      className="relative h-[22px] w-[38px] shrink-0 rounded-full bg-white/[0.16] transition-colors after:absolute after:top-[3px] after:left-[3px] after:size-4 after:rounded-full after:bg-white after:transition-transform after:duration-200 aria-checked:bg-glow-1 aria-checked:after:translate-x-4 motion-reduce:after:transition-none"
    />
  );
}

/** A setting with its switch: the name, then one line of what it does now. */
function Toggle({
  name,
  on,
  onChange,
  children,
}: {
  name: string;
  on: boolean;
  onChange: (on: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl py-2">
      <div className="min-w-0 flex-1">
        <b className="block font-extrabold text-[14px]">{name}</b>
        <span className={`mt-0.5 block ${note}`}>{children}</span>
      </div>
      <Switch on={on} label={name} onChange={onChange} />
    </div>
  );
}

const signed = (db: number) => {
  const rounded = Math.round(db * 10) / 10;
  if (rounded === 0) return "0";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded).toLocaleString("ru-RU")}`;
};

function Equaliser() {
  const eq = useSound((s) => s.settings.equaliser);
  const { setEqualiserOn, setBand, setPreamp, pickPreset } = useSound.getState();
  const frequencies = useMemo(() => logFrequencies(96), []);
  const curve = useMemo(
    () => (eq.on ? curveDb(eq.gains, eq.preamp, frequencies) : frequencies.map(() => 0)),
    [eq, frequencies],
  );
  // The curve over the sliders: ±24 dB fills the height, 0 dB is the middle.
  const width = 600;
  const height = 150;
  const path = curve
    .map((db, i) => {
      const x = (i / (curve.length - 1)) * width;
      const y = height / 2 - (Math.max(-24, Math.min(24, db)) / 24) * (height / 2 - 6);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="min-w-0">
      <div className="mb-3 flex items-center gap-3">
        <span className="font-extrabold text-[13px] text-fg-faint">Эквалайзер</span>
        <Switch on={eq.on} label="Эквалайзер" onChange={setEqualiserOn} />
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a row of preset buttons, not a form field set */}
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Готовые настройки">
        {PRESETS.map((preset) => {
          const chosen = eq.on && eq.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={chosen}
              onClick={() => pickPreset(preset.id)}
              className={`h-[30px] rounded-full px-3 font-bold text-[13px] transition-colors ${chosen ? "bg-white text-ink" : "bg-white/[0.06] text-fg-muted hover:text-fg"}`}
            >
              {preset.name}
            </button>
          );
        })}
        {eq.on && eq.preset === null && (
          <span className="flex h-[30px] items-center rounded-full bg-white px-3 font-bold text-[13px] text-ink">
            Своё
          </span>
        )}
      </div>
      <div className={`relative transition-opacity duration-200 ${eq.on ? "" : "opacity-55"}`}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[52px] top-0 h-[150px] w-[calc(100%-52px)]"
        >
          <defs>
            <linearGradient id="eq-curve" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="var(--glow-1)" />
              <stop offset="1" stopColor="var(--glow-2)" />
            </linearGradient>
          </defs>
          <line x1="0" x2={width} y1={height / 2} y2={height / 2} className="stroke-white/[0.08]" />
          <path
            d={path}
            fill="none"
            stroke="url(#eq-curve)"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
          />
        </svg>
        <div className="relative flex items-end gap-1">
          <BandSlider
            label="Пред."
            name="Предусилитель"
            value={eq.preamp}
            onChange={setPreamp}
            divider
          />
          {BANDS.map((hz, index) => (
            <BandSlider
              key={hz}
              label={bandName(hz)}
              name={`${bandName(hz)} Гц`}
              value={eq.gains[index] ?? 0}
              onChange={(db) => setBand(index, db)}
            />
          ))}
        </div>
      </div>
      <p className={`mt-3 ${note}`}>
        Двойной щелчок по ползунку возвращает его к нулю. Стрелки — по полдецибела.
      </p>
    </div>
  );
}

/** One band: a vertical rail from −12 to +12 dB, filled from the middle to the knob. */
function BandSlider({
  label,
  name,
  value,
  onChange,
  divider = false,
}: {
  label: string;
  name: string;
  value: number;
  onChange: (db: number) => void;
  divider?: boolean;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const valueAt = (y: number) => {
    const box = rail.current?.getBoundingClientRect();
    if (!box || box.height === 0) return value;
    const share = 1 - (y - box.top) / box.height;
    return Math.round((share * 2 - 1) * EQ_RANGE * 2) / 2;
  };
  const set = (db: number) => {
    const clamped = Math.max(-EQ_RANGE, Math.min(EQ_RANGE, db));
    if (clamped !== value) onChange(clamped);
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    set(valueAt(event.clientY));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) set(valueAt(event.clientY));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = {
      ArrowUp: 0.5,
      ArrowRight: 0.5,
      ArrowDown: -0.5,
      ArrowLeft: -0.5,
      PageUp: 3,
      PageDown: -3,
    };
    if (event.key === "Home") set(EQ_RANGE);
    else if (event.key === "End") set(-EQ_RANGE);
    else if (event.key === "0" || event.key === "Delete" || event.key === "Backspace") set(0);
    else if (event.key in step) set(value + (step[event.key] ?? 0));
    else return;
    // The window's own arrows (seek, volume) stay out of it while the slider has the focus.
    event.preventDefault();
    event.stopPropagation();
  };
  const share = (value + EQ_RANGE) / (EQ_RANGE * 2);
  const middle = 50;
  const at = share * 100;
  return (
    <div
      className={`flex min-w-0 flex-1 flex-col items-center gap-2 ${divider ? "mr-2 border-white/[0.08] border-r pr-2" : ""}`}
    >
      <span className="h-4 font-bold text-[11.5px] text-fg-muted tabular-nums">
        {signed(value)}
      </span>
      <div
        role="slider"
        tabIndex={0}
        aria-label={name}
        aria-orientation="vertical"
        aria-valuemin={-EQ_RANGE}
        aria-valuemax={EQ_RANGE}
        aria-valuenow={value}
        aria-valuetext={`${signed(value)} дБ`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onKeyDown={onKeyDown}
        onDoubleClick={() => set(0)}
        className="group relative h-[124px] w-7 cursor-pointer touch-none rounded-full outline-offset-2"
      >
        <div
          ref={rail}
          className="absolute inset-x-[12px] inset-y-[6px] rounded-full bg-white/[0.12]"
        >
          <span
            className="absolute inset-x-0 rounded-full bg-gradient-to-t from-glow-2 to-glow-1"
            style={
              at >= middle
                ? { bottom: `${middle}%`, height: `${at - middle}%` }
                : { top: `${100 - middle}%`, height: `${middle - at}%` }
            }
          />
          <span className="absolute -inset-x-1 top-1/2 h-px bg-white/25" />
          <span
            className="absolute left-1/2 size-4 -translate-x-1/2 translate-y-1/2 rounded-full bg-white shadow-[0_4px_14px_-4px_rgb(0_0_0/0.7)] transition-transform duration-150 group-active:scale-110"
            style={{ bottom: `${at}%` }}
          />
        </div>
      </div>
      <span className="font-bold text-[11.5px] text-fg-faint">{label}</span>
    </div>
  );
}

/** A horizontal slider of whole steps, in the balance slider's material. */
function StepSlider({
  name,
  value,
  min,
  max,
  step = 1,
  text,
  left,
  right,
  onChange,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  text: string;
  left: string;
  right: string;
  onChange: (value: number) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const snap = (raw: number) => Math.round(raw / step) * step;
  const valueAt = (x: number) => {
    const box = rail.current?.getBoundingClientRect();
    if (!box || box.width === 0) return value;
    return snap(min + ((x - box.left) / box.width) * (max - min));
  };
  const set = (next: number) => {
    const clamped = Math.max(min, Math.min(max, Math.round(next * 1000) / 1000));
    if (clamped !== value) onChange(clamped);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const by: Record<string, number> = {
      ArrowRight: step,
      ArrowUp: step,
      ArrowLeft: -step,
      ArrowDown: -step,
      PageUp: step * 3,
      PageDown: -step * 3,
    };
    if (event.key === "Home") set(min);
    else if (event.key === "End") set(max);
    else if (event.key in by) set(value + (by[event.key] ?? 0));
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const share = (value - min) / (max - min);
  const centred = min < 0 && max > 0;
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
      <span className="font-bold text-[13px] text-fg-muted">{left}</span>
      <div
        role="slider"
        tabIndex={0}
        aria-label={name}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={text}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          set(valueAt(event.clientX));
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) set(valueAt(event.clientX));
        }}
        onKeyDown={onKeyDown}
        onDoubleClick={() => centred && set(0)}
        className="group relative h-10 cursor-pointer touch-none rounded-full outline-offset-2"
      >
        <div
          ref={rail}
          className="absolute inset-x-3 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/[0.16]"
        >
          <span
            className="absolute inset-y-0 rounded-full bg-gradient-to-r from-glow-1 to-glow-2"
            style={
              centred
                ? {
                    left: `${Math.min(share, 0.5) * 100}%`,
                    width: `${Math.abs(share - 0.5) * 100}%`,
                  }
                : { left: 0, width: `${share * 100}%` }
            }
          />
          {centred && (
            <span className="absolute top-1/2 left-1/2 h-3 w-px -translate-y-1/2 bg-white/40" />
          )}
          <span
            className="absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_4px_14px_-4px_rgb(0_0_0/0.7)] transition-transform duration-150 group-active:scale-110"
            style={{ left: `${share * 100}%` }}
          />
        </div>
      </div>
      <span className="font-bold text-[13px] text-fg-muted">{right}</span>
    </div>
  );
}

function Loudness() {
  const settings = useSound((s) => s.settings);
  const { setLevel, setNight, setBalance } = useSound.getState();
  const level = useRouting((s) => s.level);
  const playing = usePlayer((s) => currentTrack(s));
  const direct = useRouting((s) => s.mode === "direct");
  const now =
    !settings.level || !playing
      ? "Каждый трек звучит одинаково громко: приложение меряет его громкость и подстраивает."
      : direct
        ? "Сейчас звук идёт напрямую, и выровнять его не выйдет."
        : !level || level.trackId !== playing.id
          ? "Меряю, насколько громкий этот трек…"
          : Math.abs(level.gainDb) < 0.5
            ? "Этот трек и так звучит как надо."
            : `Этот трек ${level.gainDb < 0 ? "громче" : "тише"} обычного — ${level.gainDb < 0 ? "тише" : "громче"} на ${Math.abs(level.gainDb).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} дБ.`;
  const balance =
    settings.balance === 0
      ? "Звук по центру"
      : `${settings.balance < 0 ? "Левее" : "Правее"} на ${Math.round(Math.abs(settings.balance) * 100)} %`;
  return (
    <div className="min-w-0">
      <h3 className={columnName}>Громкость</h3>
      <Toggle name="Одинаковая громкость" on={settings.level} onChange={setLevel}>
        {now}
      </Toggle>
      <Toggle name="Ночной режим" on={settings.night} onChange={setNight}>
        Тихое громче, громкое тише — чтобы не крутить громкость ночью и в дороге.
      </Toggle>
      <div className="mt-3">
        <b className="block font-extrabold text-[14px]">Баланс</b>
        <StepSlider
          name="Баланс"
          value={settings.balance}
          min={-1}
          max={1}
          step={0.05}
          text={balance}
          left="Л"
          right="П"
          onChange={setBalance}
        />
        <span className={note}>{balance}. Двойной щелчок — по центру.</span>
      </div>
    </div>
  );
}

function Transitions() {
  const settings = useSound((s) => s.settings);
  const { setCrossfade, setDancing } = useSound.getState();
  const seconds = settings.crossfade;
  const words =
    seconds === 0
      ? "Следующий трек уже готов и начинается сразу, без паузы."
      : `Конец трека и начало следующего звучат вместе ${seconds} ${seconds === 1 ? "секунду" : seconds < 5 ? "секунды" : "секунд"}.`;
  return (
    <div className="min-w-0">
      <h3 className={columnName}>Переходы и свет</h3>
      <b className="block font-extrabold text-[14px]">Плавный переход</b>
      <StepSlider
        name="Плавный переход"
        value={seconds}
        min={0}
        max={MAX_CROSSFADE}
        text={seconds === 0 ? "выключен" : `${seconds} с`}
        left="Выкл"
        right={`${MAX_CROSSFADE} с`}
        onChange={setCrossfade}
      />
      <span className={note}>{words}</span>
      <div className="mt-3">
        <Toggle name="Свет пляшет под музыку" on={settings.dancing} onChange={setDancing}>
          Лента света двигается под сам звук — бас, середину и верха, — а не под очертание волны.
        </Toggle>
      </div>
    </div>
  );
}
