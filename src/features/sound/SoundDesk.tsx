import { X } from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
} from "react";
import { usePanels } from "@/features/player/panels";
import { currentTrack, usePlayer } from "@/features/player/store";
import { curveDb, logFrequencies } from "@/features/sound/curve";
import { useRouting } from "@/features/sound/graph";
import { BANDS, EQ_RANGE, MAX_CROSSFADE, PRESETS, useSound } from "@/features/sound/settings";
import { locale, useT } from "@/i18n";
import { Presence } from "@/ui/presence";
import { StepSlider } from "@/ui/StepSlider";
import { Switch } from "@/ui/Switch";

// «Звук»: the sound desk rises out of the player bar across the window, in
// the selection desk's material. The equaliser with its curve, levelling and
// the night mode, the balance, the crossfade and the dancing light. Its three
// columns are also the settings page's «Звук и воспроизведение»: one set of
// controls on the same store, in two places.

export function SoundDesk() {
  // The key help covers the bar's width: the desk steps aside meanwhile and comes back after.
  const open = usePanels((s) => s.sound && !s.keys);
  return (
    <Presence show={open}>
      <Desk />
    </Presence>
  );
}

const columnName = "mb-3 font-extrabold text-[13px] text-fg-faint";
const note = "font-bold text-[12.5px] text-fg-faint leading-snug";

function Desk() {
  const t = useT();
  const box = useRef<HTMLElement>(null);
  const direct = useRouting((s) => s.mode === "direct");
  const why = useRouting((s) => s.reason);
  const reason = why ? t.sound.reasons[why] : null;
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
      // On a phone: from the mini player up to the top bar, in one column.
      className="sheet-up fixed inset-x-0 bottom-[84px] z-[45] max-h-[calc(100vh-84px-76px)] overflow-y-auto overscroll-contain rounded-t-[22px] border border-line border-b-0 bg-panel px-8 pt-[22px] pb-[26px] shadow-[0_-24px_60px_-20px_var(--color-shadow)] outline-none phone:bottom-[var(--phone-dock)] phone:max-h-[calc(100dvh-var(--phone-dock)-var(--phone-top)-8px)] phone:px-4 phone:pt-5 phone:pb-6"
    >
      <header className="flex items-center gap-3.5">
        <h2
          id="sound-title"
          className="font-bold font-display text-[19px] leading-none tracking-[-0.02em]"
        >
          {t.sound.title}
        </h2>
        {direct && (
          <span
            title={reason ?? undefined}
            className="rounded-full bg-tint/[0.06] px-3 py-1.5 font-bold text-[12.5px] text-fg-muted"
          >
            {t.sound.direct}
          </span>
        )}
        <button
          type="button"
          onClick={close}
          aria-label={t.common.close}
          title={t.sound.closeHint}
          className="ml-auto grid size-8 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      {direct && reason && (
        <p className={`mt-2 ${note}`}>
          {t.sound.why(reason)}
          {why === "silence" && (
            <button
              type="button"
              onClick={() => useRouting.getState().retry()}
              className="ml-2 font-bold text-fg underline underline-offset-4 hover:text-glow-1"
            >
              {t.sound.retry}
            </button>
          )}
        </p>
      )}
      <div className="mt-[18px] grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)] gap-8 max-[1179px]:grid-cols-2 phone:grid-cols-1 phone:gap-7">
        <Equaliser />
        <Loudness />
        <Transitions />
      </div>
    </section>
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

