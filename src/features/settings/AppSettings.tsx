import { Keyboard, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isAndroidApp } from "@/api/app";
import { hasMini } from "@/api/mini";
import { KEY_GROUPS, SETTINGS_KEYS } from "@/features/player/hotkeys";
import { Keys } from "@/features/player/KeysHelp";
import { usePanels } from "@/features/player/panels";
import { actionPill, SettingRow, SettingsGroup, yesPill } from "@/features/settings/parts";
import { usePrefs } from "@/features/settings/prefs";
import { resetSettings } from "@/features/settings/reset";
import { useT } from "@/i18n";
import { Switch } from "@/ui/Switch";

// «Окно и клавиши»: the mini player instead of minimizing, the keys that work
// from anywhere, the way to the key help, and putting every setting back.
// In the Android app only the last is left («Сброс»).

const GLOBAL = KEY_GROUPS.find((group) => group.id === "global")?.lines ?? [];

export function AppSettings() {
  const t = useT();
  const words = t.settings.app;
  const miniOnMinimize = usePrefs((s) => s.miniOnMinimize);
  const globalKeys = usePrefs((s) => s.globalKeys);
  // A phone has no mini window and no keys from anywhere.
  const desktop = hasMini();
  // The Android app has no keyboard to learn either: only the reset is left.
  const keyboard = !isAndroidApp();

  return (
    <>
      {desktop && (
        <SettingsGroup title={words.mini}>
          <SettingRow name={words.miniOnMinimize} hint={words.miniOnMinimizeHint}>
            <Switch
              on={miniOnMinimize}
              label={words.miniOnMinimize}
              onChange={(on) => usePrefs.getState().set("miniOnMinimize", on)}
            />
          </SettingRow>
        </SettingsGroup>
      )}
      {keyboard && (
        <SettingsGroup title={words.keys}>
          {desktop && (
            <SettingRow
              name={words.globalKeys}
              hint={
                <>
                  {words.globalKeysHint}
                  <span
                    className={`mt-2.5 grid max-w-[460px] gap-1.5 ${globalKeys ? "" : "opacity-50"}`}
                  >
                    {GLOBAL.map((line) => (
                      <span key={line.id} className="flex items-center justify-between gap-4">
                        <span className="text-fg-muted">{t.player.keys.lines[line.id]}</span>
                        <Keys caps={line.caps} small />
                      </span>
                    ))}
                  </span>
                </>
              }
            >
              <Switch
                on={globalKeys}
                label={words.globalKeys}
                onChange={(on) => usePrefs.getState().set("globalKeys", on)}
              />
            </SettingRow>
          )}
          <SettingRow name={words.allKeys} hint={words.allKeysHint}>
            <button
              type="button"
              onClick={() => usePanels.getState().showKeys(true)}
              className={actionPill}
            >
              <Keyboard aria-hidden="true" />
              {words.showKeys}
              <Keys caps={["?"]} small className="ml-0.5" />
            </button>
          </SettingRow>
          <SettingRow name={words.settingsKey} hint={words.settingsKeyHint}>
            <Keys caps={SETTINGS_KEYS} />
          </SettingRow>
        </SettingsGroup>
      )}
      <ResetGroup />
    </>
  );
}

/** «Сбросить настройки», asked once in place. */
function ResetGroup() {
  const t = useT();
  const words = t.settings.app;
  const [asking, setAsking] = useState(false);
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) yes.current?.focus();
  }, [asking]);
  return (
    <SettingsGroup>
      <SettingRow name={words.reset} hint={asking ? words.resetAsk : words.resetHint}>
        {asking ? (
          <>
            <button
              ref={yes}
              type="button"
              onClick={() => {
                resetSettings();
                setAsking(false);
              }}
              className={yesPill}
            >
              {words.resetYes}
            </button>
            <button type="button" onClick={() => setAsking(false)} className={actionPill}>
              {words.resetNo}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setAsking(true)} className={actionPill}>
            <RotateCcw aria-hidden="true" />
            {words.reset}
          </button>
        )}
      </SettingRow>
    </SettingsGroup>
  );
}
