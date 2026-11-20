import { Search } from "lucide-react";
import { useCommand } from "@/features/command/store";
import { onMac } from "@/features/player/hotkeys";
import { useSearch } from "@/features/search/store";
import { useT } from "@/i18n";

/**
 * The top bar's field is the command line's door: a press on it (or ⌘K /
 * Ctrl+K anywhere) opens the line, which searches SoundCloud too. It shows
 * what the search page searched, so the page and the field agree.
 */
export function CommandWell() {
  const t = useT();
  const searched = useSearch((s) => s.query);
  const open = useCommand((s) => s.open);
  return (
    <button
      type="button"
      onClick={() => useCommand.getState().show(searched ?? "")}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-keyshortcuts={onMac ? "Meta+K" : "Control+K"}
      aria-label={searched ? t.command.nameWith(searched) : t.command.name}
      // On a phone the well is a round: the line it opens takes the whole width anyway.
      className="ml-auto flex h-10 w-[340px] min-w-[180px] shrink items-center gap-2.5 rounded-[20px] bg-tint/[0.07] pr-1.5 pl-4 text-left text-fg-muted transition-colors hover:bg-tint/10 phone:size-[38px] phone:min-w-0 phone:justify-center phone:p-0 phone:text-fg"
    >
      <Search className="size-5 shrink-0 phone:size-[18px]" aria-hidden="true" />
      <span
        className={`min-w-0 flex-1 truncate font-semibold phone:hidden ${searched ? "text-fg" : ""}`}
      >
        {searched ?? t.command.well}
      </span>
      <kbd className="mr-2.5 shrink-0 rounded-md bg-tint/[0.08] px-[7px] py-1 font-bold font-sans text-[11px] leading-none phone:hidden">
        {onMac ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}
