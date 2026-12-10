import { ChevronDown, ChevronLeft, Search, X } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { usePageOverlay, useScrollRoot, useStuckRow } from "@/app/scrollRoot";
import { onEdges, onMac } from "@/features/player/hotkeys";
import { tr, useT } from "@/i18n";
import { stillMotion } from "@/ui/motion";
import { isPhone } from "@/ui/phone";

// The library's parts that every section shares: the opened name on the
// light, a row of actions that sticks under the top bar, the filter, and the
// plain-words notes for empty and failed states.

/** The top bar and the stuck actions row (what covers the top of the page), plus a breath. */
export const COVERED = 68 + 78 + 8;

/**
 * What covers the top of the page right now. On a phone the top bar is
 * shorter and stands under the status bar, so it is measured; a wider window
 * has the fixed `COVERED`.
 */
export function covered(row = 78): number {
  if (!isPhone()) return COVERED - 78 + row;
  const bar = document.querySelector<HTMLElement>("[data-top-bar]")?.offsetHeight ?? 56;
  return bar + row + 8;
}

/** How wide `text` runs on one line in the title's face, at 100 px. */
function measureTitle(text: string): number {
  const probe = document.createElement("span");
  probe.textContent = text;
  probe.style.cssText =
    'position:absolute;visibility:hidden;white-space:nowrap;font:800 100px "Unbounded Variable",ui-sans-serif,system-ui,sans-serif;letter-spacing:-0.055em';
  document.body.append(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  return width;
}

/**
 * The opened name, as big as its column allows: on one line up to 112 px
 * while that stays bold enough to read as a place, otherwise balanced over
 * two lines, or three for a very long name. Measured, because «ШЩЖ» and
 * «ill» differ fourfold in width and a playlist can be called anything.
 */
function FitTitle({ title, className = "" }: { title: string; className?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [fit, setFit] = useState({ size: 80, lines: 2 });

  useLayoutEffect(() => {
    const column = heading.current?.parentElement;
    if (!column) return;
    const measure = () => {
      const room = column.clientWidth;
      const at100 = measureTitle(title);
      if (!room || !at100) return;
      const oneLine = (100 * room) / at100;
      // A phone's column is a third as wide: the sizes step down with it, and one long word
      // («Radiohead») stays whole on its line rather than breaking into two.
      const phone = isPhone();
      const whole = phone && !/\s/.test(title.trim()) && oneLine >= 24;
      const next =
        oneLine >= (phone ? 30 : 64) || whole
          ? { size: Math.min(phone ? 44 : 112, oneLine), lines: 1 }
          : (200 * room * 0.88) / at100 >= (phone ? 24 : 44)
            ? { size: Math.min(phone ? 34 : 84, (200 * room * 0.88) / at100), lines: 2 }
            : {
                size: Math.max(
                  phone ? 22 : 34,
                  Math.min(phone ? 28 : 60, (300 * room * 0.82) / at100),
                ),
                lines: 3,
              };
      setFit((old) =>
        old.lines === next.lines && Math.abs(old.size - next.size) < 0.5 ? old : next,
      );
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(column);
    // The face may still be loading on the very first open.
    void document.fonts.ready.then(measure);
    return () => resize.disconnect();
  }, [title]);

  return (
    <h1
      ref={heading}
      style={{ fontSize: `${fit.size}px`, WebkitLineClamp: fit.lines }}
      className={`font-display font-extrabold leading-[0.92] tracking-[-0.055em] [overflow-wrap:anywhere] [text-shadow:0_10px_50px_var(--color-haze)] ${fit.lines === 1 ? "whitespace-nowrap" : "line-clamp-2 text-balance"} ${className}`}
    >
      {title}
    </h1>
  );
}

export function StageHeader({
  title,
  lead,
  aside,
  back,
  actions,
  open,
}: {
  title: string;
  /** One line under the name: what it is and how much of it there is. */
  lead: ReactNode;
  /** The opened thing's cover or face, on wide stages. */
  aside?: ReactNode;
  back?: { label: string; onClick: () => void };
  /** Buttons under the lead that scroll away with the name (search's best match). */
  actions?: ReactNode;
  /** Makes the name and the face a way in: a found artist opens their page. */
  open?: { label: string; run: () => void };
}) {
  return (
    <header className="flex items-end gap-10 pt-[clamp(88px,13vh,112px)] pb-6 phone:pt-[calc(var(--phone-top)+14px)] phone:pb-3">
      <div className="min-w-0 flex-1">
        {back && (
          <button
            type="button"
            onClick={back.onClick}
            className="-ml-1.5 mb-3 flex h-8 items-center gap-1 rounded-full pr-3 pl-1.5 font-bold text-[14px] text-tint/75 transition-colors hover:bg-tint/10 hover:text-fg"
          >
            <ChevronLeft className="size-[18px]" aria-hidden="true" />
            {back.label}
          </button>
        )}
        {open ? (
          <div className="group/name relative">
            <FitTitle
              title={title}
              className="decoration-[0.06em] underline-offset-[0.12em] group-hover/name:underline"
            />
            <button
              type="button"
              onClick={open.run}
              aria-label={open.label}
              title={open.label}
              className="absolute inset-0 cursor-pointer rounded-xl"
            />
          </div>
        ) : (
          <FitTitle title={title} />
        )}
        <p className="mt-[18px] max-w-[60ch] text-[17px] text-tint/80 leading-[1.45] [text-shadow:0_2px_16px_var(--color-haze)] phone:mt-2 phone:line-clamp-1 phone:text-[13.5px] phone:text-tint/65">
          {lead}
        </p>
        {actions && (
          <div className="mt-[26px] flex items-center gap-3 phone:mt-5 phone:flex-wrap phone:gap-2.5">
            {actions}
          </div>
        )}
      </div>
      {aside && (
        <div className="hidden shrink-0 @3xl:block">
          {open ? (
            // The name's button is the one the keyboard reaches; this is the same way in for the pointer.
            <button
              type="button"
              tabIndex={-1}
              onClick={open.run}
              aria-label={open.label}
              title={open.label}
              className="block cursor-pointer rounded-full transition-transform duration-300 ease-out hover:scale-[1.03]"
            >
              {aside}
            </button>
          ) : (
            aside
          )}
        </div>
      )}
    </header>
  );
}

/** How much of a list has arrived while the rest is still on its way. */
export interface Loading {
  done: number;
  total: number;
}

/**
 * The stage's actions. Once the header scrolls away the row stays under the
 * top bar, grown the same frosted backing, so play, shuffle and the filter are
 * never more than a glance away in a list of thousands.
 */
/** The stuck row's glass, drawn from the window's top edge down to the row's bottom. */
const glass =
  "before:pointer-events-none before:absolute before:inset-x-0 before:-top-[68px] before:bottom-0 before:-z-10 before:bg-ground/80 before:backdrop-blur-xl phone:before:-top-[var(--phone-top)]";

export function StageActions({
  children,
  jump = true,
  loading = null,
  className = "",
}: {
  children: ReactNode;
  /** The round that jumps to the far end of a long list; a page with its own way around leaves it out. */
  jump?: boolean;
  /** A list still arriving: the round shows how much, and its end waits for the rest. */
  loading?: Loading | null;
  /** A page's own way with the row (the diary's wraps on a phone). */
  className?: string;
}) {
  const scroller = useScrollRoot();
  const sentinel = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !scroller) return;
    // Where the row sticks: under the top bar, which on a phone stands under the status bar.
    const under = row.current ? Number.parseFloat(getComputedStyle(row.current).top) || 68 : 68;
    // Stuck means the line just above the row has gone up under the top bar
    // (not merely out of sight below, before the page has scrolled at all).
    const watch = new IntersectionObserver(
      ([entry]) =>
        setStuck(entry?.rootBounds ? entry.boundingClientRect.top < entry.rootBounds.top : false),
      { root: scroller, rootMargin: `-${under}px 0px 0px 0px` },
    );
    watch.observe(node);
    return () => watch.disconnect();
  }, [scroller]);

  // While stuck, this row's glass is the top bar's too.
  useEffect(() => {
    useStuckRow.setState({ stuck });
    return () => useStuckRow.setState({ stuck: false });
  }, [stuck]);

  return (
    <>
      <div ref={sentinel} aria-hidden="true" className="h-px" />
      {/* Stuck, the glass reaches up under the top bar: one blur for both, no seam between. */}
      {/* On a phone the row runs edge to edge and, when its buttons need more than the width,
          scrolls sideways under the finger rather than wrapping into a taller header. */}
      {/* The glass is the outer box's, which does not scroll: a sideways scroller would clip it. */}
      <div
        ref={row}
        className={`sticky top-[68px] z-20 -mx-14 mb-3 phone:top-[var(--phone-top)] phone:-mx-4 ${stuck ? glass : ""}`}
      >
        <div
          className={`flex items-center gap-3 px-14 py-3 phone:gap-2 phone:overflow-x-auto phone:px-4 phone:scrollbar-none phone:[&>button]:shrink-0 ${className}`}
        >
          {children}
        </div>
      </div>
      {jump && <JumpButton loading={loading} />}
    </>
  );
}

