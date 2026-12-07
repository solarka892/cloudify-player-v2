import { useQueryClient } from "@tanstack/react-query";
import { Archive, ChevronDown, Laptop, MapPin, Moon, Play, Sun, Sunset } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useScrollRoot } from "@/app/scrollRoot";
import { keptCityName, zoneCityName } from "@/features/diary/cities";
import { DayStrip } from "@/features/diary/DayStrip";
import {
  type DayGroup,
  dayDate,
  dayWord,
  groupDays,
  lightLength,
  minuteClock,
  type PartGroup,
  partName,
  type Sky,
  todayKey,
} from "@/features/diary/days";
import { KeepMenu, PlaceMenu } from "@/features/diary/Menus";
import { PlayRow } from "@/features/diary/PlayRow";
import {
  forgetPlay,
  useDiaryDays,
  useDiaryLive,
  useDiaryPlays,
  useDiarySettings,
} from "@/features/diary/queries";
import { playPart } from "@/features/diary/replay";
import { PeriodChips, StatsBody, useDiaryView, ViewChips } from "@/features/diary/StatsView";
import { PageLight } from "@/features/library/PageLight";
import { FilterField, primaryButton, StageActions, StageNote } from "@/features/library/Stage";
import { currentTrack, usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { useLoadMore } from "@/features/search/useLoadMore";
import { useSelection } from "@/features/selection/useSelection";
import { useT, type Words } from "@/i18n";
import { formatLength } from "@/ui/format";
import { isPhone } from "@/ui/phone";
import { Presence, useLast } from "@/ui/presence";

/** Rows a part shows before «Ещё N треков». */
const PART_ROWS = 7;
/** Under the top bar and the stuck row: where a day counts as the one on screen. */
const READ_LINE = 220;
/** The same on a phone, whose stuck row holds the find well over the strip (124 px). */
const phoneReadLine = () =>
  (document.querySelector<HTMLElement>("[data-top-bar]")?.offsetHeight ?? 56) + 124 + 40;

/** «2 ч 10 мин», or «меньше минуты» for a part just begun. */
const heardWords = (ms: number, t: Words) => (ms < 60_000 ? t.diary.underMinute : formatLength(ms));

/**
 * A setting chip. On a phone a long one («Свет и темнота: …») takes a second
 * line: the words in a column between the icon and the chevron, the note
 * «· по часовому поясу» under them.
 */
const chip =
  "inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] backdrop-blur-[6px] transition-colors hover:bg-[var(--color-smoke-hover)] hover:text-fg disabled:opacity-50 aria-expanded:bg-[var(--color-smoke-hover)] [&_svg]:size-4 [&_svg]:shrink-0 phone:grid phone:h-auto phone:min-h-9 phone:grid-cols-[16px_minmax(0,1fr)_15px] phone:gap-x-2 phone:gap-y-0.5 phone:whitespace-normal phone:rounded-[18px] phone:py-2 phone:text-left phone:leading-tight phone:[&>svg:first-child]:row-span-2";

const SKY_ICONS: Record<Sky, typeof Sun> = { light: Sun, dusk: Sunset, dark: Moon };

function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

function PartBlock({
  part,
  today,
  open,
  onOpen,
  nowId,
}: {
  part: PartGroup;
  today: string;
  open: boolean;
  onOpen: () => void;
  /** The track sounding (or paused) in the player. */
  nowId: number | null;
}) {
  const t = useT();
  const client = useQueryClient();
  const shown = open ? part.plays : part.plays.slice(0, PART_ROWS);
  const hidden = part.plays.length - shown.length;
  const first = part.plays.at(-1);
  const SkyIcon = part.sky ? SKY_ICONS[part.sky] : null;
  const name = partName(part.part, part.day);
  return (
    <div className="rounded-[22px] bg-panel p-1.5 [&+&]:mt-3">
      {/* On a phone the part's facts go under its name. */}
      <div className="flex h-[52px] items-center gap-3 pr-3 pl-2.5 phone:grid phone:h-auto phone:min-h-[52px] phone:grid-cols-[36px_minmax(0,1fr)_auto] phone:gap-x-3 phone:gap-y-0.5 phone:py-2 phone:pl-2">
        <button
          type="button"
          disabled={!first}
          onClick={() => first && playPart(part, today, first)}
          aria-label={t.diary.playAgain(name)}
          title={t.diary.playAgainHint}
          className="grid size-9 shrink-0 place-content-center rounded-full bg-pill text-ink transition-transform duration-150 hover:scale-[1.06] active:scale-95 phone:row-span-2"
        >
          <Play className="size-4 translate-x-px fill-current stroke-none" aria-hidden="true" />
        </button>
        <h3 className="font-extrabold text-[15.5px] phone:leading-tight">{name}</h3>
        <span className="font-bold text-[13px] text-fg-faint tabular-nums phone:col-start-2 phone:text-[12.5px]">
          {part.span} · {t.common.tracks(part.plays.length)} · {heardWords(part.heardMs, t)}
        </span>
        {part.sky && SkyIcon && (
          <span className="ml-auto inline-flex items-center gap-1.5 font-bold text-[12.5px] text-fg-faint phone:col-start-3 phone:row-span-2 phone:row-start-1">
            <SkyIcon className="size-[15px]" aria-hidden="true" />
            {t.diary.sky[part.sky]}
          </span>
        )}
      </div>
      {shown.map((play) => {
        const now = play.outcome === null && play.track.id === nowId;
        return (
          <PlayRow
            key={play.id}
            play={play}
            now={now}
            onPlay={() => (now ? usePlayer.getState().toggle() : playPart(part, today, play))}
            onForget={() => forgetPlay(play, client)}
          />
        );
      })}
      {hidden > 0 && (
        <button
          type="button"
          onClick={onOpen}
          className="my-1 ml-[66px] flex h-8 items-center gap-1.5 rounded-full bg-tint/10 px-3 font-bold text-[13.5px] transition-colors hover:bg-tint/[0.16] phone:ml-[54px]"
        >
          <ChevronDown className="size-4" aria-hidden="true" />
          {t.diary.moreTracks(hidden)}
        </button>
      )}
    </div>
  );
}

function DaySection({
  day,
  today,
  opened,
  onOpen,
  showAll,
  nowId,
}: {
  day: DayGroup;
  today: string;
  opened: ReadonlySet<string>;
  onOpen: (part: string) => void;
  showAll: boolean;
  nowId: number | null;
}) {
  const t = useT();
  const heading = `day-${day.key}-title`;
  return (
    <section
      id={`day-${day.key}`}
      data-day={day.key}
      aria-labelledby={heading}
      className="mt-9 scroll-mt-[156px] first-of-type:mt-6 [@media(max-height:700px)]:first-of-type:mt-4 phone:mt-7 phone:scroll-mt-[calc(var(--phone-top)+136px)]"
    >
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5 px-2.5 pb-3">
        <h2
          id={heading}
          className="font-bold font-display text-[19px] leading-none tracking-[-0.02em]"
        >
          {dayWord(day.key, today)}
          <span className="text-fg-muted">, {dayDate(day.key, today)}</span>
        </h2>
        <span className="font-bold text-[13px] text-fg-faint tabular-nums">
          {t.diary.ofMusic(heardWords(day.heardMs, t))} · {t.common.tracks(day.count)}
        </span>
        {day.rise !== null && day.set !== null && (
          <span className="ml-auto inline-flex items-center gap-1.5 font-bold text-[13px] text-fg-faint tabular-nums">
            <Sun className="size-[15px]" aria-hidden="true" />
            {minuteClock(day.rise)}–{minuteClock(day.set)} ·{" "}
            {t.diary.daylight(lightLength(day.rise, day.set))}
          </span>
        )}
      </header>
      {day.parts.map((part) => (
        <PartBlock
          key={part.key}
          part={part}
          today={today}
          open={showAll || opened.has(part.key)}
          onOpen={() => onOpen(part.key)}
          nowId={nowId}
        />
      ))}
    </section>
  );
}

/** Quiet shapes in the diary's own rhythm while it reads. */
function DaySkeleton() {
  return (
    <div aria-hidden="true" className="mt-6 animate-pulse">
      <div className="mx-2.5 mb-4 h-[22px] w-64 rounded-lg bg-panel" />
      <div className="rounded-[22px] bg-panel p-1.5">
        <div className="h-[52px]" />
        {Array.from({ length: 5 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: shapes with nothing to tell them apart
          <div key={i} className="flex h-14 items-center gap-3 px-2.5">
            <span className="w-[46px]" />
            <span className="size-11 rounded-[9px] bg-panel-hover" />
            <span className="h-3 w-1/3 rounded bg-panel-hover" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** A diary with nothing in it yet says what it will hold, and starts the music. */
function EmptyDiary() {
  const t = useT();
  const selection = useSelection();
  return (
    <div className="mt-8 max-w-[640px] rounded-[22px] bg-panel px-7 py-[26px] phone:mt-6 phone:px-5 phone:py-5">
      <h2 className="font-extrabold text-[17px]">{t.diary.empty.title}</h2>
      <p className="mt-2 text-pretty text-[14.5px] text-fg-muted leading-[1.5]">
        {t.diary.empty.text}
      </p>
      <button
        type="button"
        disabled={selection.status !== "ready"}
        onClick={() => selection.start()}
        className={`mt-5 ${primaryButton}`}
      >
        <Play className="size-5 fill-current stroke-none" aria-hidden="true" />
        {t.diary.empty.start}
      </button>
    </div>
  );
}

function SettingChip({
  icon,
  label,
  open,
  disabled,
  onOpen,
  children,
}: {
  icon: ReactNode;
  label: string;
  open: boolean;
  disabled: boolean;
  onOpen: (anchor: HTMLElement) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={label}
      onClick={(event) => onOpen(event.currentTarget)}
      className={chip}
    >
      {icon}
      {children}
      <ChevronDown
        className="!size-[15px] opacity-70 phone:col-start-3 phone:row-span-2 phone:row-start-1"
        aria-hidden="true"
      />
    </button>
  );
}

/**
 * «Дневник»: what played in Cloudify, a page per day — its night, morning,
 * day and evening, newest first — and how each play ended. Every part plays
 * again in its own order; the strip of days goes to any day; it is all kept
 * on this computer for as long as the person says. «Статистика» beside «Дни»
 * counts it up for a week, month, year or all of it.
 */
export function DiaryPage() {
  const t = useT();
  const today = todayKey();
  const [query, setQuery] = useState("");
  const find = useDebounced(query.trim(), 200);
  const plays = useDiaryPlays(find);
  const days = useDiaryDays();
  const settings = useDiarySettings();
  const view = useDiaryView((s) => s.view);
  useDiaryLive();
  const groups = useMemo(() => groupDays(plays.items), [plays.items]);
  const nowId = usePlayer((s) => currentTrack(s)?.id ?? null);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const [menu, setMenu] = useState<{ kind: "keep" | "place"; anchor: HTMLElement } | null>(null);
  // A menu keeps drawing what it showed while it leaves.
  const shownMenu = useLast(menu);
  const [current, setCurrent] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const scroller = useScrollRoot();
  const list = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useLoadMore(end, plays);

  const firstDay = groups[0]?.key ?? null;
  // The day at the top of the screen is the one lit on the strip.
  useEffect(() => {
    if (!scroller) return;
    let frame = 0;
    const spy = () => {
      frame = 0;
      const sections = list.current?.querySelectorAll<HTMLElement>("[data-day]") ?? [];
      const line = isPhone() ? phoneReadLine() : READ_LINE;
      let at = sections[0]?.dataset.day ?? firstDay;
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= line) at = section.dataset.day ?? at;
      }
      setCurrent(at);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(spy);
    };
    spy();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [scroller, firstDay]);

  // A day picked on the strip: brought in page by page if it is not read yet, then shown.
  useEffect(() => {
    if (!target) return;
    const node = document.getElementById(`day-${target}`);
    if (node) {
      node.scrollIntoView({ block: "start", behavior: "smooth" });
      setTarget(null);
      return;
    }
    const oldest = groups.at(-1)?.key;
    if (plays.hasMore && (!oldest || oldest > target)) {
      if (!plays.loadingMore) plays.loadMore();
    } else setTarget(null);
  }, [target, groups, plays]);

  const data = settings.data;
  const place = data?.city
    ? keptCityName(data.city)
    : data?.zone
      ? zoneCityName(data.zone.zone)
      : null;
  const keepFor = data ? t.diary.keepFor(data.keepDays) : null;
  const guessed = data ? data.city === null && data.zone !== null : false;
  const toggleMenu = (kind: "keep" | "place") => (anchor: HTMLElement) =>
    setMenu((open) => (open?.kind === kind ? null : { kind, anchor }));

  let body: ReactNode;
  if (view === "stats") body = <StatsBody />;
  else if (plays.pending) body = <DaySkeleton />;
  else if (plays.error && plays.items.length === 0)
    body = <Held error={plays.error} frames={<DaySkeleton />} className="mt-6" />;
  else if (plays.items.length === 0)
    body = find ? (
      <div className="mt-6">
        <StageNote text={t.diary.notFound(find)} />
      </div>
    ) : (
      <EmptyDiary />
    );
  else
    body = (
      <div ref={list}>
        {groups.map((day) => (
          <DaySection
            key={day.key}
            day={day}
            today={today}
            opened={opened}
            onOpen={(part) => setOpened((all) => new Set(all).add(part))}
            showAll={find !== ""}
            nowId={nowId}
          />
        ))}
        <div ref={end} />
        {plays.loadingMore && <DaySkeleton />}
        {plays.error && <Held error={plays.error} rest className="mt-4" />}
      </div>
    );

  return (
    // The ground behind the light is what its grain blends into; without it the grain shows as haze.
    <div className="relative isolate min-h-full bg-ground">
      <PageLight cover={null} />
      <div className="@container relative z-10 px-14 pb-16 phone:px-4 phone:pb-10">
        {/* On a short window the word gives way by height too and the header tightens, so plays show in the first view. */}
        <h1 className="whitespace-nowrap pt-[clamp(80px,13vh,104px)] font-display font-extrabold text-[length:min(108px,12.5cqi,15vh)] leading-[0.92] tracking-[-0.055em] [text-shadow:0_10px_50px_var(--color-haze)] phone:pt-[calc(var(--phone-top)+24px)]">
          {t.diary.title}
        </h1>
        <p className="mt-[18px] max-w-[60ch] text-pretty text-[17px] text-tint/80 leading-[1.45] [text-shadow:0_2px_16px_var(--color-haze)] [@media(max-height:700px)]:mt-2.5 [@media(max-height:700px)]:text-[15px] [@media(max-height:700px)]:leading-[1.4] phone:mt-3 phone:text-[15px] phone:leading-[1.4]">
          {t.diary.lead}
        </p>
        <div className="mt-[22px] flex flex-wrap items-center gap-2 [@media(max-height:700px)]:mt-3.5 phone:mt-4">
          <ViewChips />
          <span aria-hidden="true" className="mx-1.5 h-6 w-px bg-tint/[0.16] phone:hidden" />
          <span className="inline-flex h-9 items-center gap-2 pr-1 font-bold text-tint/80 [text-shadow:0_2px_16px_var(--color-haze)]">
            <Laptop className="size-[17px]" aria-hidden="true" />
            {t.diary.onlyHere}
          </span>
          <SettingChip
            icon={<Archive aria-hidden="true" />}
            label={t.diary.keepLabel(keepFor)}
            open={menu?.kind === "keep"}
            disabled={!data}
            onOpen={toggleMenu("keep")}
          >
            {t.diary.keepChip(keepFor ?? "…")}
          </SettingChip>
          <SettingChip
            icon={<MapPin aria-hidden="true" />}
            label={t.diary.lightLabel(place)}
            open={menu?.kind === "place"}
            disabled={!data}
            onOpen={toggleMenu("place")}
          >
            {t.diary.light(place)}
            {guessed && (
              <span className="font-bold opacity-60 phone:col-start-2">· {t.diary.zoneNote}</span>
            )}
          </SettingChip>
        </div>
        <div className="h-3.5 [@media(max-height:700px)]:h-1.5" />
        {view === "stats" ? (
          <StageActions jump={false}>
            <PeriodChips />
          </StageActions>
        ) : (
          // On a phone the find well takes the width and the strip goes under it.
          <StageActions jump={false} className="phone:flex-wrap phone:gap-y-2">
            <FilterField
              value={query}
              onChange={setQuery}
              placeholder={t.diary.find}
              className="phone:w-full"
            />
            <DayStrip days={days.data ?? []} today={today} current={current} onPick={setTarget} />
          </StageActions>
        )}
        {body}
      </div>
      <Presence show={menu?.kind === "keep" && Boolean(data)}>
        {shownMenu?.kind === "keep" && data && (
          <KeepMenu anchor={shownMenu.anchor} settings={data} onClose={() => setMenu(null)} />
        )}
      </Presence>
      <Presence show={menu?.kind === "place" && Boolean(data)}>
        {shownMenu?.kind === "place" && data && (
          <PlaceMenu anchor={shownMenu.anchor} settings={data} onClose={() => setMenu(null)} />
        )}
      </Presence>
    </div>
  );
}
