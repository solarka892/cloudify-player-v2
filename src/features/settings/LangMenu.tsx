import { Check, ChevronDown, Languages } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n";
import { LANGS, type Lang, useLang } from "@/i18n/lang";
import { Panel, PanelTitle, panelOption } from "@/ui/Panel";
import { Presence, useLast } from "@/ui/presence";

// «Язык» on the settings page: one pill with the chosen language's own name
// that drops a small panel of them all — a row of seven would take the width.

/** Arrows move between the panel's languages, as in a menu (and the window's seek stays out). */
function moveWithArrows(event: React.KeyboardEvent<HTMLElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-option]")];
  if (items.length === 0) return;
  event.preventDefault();
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next = event.key === "ArrowDown" ? at + 1 : at - 1;
  items[(next + items.length) % items.length]?.focus();
}

export function LangMenu() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const shownAnchor = useLast(anchor);
  const chosen = LANGS.find((one) => one.id === lang);
  return (
    <>
      <button
        type="button"
        onClick={(event) => setAnchor(anchor ? null : event.currentTarget)}
        aria-expanded={anchor !== null}
        aria-haspopup="dialog"
        aria-label={`${t.shell.language}: ${chosen?.name ?? lang}`}
        className="flex h-10 items-center gap-2 rounded-full bg-tint/[0.06] pr-3 pl-3.5 font-bold text-[13.5px] text-fg transition-colors hover:bg-tint/10 aria-expanded:bg-tint/10"
      >
        <Languages className="size-[15px] text-fg-muted" aria-hidden="true" />
        {/* Each language by its own name: never translated. */}
        <span lang={lang}>{chosen?.name}</span>
        <ChevronDown
          className={`size-[15px] text-fg-muted transition-transform duration-200 motion-reduce:transition-none ${anchor ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      <Presence show={anchor !== null}>
        {shownAnchor && (
          <Panel
            anchor={shownAnchor}
            label={t.shell.language}
            onClose={() => setAnchor(null)}
            width={240}
            align="end"
          >
            <PanelTitle>{t.shell.language}</PanelTitle>
            <LangList
              label={t.shell.language}
              lang={lang}
              onPick={(id) => {
                setAnchor(null);
                shownAnchor.focus();
                if (id !== lang) useLang.getState().setLang(id);
              }}
            />
          </Panel>
        )}
      </Presence>
    </>
  );
}

/** The languages, each by its own name; the chosen one takes the focus when the panel opens. */
function LangList({
  label,
  lang,
  onPick,
}: {
  label: string;
  lang: Lang;
  onPick: (id: Lang) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>("[aria-checked=true]")?.focus();
  }, []);
  return (
    <div
      ref={list}
      role="menu"
      aria-label={label}
      onKeyDown={moveWithArrows}
      // A low window holds fewer rows: the list scrolls inside the panel, like the diary's cities.
      className="min-h-20 flex-1 overflow-y-auto"
    >
      {LANGS.map((one) => {
        const on = one.id === lang;
        return (
          <button
            key={one.id}
            type="button"
            role="menuitemradio"
            data-option
            aria-checked={on}
            lang={one.id}
            onClick={() => onPick(one.id)}
            className={panelOption}
          >
            <span className="flex-1">{one.name}</span>
            {on && <Check className="size-[17px] shrink-0 text-glow-1" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