/** Whether a page is long enough to need the round, and which end is further. */
export function wayOf(scrollTop: number, scrollHeight: number, clientHeight: number) {
  if (scrollHeight < clientHeight * 4) return null;
  return scrollTop > (scrollHeight - clientHeight) / 2 ? ("up" as const) : ("down" as const);
}

/**
 * A long list's way to its far end and back, in the window's corner above the
 * player like Telegram's ↓ in a chat. It is there only on pages several
 * screens long; in the top half it goes to the end, past the middle its arrow
 * turns over and it goes back up. Home and End do the same. Pressed while the
 * list is still arriving, it stays at the end until the rest is in.
 */
function JumpButton({ loading }: { loading: Loading | null }) {
  const t = useT();
  const scroller = useScrollRoot();
  const overlay = usePageOverlay();
  const arrow = useRef<HTMLSpanElement>(null);
  const [way, setWay] = useState<"down" | "up" | null>(null);
  const following = useRef(false);
  const arriving = loading !== null && loading.done < loading.total;

  useEffect(() => {
    if (!scroller) return;
    const update = () => {
      // Still at the end while the rest of the list arrives.
      if (following.current) scroller.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
      setWay(wayOf(scroller.scrollTop, scroller.scrollHeight, scroller.clientHeight));
    };
    // Any move of one's own lets the end go.
    const letGo = () => {
      following.current = false;
    };
    const onWheel = (event: WheelEvent) => event.deltaY < 0 && letGo();
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    scroller.addEventListener("wheel", onWheel, { passive: true });
    scroller.addEventListener("pointerdown", letGo);
    scroller.addEventListener("keydown", letGo);
    const resize = new ResizeObserver(update);
    for (const child of scroller.children) resize.observe(child);
    return () => {
      scroller.removeEventListener("scroll", update);
      scroller.removeEventListener("wheel", onWheel);
      scroller.removeEventListener("pointerdown", letGo);
      scroller.removeEventListener("keydown", letGo);
      resize.disconnect();
    };
  }, [scroller]);

  useEffect(() => {
    if (!arriving) following.current = false;
  }, [arriving]);

  const go = (to: "up" | "down") => {
    if (!scroller) return;
    following.current = to === "down" && arriving;
    scroller.scrollTo({ top: to === "up" ? 0 : scroller.scrollHeight, behavior: "instant" });
    // The press shows on the arrow, so the round itself never slips from under the pointer.
    if (!stillMotion())
      arrow.current?.firstElementChild?.animate(
        [
          { transform: "translateY(0)" },
          { transform: "translateY(4px)" },
          { transform: "translateY(0)" },
        ],
        { duration: 260, easing: "ease-out" },
      );
  };

  // Home and End go where the round goes, on the pages that have it.
  const run = useRef(go);
  useLayoutEffect(() => {
    run.current = go;
  });
  useEffect(() => {
    if (!way) return;
    return onEdges((to) => {
      run.current(to);
      return true;
    });
  }, [way]);

  if (!overlay) return null;
  const label = way === "up" ? t.library.stage.toStart : t.library.stage.toEnd;
  const key = way === "up" ? (onMac ? "fn ←" : "Home") : onMac ? "fn →" : "End";
  const title =
    arriving && way === "down" && loading
      ? t.library.stage.toEndLoading(loading.done, loading.total)
      : `${label} (${key})`;
  return createPortal(
    <button
      type="button"
      onClick={() => way && go(way)}
      aria-label={label}
      title={title}
      aria-hidden={way ? undefined : true}
      tabIndex={way ? undefined : -1}
      className={`absolute right-2 bottom-5 grid size-10 place-content-center rounded-full bg-[var(--color-glass)] text-tint/85 shadow-[inset_0_0_0_1px_var(--color-rim),0_12px_30px_-12px_var(--color-shadow)] backdrop-blur-[20px] backdrop-saturate-[1.4] transition-[opacity,translate,scale,background-color,color] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-[var(--color-glass-hover)] hover:text-fg motion-reduce:translate-y-0 motion-reduce:scale-100 ${way ? "pointer-events-auto opacity-100" : "translate-y-2.5 scale-[0.94] opacity-0"}`}
    >
      {arriving && (
        <span
          aria-hidden="true"
          className="jump-ring"
          style={{ "--done": loading ? loading.done / loading.total : 0 } as CSSProperties}
        />
      )}
      <span
        ref={arrow}
        className={`grid transition-[rotate] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${way === "up" ? "rotate-180" : ""}`}
      >
        <ChevronDown className="size-5" strokeWidth={2.2} aria-hidden="true" />
      </span>
    </button>,
    overlay,
  );
}

