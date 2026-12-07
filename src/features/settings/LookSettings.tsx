import { Monitor, Moon, Sun } from "lucide-react";
import { type FullLight, useFull } from "@/features/fullscreen/settings";
import { useNames } from "@/features/names/store";
import { Choice, SettingRow, SettingsGroup } from "@/features/settings/parts";
import { MOTIONS, PAGE_LIGHTS, usePrefs } from "@/features/settings/prefs";
import { DOCK_ICONS, hasDock, useDockIcon } from "@/features/theme/dockIcon";
import { THEMES, type Theme, useTheme } from "@/features/theme/theme";
import { useT } from "@/i18n";
import { LANGS, useLang } from "@/i18n/lang";
import { systemStill } from "@/ui/motion";
import { StepSlider } from "@/ui/StepSlider";
import { Switch } from "@/ui/Switch";

// «Внешний вид»: the theme, the language, the Dock's icon, the light on the
// pages and in «Сейчас играет», less motion and real names.

const THEME_ICONS: Record<Theme, typeof Moon> = { dark: Moon, light: Sun, system: Monitor };
const FULL_LIGHTS: readonly FullLight[] = ["glow", "cover"];

export function LookSettings() {
  const t = useT();
  const words = t.settings.look;
  const theme = useTheme((s) => s.theme);
  const lang = useLang((s) => s.lang);
  const icon = useDockIcon((s) => s.icon);
  const pageLight = usePrefs((s) => s.pageLight);
  const motion = usePrefs((s) => s.motion);
  const full = useFull();
  const realNames = useNames((s) => s.on);
  const prefs = usePrefs.getState();
  const strength = full.strength[full.light];

  return (
    <>
      <SettingsGroup title={words.themeAndLanguage}>
        <SettingRow name={t.shell.theme} hint={words.themeHint}>
          <Choice
            label={t.shell.theme}
            value={theme}
            options={THEMES.map((id) => {
              const Icon = THEME_ICONS[id];
              return {
                id,
                name: (
                  <>
                    <Icon className="size-[15px]" aria-hidden="true" />
                    {t.shell.themes[id]}
                  </>
                ),
              };
            })}
            onChange={(id) => useTheme.getState().setTheme(id)}
          />
        </SettingRow>
        <SettingRow name={t.shell.language} hint={words.languageHint}>
          <Choice
            label={t.shell.language}
            value={lang}
            // Each language by its own name: never translated.
            options={LANGS.map((one) => ({
              id: one.id,
              name: <span lang={one.id}>{one.name}</span>,
            }))}
            onChange={(id) => useLang.getState().setLang(id)}
          />
        </SettingRow>
        {hasDock && (
          <SettingRow name={words.icon} hint={t.shell.iconHint}>
            <Choice
              label={words.icon}
              value={icon}
              options={DOCK_ICONS.map((id) => ({
                id,
                name: (
                  <>
                    <span
                      aria-hidden="true"
                      className={`size-[15px] rounded-[5px] shadow-[inset_0_0_0_1px_var(--color-rim)] ${
                        id === "night"
                          ? "bg-[linear-gradient(135deg,#14141a,#3a2340_55%,#1b1f3a)]"
                          : "bg-[linear-gradient(135deg,#fbfaf7,#f6d9e6_55%,#dfe3fb)]"
                      }`}
                    />
                    {t.shell.icons[id]}
                  </>
                ),
              }))}
              onChange={(id) => useDockIcon.getState().setIcon(id)}
            />
          </SettingRow>
        )}
      </SettingsGroup>

      <SettingsGroup title={words.light}>
        <SettingRow name={words.pageLight} hint={words.pageLightHint}>
          <Choice
            label={words.pageLight}
            value={pageLight}
            options={PAGE_LIGHTS.map((id) => ({ id, name: words.pageLights[id] }))}
            onChange={(id) => prefs.set("pageLight", id)}
          />
        </SettingRow>
        <SettingRow name={words.fullLight} hint={words.fullLightHint}>
          <Choice
            label={words.fullLight}
            value={full.light}
            options={FULL_LIGHTS.map((id) => ({ id, name: words.fullLights[id] }))}
            onChange={(id) => useFull.getState().setLight(id)}
          />
        </SettingRow>
        <SettingRow
          name={words.fullStrength}
          hint={`${words.fullStrengthHint} · ${words.percent(strength)}`}
        >
          <div className="w-[260px] phone:w-full">
            <StepSlider
              name={`${words.fullStrength}: ${words.fullLights[full.light]}`}
              value={strength}
              min={0.2}
              max={1}
              step={0.05}
              text={words.percent(strength)}
              left={words.quiet}
              right={words.bright}
              onChange={(value) => useFull.getState().setStrength(value)}
            />
          </div>
        </SettingRow>
        <SettingRow name={words.fullSide} hint={words.fullSideHint}>
          <Choice
            label={words.fullSide}
            value={full.side}
            options={(["lyrics", "visualizer"] as const).map((id) => ({
              id,
              name: words.fullSides[id],
            }))}
            onChange={(id) => useFull.getState().setSide(id)}
          />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title={words.motionAndNames}>
        <SettingRow
          name={words.motion}
          hint={
            <>
              {words.motionHint}
              {motion === "system" && systemStill() && ` ${words.motionSystemOn}`}
            </>
          }
        >
          <Choice
            label={words.motion}
            value={motion}
            options={MOTIONS.map((id) => ({ id, name: words.motions[id] }))}
            onChange={(id) => prefs.set("motion", id)}
          />
        </SettingRow>
        <SettingRow name={t.shell.realNames} hint={t.shell.realNamesHint}>
          <Switch
            on={realNames}
            label={t.shell.realNames}
            onChange={(on) => useNames.getState().setOn(on)}
          />
        </SettingRow>
      </SettingsGroup>
    </>
  );
}