/** A band's level as its label says it: «+1,5», «−3», «0» (the decimal mark is the language's). */
const signed = (db: number) => {
  const rounded = Math.round(db * 10) / 10;
  if (rounded === 0) return "0";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded).toLocaleString(locale())}`;
};

/** The equaliser with its curve; the settings page shows it too. */
export function Equaliser() {
  const t = useT();
  const eq = useSound((s) => s.settings.equaliser);
  // The desk and the settings page may both draw it: each curve has its own gradient.
  const gradient = `eq-${useId().replace(/[^\w-]/g, "")}`;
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
        <span className="font-extrabold text-[13px] text-fg-faint">{t.sound.equaliser}</span>
        <Switch on={eq.on} label={t.sound.equaliser} onChange={setEqualiserOn} />
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a row of preset buttons, not a form field set */}
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label={t.sound.presetsLabel}>
        {PRESETS.map((preset) => {
          const chosen = eq.on && eq.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={chosen}
              onClick={() => pickPreset(preset.id)}
              className={`h-[30px] rounded-full px-3 font-bold text-[13px] transition-colors ${chosen ? "bg-pill text-ink" : "bg-tint/[0.06] text-fg-muted hover:text-fg"}`}
            >
              {t.sound.presets[preset.id]}
            </button>
          );
        })}
        {eq.on && eq.preset === null && (
          <span className="flex h-[30px] items-center rounded-full bg-pill px-3 font-bold text-[13px] text-ink">
            {t.sound.custom}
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
            <linearGradient id={gradient} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="var(--glow-1)" />
              <stop offset="1" stopColor="var(--glow-2)" />
            </linearGradient>
          </defs>
          <line x1="0" x2={width} y1={height / 2} y2={height / 2} className="stroke-tint/[0.08]" />
          <path
            d={path}
            fill="none"
            stroke={`url(#${gradient})`}
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
          />
        </svg>
        <div className="relative flex items-end gap-1 phone:gap-0.5">
          <BandSlider
            label={t.sound.preampShort}
            name={t.sound.preamp}
            value={eq.preamp}
            onChange={setPreamp}
            divider
          />
          {BANDS.map((hz, index) => (
            <BandSlider
              key={hz}
              label={t.sound.band(hz)}
              name={t.sound.bandName(hz)}
              value={eq.gains[index] ?? 0}
              onChange={(db) => setBand(index, db)}
            />
          ))}
        </div>
      </div>
      <p className={`mt-3 ${note}`}>{t.sound.equaliserHint}</p>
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
  const t = useT();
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
      className={`flex min-w-0 flex-1 flex-col items-center gap-2 ${divider ? "mr-2 border-tint/[0.08] border-r pr-2" : ""}`}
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
        aria-valuetext={t.sound.db(signed(value))}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onKeyDown={onKeyDown}
        onDoubleClick={() => set(0)}
        className="group relative h-[124px] w-7 cursor-pointer touch-none rounded-full outline-offset-2 phone:w-6"
      >
        <div
          ref={rail}
          className="absolute inset-x-[12px] inset-y-[6px] rounded-full bg-tint/[0.12] phone:inset-x-[10px]"
        >
          <span
            className="absolute inset-x-0 rounded-full bg-gradient-to-t from-glow-2 to-glow-1"
            style={
              at >= middle
                ? { bottom: `${middle}%`, height: `${at - middle}%` }
                : { top: `${100 - middle}%`, height: `${middle - at}%` }
            }
          />
          <span className="absolute -inset-x-1 top-1/2 h-px bg-tint/25" />
          <span
            className="absolute left-1/2 size-4 -translate-x-1/2 translate-y-1/2 rounded-full bg-pill shadow-[0_4px_14px_-4px_var(--color-shadow)] transition-transform duration-150 group-active:scale-110"
            style={{ bottom: `${at}%` }}
          />
        </div>
      </div>
      <span className="font-bold text-[11.5px] text-fg-faint">{label}</span>
    </div>
  );
}

/** Levelling, the night mode and the balance; the settings page shows it too. */
export function Loudness() {
  const t = useT();
  const words = t.sound;
  const settings = useSound((s) => s.settings);
  const { setLevel, setNight, setBalance } = useSound.getState();
  const level = useRouting((s) => s.level);
  const playing = usePlayer((s) => currentTrack(s));
  const direct = useRouting((s) => s.mode === "direct");
  const now =
    !settings.level || !playing
      ? words.levelOff
      : direct
        ? words.levelDirect
        : !level || level.trackId !== playing.id
          ? words.levelMeasuring
          : Math.abs(level.gainDb) < 0.5
            ? words.levelFine
            : words.levelChanged(level.gainDb);
  const balance = words.balanceAt(settings.balance);
  return (
    <div className="min-w-0">
      <h3 className={columnName}>{words.volume}</h3>
      <Toggle name={words.level} on={settings.level} onChange={setLevel}>
        {now}
      </Toggle>
      <Toggle name={words.night} on={settings.night} onChange={setNight}>
        {words.nightHint}
      </Toggle>
      <div className="mt-3">
        <b className="block font-extrabold text-[14px]">{words.balance}</b>
        <StepSlider
          name={words.balance}
          value={settings.balance}
          min={-1}
          max={1}
          step={0.05}
          text={balance}
          left={words.left}
          right={words.right}
          onChange={setBalance}
        />
        <span className={note}>{words.balanceHint(balance)}</span>
      </div>
    </div>
  );
}

/** The crossfade and the dancing light; the settings page shows it too. */
export function Transitions() {
  const t = useT();
  const words = t.sound;
  const settings = useSound((s) => s.settings);
  const { setCrossfade, setDancing } = useSound.getState();
  const seconds = settings.crossfade;
  return (
    <div className="min-w-0">
      <h3 className={columnName}>{words.transitions}</h3>
      <b className="block font-extrabold text-[14px]">{words.crossfade}</b>
      <StepSlider
        name={words.crossfade}
        value={seconds}
        min={0}
        max={MAX_CROSSFADE}
        text={words.crossfadeAt(seconds)}
        left={words.crossfadeOff}
        right={words.seconds(MAX_CROSSFADE)}
        onChange={setCrossfade}
      />
      <span className={note}>{words.crossfadeHint(seconds)}</span>
      <div className="mt-3">
        <Toggle name={words.dancing} on={settings.dancing} onChange={setDancing}>
          {words.dancingHint}
        </Toggle>
      </div>
    </div>
  );
}
