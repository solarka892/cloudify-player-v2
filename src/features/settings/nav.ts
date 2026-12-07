import { create } from "zustand";

/**
 * Which section the settings page shows. Kept outside the page, so it is
 * where you left it when you come back; «Назад» и «Вперёд» (`app/history.ts`)
 * count a change of it as a step, like a library section.
 */
export const useSettingsNav = create<{ section: string; open: (section: string) => void }>()(
  (set) => ({
    section: "look",
    open: (section) => set({ section }),
  }),
);
