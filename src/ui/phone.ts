import { useSyncExternalStore } from "react";

/**
 * The compact layout: a phone, or a tablet held upright — the window is
 * narrower than 960 px. The same query as the `phone:` variant in
 * `styles/index.css`; this is for the few places that lay out in code (a
 * wall's columns, the day strip) rather than in classes.
 */
const PHONE = "(width < 60rem)";

const query = typeof matchMedia === "function" ? matchMedia(PHONE) : null;

/** Whether the window is phone-narrow right now. */
export function isPhone(): boolean {
  return query?.matches ?? false;
}

function subscribe(change: () => void): () => void {
  query?.addEventListener("change", change);
  return () => query?.removeEventListener("change", change);
}

/** Whether the window is phone-narrow; the component draws again when that changes. */
export function usePhone(): boolean {
  return useSyncExternalStore(subscribe, isPhone, () => false);
}

/**
 * On a phone, the room a panel may take: from under the top bar to over the
 * tab bar, which stands on the mini player.
 */
export function phoneRoom(): { top: number; bottom: number } {
  const bar = document.querySelector("[data-top-bar]")?.getBoundingClientRect().bottom ?? 56;
  const tabs =
    document.querySelector("[data-tab-bar]")?.getBoundingClientRect().top ??
    window.innerHeight - 128;
  return { top: bar + 8, bottom: tabs - 8 };
}

/**
 * Whether a resize is the window really changing. On a phone the on-screen
 * keyboard coming and going shortens and lengthens the window: that keeps
 * its width, and a panel with a field in it must not close for it.
 */
export function resizedFrom(width: number): boolean {
  return !(isPhone() && window.innerWidth === width);
}

/**
 * A panel that drops from the top bar's right end («Что не так», the inbox,
 * «Хранилище»), on a phone: across the width with a 16 px gutter, between the
 * top bar and the tab bar.
 */
export const phoneDrop =
  "phone:top-[calc(var(--phone-top)+6px)] phone:right-4 phone:w-[calc(100vw-32px)] phone:max-h-[calc(100dvh-var(--phone-top)-var(--phone-dock)-16px)]";
