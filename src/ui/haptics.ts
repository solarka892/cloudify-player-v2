import { invoke } from "@tauri-apps/api/core";
import { isIosApp, isMobileApp } from "@/api/app";
import { usePrefs } from "@/features/settings/prefs";

// A light tap under the finger on a phone, if the person keeps «Вибрация» on.
// The iPhone's own Taptic Engine through the app's Swift side; Android's
// WebView has `navigator.vibrate`. Nothing on a computer.

/**
 * - `tap`: a press that does something (play, a tab, a menu row);
 * - `tick`: a light step (a slider's notch, a swipe going past its point);
 * - `thud`: something done (a like, a track skipped, a panel closed by a pull).
 */
export type Haptic = "tap" | "tick" | "thud";

/** Android's buzz for each, in milliseconds: short, so it feels like a tap, not a call. */
const BUZZ: Record<Haptic, number> = { tap: 8, tick: 4, thud: 14 };

export function haptic(kind: Haptic = "tap") {
  if (!isMobileApp() || !usePrefs.getState().haptics) return;
  if (isIosApp()) {
    void invoke("haptic", { kind }).catch(() => {});
    return;
  }
  try {
    navigator.vibrate?.(BUZZ[kind]);
  } catch {
    // The WebView refused: no buzz, nothing else changes.
  }
}

/**
 * Every press of a button, a link or a tab on a phone gives a light tick; what
 * means more (a like, a skip, a pull that closes) calls {@link haptic} itself
 * with a firmer one. A click, not a touch: scrolling past a button is not a press.
 */
export function startHaptics() {
  if (!isMobileApp()) return;
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const pressed = target?.closest(
        'button:not(:disabled), a[href], [role="button"], [role="tab"], [role="switch"], label',
      );
      if (pressed && !pressed.closest("[data-no-haptic]")) haptic("tick");
    },
    true,
  );
}
