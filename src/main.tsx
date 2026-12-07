import "@fontsource-variable/manrope";
import "@fontsource-variable/unbounded";
import "@/styles/index.css";
import { MINI_LABEL, windowLabel } from "@/api/mini";
import { startPrefs } from "@/features/settings/prefs";
import { startTheme } from "@/features/theme/theme";
import { startLang } from "@/i18n/lang";

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");

if (windowLabel() === MINI_LABEL) {
  // The mini player's window draws only the mini player: none of the app is even loaded there.
  void import("@/features/mini/start").then(({ startMini }) => startMini(root));
} else {
  // The chosen theme, language, motion and light are on the page before anything is drawn.
  startTheme();
  startLang();
  startPrefs();
  void import("@/app/start").then(({ startApp }) => startApp(root));
}
