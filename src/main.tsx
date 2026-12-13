import "@fontsource-variable/manrope";
import "@fontsource-variable/unbounded";
import "@/styles/index.css";
import { MINI_LABEL, windowLabel } from "@/api/mini";
import { syncSettingsFirst } from "@/features/sync/first";
import { takeAndroidInsets } from "@/ui/systemBars";

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");

takeAndroidInsets();

if (windowLabel() === MINI_LABEL) {
  // The mini player's window draws only the mini player: none of the app is even loaded there.
  void import("@/features/mini/start").then(({ startMini }) => startMini(root));
} else {
  // Settings another computer changed are put in place first (when sync is on, a moment at
  // most), and only then is anything that reads them loaded.
  void syncSettingsFirst().then(async () => {
    const [
      { startTheme },
      { startLang },
      { startPrefs },
      { startHaptics },
      { startKeyboard },
      { startApp },
    ] = await Promise.all([
      import("@/features/theme/theme"),
      import("@/i18n/lang"),
      import("@/features/settings/prefs"),
      import("@/ui/haptics"),
      import("@/ui/keyboard"),
      import("@/app/start"),
    ]);
    // The chosen theme, language, motion and light are on the page before anything is drawn.
    startTheme();
    startLang();
    startPrefs();
    startHaptics();
    startKeyboard();
    startApp(root);
  });
}
