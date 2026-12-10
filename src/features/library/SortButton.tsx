import { ArrowDownUp, Check } from "lucide-react";
import { useState } from "react";
import type { AnySort } from "@/features/library/sort";
import { useT } from "@/i18n";
import { Panel, PanelTitle, panelOption } from "@/ui/Panel";
import { Presence, useLast } from "@/ui/presence";

/** The round beside a section's filter that says and changes the order: «Как добавлено», «По названию»… */
export function SortButton<S extends AnySort>({
  sort,
  setSort,
  options,
}: {
  sort: S;
  setSort: (sort: S) => void;
  options: readonly S[];
}) {
  const t = useT();
  const words = t.library.sort;
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const shownAnchor = useLast(anchor);
  const changed = sort !== options[0];
  return (
    <>
      <button
        type="button"
        onClick={(event) => setAnchor(anchor ? null : event.currentTarget)}
        aria-expanded={anchor !== null}
        aria-haspopup="dialog"
        aria-label={`${words.label}: ${words.options[sort]}`}
        title={`${words.label}: ${words.options[sort]}`}
        className={`flex h-[var(--round)] shrink-0 items-center gap-2 rounded-full px-[18px] font-bold text-[14px] shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors hover:bg-[var(--color-smoke-hover)] hover:text-fg aria-expanded:bg-[var(--color-smoke-hover)] phone:w-[var(--round)] phone:justify-center phone:p-0 ${changed ? "bg-[var(--color-smoke-hover)] text-fg" : "bg-[var(--color-smoke)] text-tint/90"}`}
      >
        <ArrowDownUp className="size-[18px]" aria-hidden="true" />
        <span className="max-[1100px]:sr-only">{words.options[sort]}</span>
      </button>
      <Presence show={anchor !== null}>
        {shownAnchor && (
          <Panel
            anchor={shownAnchor}
            label={words.label}
            onClose={() => setAnchor(null)}
            width={240}
          >
            <PanelTitle>{words.label}</PanelTitle>
            <div role="radiogroup" aria-label={words.label} className="flex flex-col">
              {options.map((option) => (
                // biome-ignore lint/a11y/useSemanticElements: one choice of a panel, not a form
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={sort === option}
                  onClick={() => {
                    setSort(option);
                    setAnchor(null);
                  }}
                  className={panelOption}
                >
                  <span className="flex-1">{words.options[option]}</span>
                  {sort === option && <Check className="size-4 shrink-0" aria-hidden="true" />}
                </button>
              ))}
            </div>
          </Panel>
        )}
      </Presence>
    </>
  );
}
