import { useRef } from "react";
import { useScrollRoot } from "@/app/scrollRoot";
import { PageLight } from "@/features/library/PageLight";
import { StageActions } from "@/features/library/Stage";
import { Part } from "@/features/problems/Part";
import { useSettingsNav } from "@/features/settings/nav";
import { SETTINGS_SECTIONS, sectionById } from "@/features/settings/sections";
import { useT } from "@/i18n";
import { crossFade } from "@/ui/transition";

// «Настройки»: a page in the app's own world — the big word on the light, a
// lead line, the sections as chips in the sticky row (as the library's
// sections), and the chosen section's groups of settings under them. Every
// setting changes at once, in the same store the rest of the window reads.

/** A chip in the library's section material, with its icon: the chosen one is white. */
const chip =
  "flex h-9 shrink-0 items-center gap-2 rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] backdrop-blur-[6px] transition-colors duration-150 hover:text-fg aria-[current=page]:bg-pill aria-[current=page]:text-ink aria-[current=page]:shadow-none [&_svg]:size-4";

/** A section's shape while it cannot show itself. */
function SectionFrames() {
  return (
    <div aria-hidden="true" className="grid gap-4">
      {["a", "b"].map((key) => (
        <span key={key} className="block h-48 rounded-[22px] bg-panel" />
      ))}
    </div>
  );
}

export function SettingsPage() {
  const t = useT();
  const scroller = useScrollRoot();
  const chosen = sectionById(useSettingsNav((s) => s.section));
  const top = useRef<HTMLDivElement>(null);
  const { Component } = chosen;
  const title = chosen.title(t);

  const choose = (id: string) =>
    crossFade(() => {
      useSettingsNav.getState().open(id);
      // A page scrolled past the chips comes back to where the sections start.
      const at = (top.current?.offsetTop ?? 0) - 68;
      if (scroller && scroller.scrollTop > at) scroller.scrollTo({ top: Math.max(0, at) });
    });

  return (
    // The ground behind the light is what its grain blends into; without it the grain shows as haze.
    <div className="relative isolate min-h-full bg-ground">
      <PageLight cover={null} />
      <div className="@container relative z-10 px-14 pb-16 phone:px-4 phone:pb-10">
        <h1 className="whitespace-nowrap pt-[clamp(80px,13vh,104px)] font-display font-extrabold text-[length:min(108px,12.5cqi,15vh)] leading-[0.92] tracking-[-0.055em] [text-shadow:0_10px_50px_var(--color-haze)] phone:pt-[calc(var(--phone-top)+24px)]">
          {t.settings.title}
        </h1>
        <p className="mt-[18px] max-w-[60ch] text-pretty text-[17px] text-tint/80 leading-[1.45] [text-shadow:0_2px_16px_var(--color-haze)] phone:mt-3 phone:text-[15px] phone:leading-[1.4]">
          {t.settings.lead}
        </p>
        <div ref={top} className="h-[22px] phone:h-4" />
        <StageActions jump={false}>
          <nav
            aria-label={t.settings.sectionsLabel}
            className="flex min-w-0 flex-wrap gap-2 phone:shrink-0 phone:flex-nowrap"
          >
            {SETTINGS_SECTIONS.map((section) => {
              const Icon = section.icon;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => choose(section.id)}
                  aria-current={section.id === chosen.id ? "page" : undefined}
                  className={chip}
                >
                  <Icon aria-hidden="true" />
                  {section.title(t)}
                </button>
              );
            })}
          </nav>
        </StageActions>
        <div className="mt-2 grid max-w-[960px] gap-4">
          {/* A section that breaks is only that section: the chips still lead to the rest. */}
          <Part
            key={chosen.id}
            name={{ name: t.settings.sectionPart(title), form: "m" }}
            frames={<SectionFrames />}
          >
            <Component />
          </Part>
        </div>
      </div>
    </div>
  );
}
