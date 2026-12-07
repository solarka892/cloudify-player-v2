import { useFull } from "@/features/fullscreen/settings";
import { useLinkTrap } from "@/features/links/linkTrap";
import { useNames } from "@/features/names/store";
import { useSpeed } from "@/features/player/speed";
import { usePlayer } from "@/features/player/store";
import { useSelectionSettings } from "@/features/selection/settings";
import { usePrefs } from "@/features/settings/prefs";
import { useSound } from "@/features/sound/settings";
import { useDockIcon } from "@/features/theme/dockIcon";
import { useTheme } from "@/features/theme/theme";
import { tr } from "@/i18n";

/**
 * «Сбросить настройки»: every setting back as at the first start — the theme,
 * the Dock's icon, the light, motion, the sound, the speed, «Подборка»'s
 * balance and sources, real names, the link trap and the rest of this page.
 * Kept as they are: the language (switching it would be a surprise in the
 * middle of a sentence), and everything that is data rather than a setting —
 * the diary and how long it keeps, downloads, the library, the sign-in.
 */
export function resetSettings() {
  useTheme.getState().setTheme("dark");
  useDockIcon.getState().setIcon("night");
  usePrefs.getState().reset();
  useFull.getState().reset();
  useSound.getState().reset();
  useSpeed.getState().setSpeed(1);
  useSelectionSettings.getState().reset();
  useNames.getState().setOn(true);
  useLinkTrap.getState().setOn(true);
  usePlayer.getState().say(tr().settings.app.resetDone);
}
