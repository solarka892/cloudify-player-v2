import { BookOpen, FileMusic, House, LibraryBig, Settings } from "lucide-react";
import { TABS, type Tab } from "@/app/TopBar";
import { useT } from "@/i18n";

/** Each section's sign: the same as its place in the command line. */
const ICONS: Record<Tab, typeof House> = {
  home: House,
  library: LibraryBig,
  files: FileMusic,
  diary: BookOpen,
  // Not in the bar: the settings open from the account menu.
  settings: Settings,
};

/**
 * On a phone the sections leave the top bar for a bar at the very bottom,
 * under the mini player, where the thumb is (and above the system's gesture
 * bar). The current one is marked as the top bar's tab is: white, on a
 * white-10 % pill. Not drawn on a wider window.
 */
export function TabBar({
  tab,
  onTab,
}: {
  /** `null` while the search page is open: then no section is current. */
  tab: Tab | null;
  onTab: (tab: Tab) => void;
}) {
  const t = useT();
  return (
    <nav
      aria-label={t.shell.sections}
      data-tab-bar
      className="hidden h-[var(--phone-tabs)] shrink-0 border-line border-t bg-dock px-2 pb-[var(--safe-bottom)] phone:flex"
    >
      {TABS.map((id) => {
        const Icon = ICONS[id];
        return (
          <button
            key={id}
            type="button"
            onClick={() => onTab(id)}
            aria-current={id === tab ? "page" : undefined}
            className="group flex min-w-0 flex-1 flex-col items-center justify-center gap-1 font-bold text-[11.5px] text-fg-muted leading-none transition-colors duration-150 aria-[current=page]:text-fg"
          >
            <span className="grid h-7 w-14 place-items-center rounded-full transition-colors duration-150 group-aria-[current=page]:bg-tint/10">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span className="max-w-full truncate">{t.shell.tabs[id]}</span>
          </button>
        );
      })}
    </nav>
  );
}
