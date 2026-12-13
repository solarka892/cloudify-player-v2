import {
  CalendarClock,
  CalendarHeart,
  Disc3,
  EyeOff,
  Heart,
  type LucideIcon,
  Radio,
  Snowflake,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { Track } from "@/api/types";
import { WordsField } from "@/features/ai/WordsField";
import { usePanels } from "@/features/player/panels";
import { usePlayer } from "@/features/player/store";
import { type ArtistFact, sayMix, sourceRows, whatItKnows } from "@/features/selection/desk";
import { LEARNING_PLAYS, type Pick, SIDE, type SourceId } from "@/features/selection/engine";
import { useHeardCount } from "@/features/selection/hearing";
import { useHidden } from "@/features/selection/hidden";
import { LearnBadge } from "@/features/selection/LearnBadge";
import { MixSlider } from "@/features/selection/MixSlider";
import { MomentBlock } from "@/features/selection/MomentBlock";
import { StartOver } from "@/features/selection/StartOver";
import {
  balanceOf,
  setBalance,
  setSourceByHand,
  takeBack,
  useSelectionSession,
} from "@/features/selection/session";
import { useSelectionSettings, WEIGHTS } from "@/features/selection/settings";
import { useSelection } from "@/features/selection/useSelection";
import { whyParts } from "@/features/selection/why";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { stillMotion } from "@/ui/motion";
import { Presence } from "@/ui/presence";

// «Настроить подборку»: the selection's desk rises out of the player bar across
// the window, like the key help. The balance with the next twelve covers that
// rearrange as you drag, every source with its switch and weight, and what the
// diary has taught — counts the engine itself uses, nothing made up.

const SOURCE_ICON: Readonly<Record<SourceId, LucideIcon>> = {
  likes: Heart,
  history: CalendarClock,
  winter: Snowflake,
  yearAgo: CalendarHeart,
  stations: Radio,
  related: Disc3,
};
/** Covers in the strip of what comes next. */
const STRIP = 12;

export function SelectionDesk() {
  // The key help covers the bar's width: the desk steps aside meanwhile and comes back after.
  const open = usePanels((s) => s.desk && !s.keys);
  return (
    <Presence show={open}>
      <Desk />
    </Presence>
  );
}

function Desk() {
  const t = useT();
  const box = useRef<HTMLElement>(null);
  const selection = useSelection();
  const close = () => usePanels.getState().showDesk(false);

  // Outside presses close it; the player bar and the buttons that open it do not count.
  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || box.current?.contains(target)) return;
      if (target.closest("[data-player-bar], [data-desk-toggle]")) return;
      usePanels.getState().showDesk(false);
    };
    window.addEventListener("pointerdown", onPointer, true);
    return () => window.removeEventListener("pointerdown", onPointer, true);
  }, []);

  // The sheet takes the focus — so space still plays — and gives it back when it closes.
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = box.current;
    node?.focus({ preventScroll: true });
    return () => {
      const here = document.activeElement;
      if (here === document.body || (node && here && node.contains(here))) {
        before?.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <section
      ref={box}
      id="selection-desk"
      role="dialog"
      aria-labelledby="desk-title"
      tabIndex={-1}
      // On a phone: from the mini player up to the top bar, in one column.
      className="sheet-up fixed inset-x-0 bottom-[84px] z-[45] max-h-[calc(100vh-84px-76px)] overflow-y-auto overscroll-contain rounded-t-[22px] border border-line border-b-0 bg-panel px-8 pt-[22px] pb-[26px] shadow-[0_-24px_60px_-20px_var(--color-shadow)] outline-none phone:bottom-[var(--phone-dock)] phone:max-h-[calc(100dvh-var(--phone-dock)-var(--phone-top)-8px)] phone:px-4 phone:pt-5 phone:pb-6"
    >
      <header className="flex items-center gap-3.5 phone:flex-wrap phone:gap-y-2">
        <h2
          id="desk-title"
          className="font-bold font-display text-[19px] leading-none tracking-[-0.02em]"
        >
          {t.selection.desk.title}
        </h2>
        {/* On a phone the badge goes under the title, the × stays at the end of its line. */}
        <div className="contents phone:order-last phone:block phone:basis-full">
          <LearnBadge learning={selection.learning} plays={selection.plays} />
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={t.common.close}
          title={t.selection.desk.closeHint}
          className="ml-auto grid size-8 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      <div className="mt-[18px] grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.85fr)] gap-8 max-[1179px]:grid-cols-2 phone:grid-cols-1 phone:gap-7">
        <Balance
          picksOfPreview={selection.picks}
          newOffered={
            selection.sources === null
              ? null
              : selection.sources.stations.offered + selection.sources.related.offered
          }
        />
        <Sources />
        <Known />
      </div>
      <MomentBlock />
      <StartOver />
    </section>
  );
}

