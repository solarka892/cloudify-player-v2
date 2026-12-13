import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { isMobileApp } from "@/api/app";
import { usePanels } from "@/features/player/panels";
import { minutesLeft, SLEEP_MINUTES, useSleep } from "@/features/player/sleep";
import { SPEEDS, type Speed, speedLabel, useSpeed } from "@/features/player/speed";
import { currentTrack, usePlayer } from "@/features/player/store";
import { actionPill, Choice, SettingRow, SettingsGroup } from "@/features/settings/parts";
import { usePrefs } from "@/features/settings/prefs";
import { Equaliser, Loudness, Transitions } from "@/features/sound/SoundDesk";
import { useT } from "@/i18n";
import { Switch } from "@/ui/Switch";

// «Звук и воспроизведение»: the sound desk's three columns (the same controls
// on the same store as the desk over the player), then the speed, the sleep
// timer, what happens when a queue runs out, and the way to «Подборка»'s desk.

type SleepChoice = "off" | number | "track";

/** Re-renders once in a while, for «Осталось 12 мин». */
function useMinuteTick(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, [on]);
  return now;
}

export function SoundSettings() {
  const t = useT();
  const words = t.settings.sound;
  const bar = t.player.bar;
  const speed = useSpeed((s) => s.speed);
  const sleep = useSleep((s) => s.sleep);
  const hasTrack = usePlayer((s) => currentTrack(s) !== null);
  const intoSelection = usePrefs((s) => s.intoSelection);
  const pauseOnUnplug = usePrefs((s) => s.pauseOnUnplug);
  const now = useMinuteTick(sleep?.kind === "minutes");
  const left = minutesLeft(sleep, now);
  const sleepValue: SleepChoice =
    sleep === null ? "off" : sleep.kind === "track" ? "track" : sleep.minutes;
  const sleepOptions: { id: SleepChoice; name: string; title?: string }[] = [
    { id: "off", name: bar.sleepOff },
    ...SLEEP_MINUTES.map((minutes) => ({ id: minutes, name: bar.sleepMinutes(minutes) })),
    ...(hasTrack || sleep?.kind === "track"
      ? [{ id: "track" as const, name: bar.sleepTrack, title: bar.sleepTrackLong }]
      : []),
  ];

  return (
    <>
      <SettingsGroup>
        {/* The desk's columns carry their own titles and switches. */}
        <div className="pt-1.5 pb-3.5">
          <Equaliser />
        </div>
      </SettingsGroup>
      <SettingsGroup>
        <div className="grid grid-cols-2 gap-8 pt-1.5 pb-3.5 phone:grid-cols-1 phone:gap-6">
          <Loudness />
          <Transitions />
        </div>
        {/* It speaks of the E key: the Android app has no keyboard. */}
        {!isMobileApp() && (
          <p className="py-3 font-bold text-[13px] text-fg-faint">{words.soundKey}</p>
        )}
      </SettingsGroup>
      <SettingsGroup title={words.playback}>
        <SettingRow name={words.speed} hint={words.speedHint}>
          <Choice
            label={words.speed}
            value={speed}
            options={SPEEDS.map((id) => ({ id, name: speedLabel(id) }))}
            onChange={(id: Speed) => useSpeed.getState().setSpeed(id)}
          />
        </SettingRow>
        <SettingRow
          name={words.sleep}
          hint={
            <>
              {words.sleepHint}
              {sleep && (
                <span className="mt-1 block text-glow-1">
                  {left !== null ? words.sleepLeft(left) : words.sleepLeftTrack}
                </span>
              )}
            </>
          }
          below
        >
          <Choice
            label={words.sleep}
            value={sleepValue}
            options={sleepOptions}
            onChange={(id) => {
              if (id === sleepValue) return;
              useSleep.getState().setSleep(id === "off" ? null : id);
            }}
          />
        </SettingRow>
        <SettingRow name={words.intoSelection} hint={words.intoSelectionHint}>
          <Switch
            on={intoSelection}
            label={words.intoSelection}
            onChange={(on) => usePrefs.getState().set("intoSelection", on)}
          />
        </SettingRow>
        {/* A phone always pauses: its system asks for it. */}
        {!isMobileApp() && (
          <SettingRow name={words.pauseOnUnplug} hint={words.pauseOnUnplugHint}>
            <Switch
              on={pauseOnUnplug}
              label={words.pauseOnUnplug}
              onChange={(on) => usePrefs.getState().set("pauseOnUnplug", on)}
            />
          </SettingRow>
        )}
        <SettingRow name={words.selection} hint={words.selectionHint}>
          <button
            type="button"
            onClick={() => usePanels.getState().showDesk(true)}
            className={actionPill}
          >
            <SlidersHorizontal aria-hidden="true" />
            {words.openSelection}
          </button>
        </SettingRow>
      </SettingsGroup>
    </>
  );
}