/** The opened thing's face beside its name, the size of the home hero's cover. */
export const asideCover =
  "w-[clamp(180px,20cqi,240px)] rounded-[26px] shadow-[0_30px_60px_-24px_var(--color-shadow)]";

/** «120 из 1 312» for the filter field, or nothing while it is empty. */
export function foundLine(filtering: boolean, shown: number, total: number): string | null {
  return filtering ? tr().library.stage.found(shown, total) : null;
}

export const primaryButton =
  "flex h-[var(--round)] shrink-0 items-center gap-2.5 rounded-full bg-pill pr-[26px] pl-5 font-extrabold text-[16px] text-ink transition-transform duration-150 ease-out hover:scale-[1.03] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100";

export const roundButton =
  "grid size-[var(--round)] shrink-0 place-content-center rounded-full bg-[var(--color-smoke)] shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 hover:bg-[var(--color-smoke-hover)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[var(--color-smoke)]";

/** The stage's filter. ⌘F / Ctrl+F jumps here; Escape empties it. */
export function FilterField({
  value,
  onChange,
  placeholder,
  found = null,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** How much matched, said inside the field: «120 из 1 312». */
  found?: string | null;
  className?: string;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "f" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <label
      // Smoke, not the top bar's veil: the field sits on the light, and a white
      // wash vanishes into its brightest band.
      className={`flex h-10 min-w-[150px] shrink items-center gap-2.5 rounded-[20px] bg-[var(--color-smoke)] pr-1.5 pl-4 text-tint/70 shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors focus-within:bg-[var(--color-smoke-hover)] w-[340px] ${className}`}
    >
      <Search className="size-[18px] shrink-0" aria-hidden="true" />
      <input
        ref={input}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value) {
            event.stopPropagation();
            onChange("");
          }
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent font-semibold text-fg outline-none placeholder:text-tint/70 [&::-webkit-search-cancel-button]:hidden"
      />
      {found && (
        <span className="shrink-0 whitespace-nowrap font-bold text-[12.5px] text-tint/65 tabular-nums">
          {found}
        </span>
      )}
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
          aria-label={t.library.stage.clear}
          className="grid size-7 shrink-0 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/10 hover:text-fg"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </label>
  );
}

/**
 * Why the stage is empty, in plain words. A stage SoundCloud did not fill is
 * not empty: it keeps its shape (`Held`), and «Что не так» says why.
 */
export function StageNote({ text }: { text: string }) {
  return (
    <div className="mt-2 max-w-[560px] rounded-[18px] bg-panel p-4 text-[13.5px] text-fg-muted">
      <p>{text}</p>
    </div>
  );
}

/** Nothing matched the filter. */
export function NoMatch({ query }: { query: string }) {
  const t = useT();
  return <StageNote text={t.library.stage.noMatch(query.trim())} />;
}