const columnName = "mb-3 font-extrabold text-[13px] text-fg-faint";

/** Covers move to their new places in the strip as the balance changes: the queue's own slide. */
function useSlide(list: { current: HTMLElement | null }) {
  const spots = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const still = stillMotion();
    const easing = "cubic-bezier(0.2, 0.8, 0.2, 1)";
    const next = new Map<string, DOMRect>();
    for (const item of node.querySelectorAll<HTMLElement>("[data-slide]")) {
      const key = item.dataset.slide ?? "";
      const now = item.getBoundingClientRect();
      next.set(key, now);
      const was = spots.current.get(key);
      if (still || spots.current.size === 0) continue;
      if (was && (was.left !== now.left || was.top !== now.top)) {
        item.animate(
          [
            { transform: `translate(${was.left - now.left}px, ${was.top - now.top}px)` },
            { transform: "none" },
          ],
          { duration: 160, easing },
        );
      } else if (!was) {
        item.animate(
          [
            { opacity: 0, transform: "scale(0.94)" },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: 160,
            easing,
          },
        );
      }
    }
    spots.current = next;
  });
}

/** The balance, its sentence, the next twelve covers and this session's presses. */
function Balance({
  picksOfPreview,
  newOffered,
}: {
  picksOfPreview: readonly Pick[];
  /** How many new tracks the radios and related lists offer now; `null` before they are read. */
  newOffered: number | null;
}) {
  const t = useT();
  const words = t.selection.desk;
  const mood = useSelectionSession((s) => s.mood);
  const novelty = useSelectionSettings((s) => s.settings.novelty);
  const steers = useSelectionSession((s) => s.steers);
  const hiddenItems = useHidden((s) => s.items);
  const picks = useSelectionSession((s) => s.picks);
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const playing = usePlayer((s) => s.source?.kind === "selection" && s.index >= 0);
  const balance = balanceOf(mood, novelty);
  const said = sayMix(balance);
  const now = Date.now();
  const hidden = hiddenItems.filter((one) => one.until > now);

  // What comes next: the queue the player holds while the selection plays, else what would play.
  const next = useMemo((): { track: Track; pick: Pick | null }[] => {
    if (playing) {
      return queue
        .slice(index + 1, index + 1 + STRIP)
        .map((entry) => ({ track: entry.track, pick: picks.get(entry.track.id) ?? null }));
    }
    return picksOfPreview.slice(0, STRIP).map((pick) => ({ track: pick.track, pick }));
  }, [playing, queue, index, picks, picksOfPreview]);
  const presses = steers.filter((s) => s.kind !== "skip");
  const strip = useRef<HTMLUListElement>(null);
  useSlide(strip);
  // A track twice in the strip (it should not be) still gets a place of its own.
  const seen = new Map<number, number>();
  const keyOf = (id: number) => {
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    return n === 1 ? String(id) : `${id}~${n}`;
  };

  return (
    <div className="max-[1179px]:col-span-2 phone:col-span-1">
      <h3 className={columnName}>{words.balance}</h3>
      <MixSlider value={balance} label={said} onChange={setBalance} />
      <p className="mt-2 font-bold text-[14px] text-fg">{said}</p>
      {balance > 0 && newOffered === 0 && (
        <p className="mt-1 text-pretty font-bold text-[12.5px] text-fg-muted">{words.noNew}</p>
      )}
      <ul
        ref={strip}
        className="mt-[18px] grid grid-cols-6 gap-2.5 max-[1179px]:grid-cols-12 phone:grid-cols-4"
        aria-label={words.next}
      >
        {next.map(({ track, pick }) => {
          const fresh = pick !== null && SIDE[pick.source] === "new";
          const Tag = pick ? (fresh ? Sparkles : SOURCE_ICON[pick.source]) : Sparkles;
          const why = pick ? whyParts(pick.facts, now) : [];
          const key = keyOf(track.id);
          return (
            <li
              key={key}
              data-slide={key}
              className="min-w-0"
              title={[track.title, ...why].join(" · ")}
            >
              <span className="relative block">
                <Artwork
                  url={track.artworkUrl}
                  size={300}
                  className={`aspect-square w-full rounded-xl ${fresh ? "shadow-[0_0_0_2px_color-mix(in_srgb,var(--glow-1)_70%,transparent)]" : ""}`}
                />
                <span
                  className={`absolute top-1.5 left-1.5 grid size-6 place-content-center rounded-full bg-black/[0.78] ${fresh ? "text-glow-1" : "text-white"}`}
                >
                  <Tag
                    className="size-[13px]"
                    aria-label={fresh ? words.isNew : words.isFamiliar}
                  />
                </span>
              </span>
              <b className="mt-1.5 block truncate font-extrabold text-[12.5px]">{track.title}</b>
              <small className="block truncate font-bold text-[11.5px] text-fg-faint">
                {why[0] ?? ""}
              </small>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 font-bold text-[12px] text-fg-faint">
        <span className="inline-flex items-center gap-1.5">
          <span className="grid size-5 place-content-center rounded-full bg-black/[0.78] text-white">
            <Heart className="size-3" aria-hidden="true" />
          </span>
          {words.familiarKey}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="grid size-5 place-content-center rounded-full bg-black/[0.78] text-glow-1 shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--glow-1)_70%,transparent)]">
            <Sparkles className="size-3" aria-hidden="true" />
          </span>
          {words.newKey}
        </span>
      </p>
      {(presses.length > 0 || hidden.length > 0) && (
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {hidden.map((one) => {
            const name = one.kind === "artist" ? one.name : one.genre;
            return (
              <span
                key={`${one.kind}:${name}`}
                className="inline-flex h-[30px] max-w-full items-center gap-1.5 rounded-full bg-tint/[0.07] pr-1.5 pl-3 font-bold text-[12.5px]"
              >
                <EyeOff className="size-3.5 shrink-0 text-glow-1" aria-hidden="true" />
                <span className="truncate">
                  {one.kind === "artist"
                    ? t.ai.steer.hiddenArtist(one.name)
                    : t.ai.steer.hiddenGenre(one.genre)}
                </span>
                <button
                  type="button"
                  onClick={() => useHidden.getState().show(one)}
                  aria-label={t.ai.steer.showAgain(name)}
                  className="grid size-[22px] shrink-0 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/10 hover:text-fg"
                >
                  <X className="size-[13px]" aria-hidden="true" />
                </button>
              </span>
            );
          })}
          {presses.map((press) => {
            const more = press.kind === "more";
            const started = press.kind === "from";
            const Icon = started ? Radio : more ? ThumbsUp : ThumbsDown;
            return (
              <span
                key={`${press.kind}:${press.track.id}:${press.at}`}
                className="inline-flex h-[30px] max-w-full items-center gap-1.5 rounded-full bg-tint/[0.07] pr-1.5 pl-3 font-bold text-[12.5px]"
              >
                <Icon className="size-3.5 shrink-0 text-glow-1" aria-hidden="true" />
                <span className="truncate">
                  {started
                    ? words.fromLike(press.track.title)
                    : more
                      ? words.moreLike(press.track.title)
                      : words.lessLike(press.track.title)}
                </span>
                <button
                  type="button"
                  onClick={() => takeBack(press)}
                  aria-label={
                    started
                      ? words.takeBackFrom(press.track.title)
                      : more
                        ? words.takeBackMore(press.track.title)
                        : words.takeBackLess(press.track.title)
                  }
                  className="grid size-[22px] shrink-0 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/10 hover:text-fg"
                >
                  <X className="size-[13px]" aria-hidden="true" />
                </button>
              </span>
            );
          })}
        </div>
      )}
      <WordsField look="desk" />
    </div>
  );
}

/** Every source: what it holds now (or why nothing yet), how often, on or off. */
function Sources() {
  const t = useT();
  const selection = useSelection();
  const settings = useSelectionSettings((s) => s.settings);
  const setSource = setSourceByHand;
  const rows = sourceRows({
    likes: selection.likesCount,
    counts: selection.sources,
    settings: settings.sources,
    stations: selection.seeds.stations,
    related: selection.seeds.related,
    plays: selection.plays,
    since: selection.since,
    windows: selection.windows,
    now: Date.now(),
  });
  return (
    <div>
      <h3 className={columnName}>{t.selection.desk.sources}</h3>
      <ul className="-mx-2.5 grid gap-0.5">
        {rows.map((row) => {
          const Icon = SOURCE_ICON[row.id];
          return (
            <li
              key={row.id}
              className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-start gap-x-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-tint/[0.04]"
            >
              <span
                className={`grid size-[34px] place-content-center rounded-[10px] ${row.on ? "bg-glow-1/15 text-glow-1" : "bg-tint/[0.07] text-fg-muted"}`}
              >
                <Icon className="size-[17px]" aria-hidden="true" />
              </span>
              <div className="min-w-0 pt-px">
                <b className="block font-extrabold text-[14px] leading-tight">{row.name}</b>
                {/* One short line, as in the settings; the whole story is in the hint. */}
                <small
                  title={row.line}
                  className="mt-0.5 block truncate font-bold text-[12.5px] text-fg-faint leading-snug"
                >
                  {row.empty ? t.selection.desk.empty : row.line}
                </small>
                {row.on && !row.empty && (
                  <fieldset className="mt-2 flex h-7 w-max rounded-full bg-tint/[0.06] p-0.5">
                    <legend className="sr-only">{t.selection.desk.howOften(row.name)}</legend>
                    {WEIGHTS.map((weight) => (
                      <button
                        key={weight}
                        type="button"
                        aria-pressed={row.weight === weight}
                        onClick={() => setSource(row.id, { weight })}
                        className="rounded-full px-2.5 font-bold text-[12px] text-fg-muted transition-colors hover:text-fg aria-pressed:bg-tint/[0.14] aria-pressed:text-fg"
                      >
                        {t.selection.desk.weights[weight]}
                      </button>
                    ))}
                  </fieldset>
                )}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={row.on}
                aria-label={row.name}
                onClick={() => setSource(row.id, { on: !row.on })}
                className="relative mt-1.5 h-[22px] w-[38px] shrink-0 rounded-full bg-tint/[0.16] transition-colors after:absolute after:top-[3px] after:left-[3px] after:size-4 after:rounded-full after:bg-pill after:transition-transform after:duration-200 aria-checked:bg-glow-1 aria-checked:after:translate-x-4"
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** What the diary taught: counts the engine leans on, in names. */
function Known() {
  const t = useT();
  const words = t.selection.desk;
  const selection = useSelection();
  const heardCount = useHeardCount();
  const known = useMemo(
    () => whatItKnows(selection.taste, selection.names),
    [selection.taste, selection.names],
  );
  const text = "text-pretty font-semibold text-[13.5px] text-fg-muted leading-normal";
  let body: ReactNode;
  if (selection.learning === "unreadable") {
    body = <p className={text}>{words.unreadable}</p>;
  } else if (selection.learning === "rules") {
    body = (
      <>
        <p className={text}>
          {words.rules.before}
          <b className="font-extrabold text-fg">{words.rules.strong}</b>
          {words.rules.after}
        </p>
        <p className={`mt-2 ${text}`}>{words.rulesNext(LEARNING_PLAYS)}</p>
      </>
    );
  } else {
    body = (
      <>
        <p className={text}>
          {selection.learning === "learning" ? (
            <>
              {words.learning.before}
              <b className="font-extrabold text-fg">
                {words.learning.strong(known.plays, LEARNING_PLAYS)}
              </b>
              {words.learning.after}
            </>
          ) : (
            <>
              {words.learned.before}
              <b className="font-extrabold text-fg">{words.learned.strong(known.plays)}</b>
              {words.learned.after(known.plays)}
            </>
          )}
        </p>
        {known.loved.length > 0 && <Artists title={words.heardOut} artists={known.loved} />}
        {known.left.length > 0 && <Artists title={words.left} artists={known.left} left />}
        {known.rejected > 0 && <p className={`mt-3 ${text}`}>{words.rejected(known.rejected)}</p>}
      </>
    );
  }
  // Only where the app can hear: nothing at all otherwise.
  const hearing =
    heardCount === null ? null : <p className={`mt-3 ${text}`}>{words.hearing(heardCount)}</p>;
  return (
    <div>
      <h3 className={columnName}>{words.known}</h3>
      {body}
      {hearing}
    </div>
  );
}

function Artists({
  title,
  artists,
  left = false,
}: {
  title: string;
  artists: ArtistFact[];
  left?: boolean;
}) {
  const t = useT();
  return (
    <>
      <h4 className="mt-3.5 mb-1 font-extrabold text-[12.5px] text-fg-faint">{title}</h4>
      <ul>
        {artists.map((artist) => {
          const share = (left ? artist.early : artist.heardOut) / artist.plays;
          return (
            <li
              key={artist.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 border-tint/5 border-b py-[7px]"
            >
              <b className="truncate font-extrabold text-[13.5px]">{artist.name}</b>
              <span className="font-bold text-[12.5px] text-fg-faint tabular-nums">
                {left
                  ? t.selection.desk.leftOf(artist.early, artist.plays)
                  : t.selection.desk.heardOutOf(artist.heardOut, artist.plays)}
              </span>
              <span className="col-span-2 mt-1.5 h-1 overflow-hidden rounded-full bg-tint/10">
                <i
                  className={`block h-full ${left ? "bg-tint/40" : "bg-linear-to-r from-glow-1 to-glow-2"}`}
                  style={{ width: `${Math.round(share * 100)}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
