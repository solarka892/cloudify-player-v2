import { AudioLines, Pause, Play as PlayIcon } from "lucide-react";
import type { ReactNode } from "react";
import { create } from "zustand";
import type { DiaryStats, PartOfDay, StatsPeriod, Track } from "@/api/types";
import { useDiaryStats } from "@/features/diary/queries";
import { compare, mostAt, mostPart, partOfHour, percents } from "@/features/diary/stats";
import { useOpener } from "@/features/library/nav";
import { primaryButton } from "@/features/library/Stage";
import { uploaderName } from "@/features/names/store";
import { currentTrack, usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { canPlay } from "@/features/selection/engine";
import { useSelection } from "@/features/selection/useSelection";
import { tr, useT, type Words } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatCount, formatLength } from "@/ui/format";

// «Статистика»: the diary's own counts for this week, month, year or all of
// it, as Rust worked them out. Big words first (how much was heard, against
// the period before), then who and what, when, how it ended and from where.

export type DiaryView = "days" | "stats";

const PERIODS: readonly StatsPeriod[] = ["week", "month", "year", "all"];

/** What the diary shows and for which period: kept while the page is away. */
export const useDiaryView = create<{ view: DiaryView; period: StatsPeriod }>(() => ({
  view: "days",
  period: "week",
}));

/** A chip in the library's section material: the chosen one is white. */
const chip =
  "flex h-9 shrink-0 items-center rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] backdrop-blur-[6px] transition-colors duration-150 hover:text-fg aria-[current=page]:bg-pill aria-[current=page]:text-ink aria-[current=page]:shadow-none aria-pressed:bg-pill aria-pressed:text-ink aria-pressed:shadow-none";

/** «Дни» and «Статистика»: the diary's two ways to be read. */
export function ViewChips() {
  const t = useT();
  const view = useDiaryView((s) => s.view);
  return (
    <nav aria-label={t.diary.stats.views} className="flex gap-2">
      {(["days", "stats"] as const).map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => useDiaryView.setState({ view: id })}
          aria-current={view === id ? "page" : undefined}
          className={chip}
        >
          {id === "days" ? t.diary.stats.days : t.diary.stats.stats}
        </button>
      ))}
    </nav>
  );
}

/** The period chips in the sticky row. */
export function PeriodChips() {
  const t = useT();
  const period = useDiaryView((s) => s.period);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a row of pressed chips, not a form's fieldset
    <div role="group" aria-label={t.diary.stats.periodsLabel} className="flex gap-2">
      {PERIODS.map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={period === id}
          onClick={() => useDiaryView.setState({ period: id })}
          className={chip}
        >
          {t.diary.stats.periods[id]}
        </button>
      ))}
    </div>
  );
}

/** «2 ч 10 мин», «меньше минуты» for a little, «0 мин» for nothing. */
const heardWords = (ms: number, t: Words) =>
  ms > 0 && ms < 60_000 ? t.diary.underMinute : formatLength(ms);

const card = "rounded-[22px] bg-panel px-5 pt-[18px] pb-5 phone:px-4";
const cardTitle = "font-bold font-display text-[15px] leading-none tracking-[-0.02em]";

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={card}>
      <h2 className={cardTitle}>{title}</h2>
      {children}
    </section>
  );
}

/** The line under the big number: against the period before, or how long the diary has been kept. */
function compareLine(stats: DiaryStats, t: Words): string | null {
  const words = t.diary.stats;
  const said = compare(stats);
  if (stats.period === "all") return stats.spanDays > 0 ? words.kept(stats.spanDays) : null;
  const period = stats.period;
  switch (said.kind) {
    case "more":
      return words.more(formatLength(said.diffMs), period);
    case "less":
      return words.less(formatLength(said.diffMs), period);
    case "same":
      return words.same(period);
    case "none-before":
      return words.noneBefore(period);
    case "no-compare":
      return words.noCompare(period);
    default:
      return null;
  }
}

function Headline({ stats }: { stats: DiaryStats }) {
  const t = useT();
  const words = t.diary.stats;
  const line = compareLine(stats, t);
  const { current, longest } = stats.streak;
  const tiles: { big: string; label: string; note: string | null }[] = [
    {
      big: formatCount(stats.plays),
      label: words.plays(stats.plays),
      note: words.different(stats.tracks),
    },
    {
      big: words.daysOf(stats.days, stats.spanDays),
      label: words.daysWord(stats.spanDays),
      note: null,
    },
    {
      big: formatCount(current),
      label: words.inRow(current),
      note:
        longest === 0
          ? null
          : current >= longest && current > 1
            ? words.isRecord
            : words.record(longest),
    },
  ];
  return (
    <div className="mt-6 grid grid-cols-1 items-end gap-x-10 gap-y-6 @5xl:grid-cols-[minmax(0,1fr)_auto] phone:mt-4">
      <div className="min-w-0">
        <p className="font-extrabold text-[length:clamp(44px,7cqi,76px)] leading-[0.95] tracking-[-0.04em] tabular-nums [text-shadow:0_10px_50px_var(--color-haze)]">
          {heardWords(stats.heardMs, t)}
        </p>
        <p className="mt-2.5 font-bold text-[17px] text-tint/80">{words.heardIn[stats.period]}</p>
        {line && (
          <p className="mt-1 text-pretty font-semibold text-[14.5px] text-fg-muted">{line}</p>
        )}
      </div>
      <dl className="grid grid-cols-3 gap-3 phone:gap-2">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="flex min-w-0 flex-col-reverse justify-end rounded-[18px] bg-panel px-4 py-3.5 @5xl:min-w-[150px] phone:px-3 phone:py-3"
          >
            <dt className="mt-1 font-bold text-[13px] text-fg-muted leading-tight">
              {tile.label}
              {tile.note && (
                <span className="mt-0.5 block font-bold text-[12.5px] text-fg-faint">
                  {tile.note}
                </span>
              )}
            </dt>
            <dd className="font-extrabold text-[26px] leading-none phone:text-[21px] tracking-[-0.02em] tabular-nums">
              {tile.big}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A thin bar of how much, against the most in its list. */
function Amount({ share }: { share: number }) {
  return (
    <span
      aria-hidden="true"
      className="relative block h-1 overflow-hidden rounded-sm bg-tint/[0.12]"
    >
      <i
        style={{ width: `${(Math.max(0.03, Math.min(1, share)) * 100).toFixed(1)}%` }}
        className="absolute inset-y-0 left-0 rounded-sm bg-linear-to-r from-glow-1 to-glow-2"
      />
    </span>
  );
}

function Artists({ stats }: { stats: DiaryStats }) {
  const t = useT();
  const open = useOpener();
  const most = Math.max(1, ...stats.artists.map((a) => a.heardMs));
  return (
    <Card title={t.diary.stats.artists}>
      <ol className="mt-3">
        {stats.artists.map(({ user, plays, heardMs }) => (
          <li
            key={user.id}
            className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-3 py-1.5"
          >
            <button
              type="button"
              onClick={() => open.artist(user)}
              tabIndex={-1}
              aria-hidden="true"
              className="rounded-full transition-transform duration-150 hover:scale-[1.04]"
            >
              <Artwork url={user.avatarUrl} size={100} className="size-11 rounded-full" />
            </button>
            <span className="min-w-0">
              <span className="flex items-baseline gap-3">
                <button
                  type="button"
                  onClick={() => open.artist(user)}
                  className="min-w-0 truncate rounded text-left font-extrabold text-[14.5px] transition-colors hover:text-glow-1"
                >
                  {uploaderName(user)}
                </button>
                <span className="ml-auto shrink-0 font-bold text-[12.5px] text-fg-faint tabular-nums">
                  {t.diary.stats.artistFacts(t.common.plays(plays), heardWords(heardMs, t))}
                </span>
              </span>
              <span className="mt-1.5 block">
                <Amount share={heardMs / most} />
              </span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Plays the most heard in their order, from the one pressed; the one sounding pauses. */
function playTop(stats: DiaryStats, from: Track) {
  const player = usePlayer.getState();
  const now = currentTrack(player);
  if (now?.id === from.id) {
    player.toggle();
    return;
  }
  const list = stats.top.map((item) => item.track).filter(canPlay);
  const at = list.findIndex((track) => track.id === from.id);
  if (at < 0) {
    player.say(tr().diary.gone);
    return;
  }
  player.playQueue(list, at, { kind: "diary", title: tr().diary.stats.topQueue(stats.period) });
}

function TopTracks({ stats }: { stats: DiaryStats }) {
  const t = useT();
  const open = useOpener();
  const nowId = usePlayer((s) => currentTrack(s)?.id ?? null);
  const playing = usePlayer((s) => s.playing);
  return (
    <Card title={t.diary.stats.tracks}>
      <ol className="mt-2 -mx-2.5">
        {stats.top.map(({ track, plays, heardMs }, i) => {
          const now = track.id === nowId;
          const sounding = now && playing;
          const press = sounding
            ? t.diary.row.pause
            : now
              ? t.diary.row.resume
              : t.diary.row.playFrom;
          const gone = !canPlay(track);
          return (
            <li
              key={track.id}
              className="group/row relative grid h-14 grid-cols-[22px_44px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2.5 transition-colors duration-150 focus-within:bg-tint/[0.04] hover:bg-tint/[0.04]"
            >
              <button
                type="button"
                onClick={() => playTop(stats, track)}
                aria-label={press(track.title)}
                className="absolute inset-0 rounded-xl"
              />
              <span className="pointer-events-none relative text-right font-bold text-[12.5px] text-fg-faint tabular-nums">
                {i + 1}
              </span>
              <span
                className={`pointer-events-none relative size-11 ${gone ? "opacity-[0.62]" : ""}`}
              >
                <Artwork url={track.artworkUrl} size={100} className="size-11 rounded-[9px]" />
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 grid place-content-center rounded-[9px] transition-opacity duration-150 group-focus-within/row:opacity-100 group-hover/row:opacity-100 ${now ? "bg-black/55 text-glow-1 opacity-100" : "bg-black/45 text-white opacity-0"}`}
                >
                  {sounding ? (
                    <>
                      <AudioLines className="size-[18px] group-hover/row:hidden" />
                      <Pause className="hidden size-[18px] fill-current stroke-none group-hover/row:block" />
                    </>
                  ) : (
                    <PlayIcon className="size-[18px] translate-x-px fill-current stroke-none" />
                  )}
                </span>
              </span>
              <span className="pointer-events-none relative min-w-0">
                <b
                  title={track.title}
                  className={`block truncate font-extrabold text-[14.5px] leading-tight ${now ? "text-glow-1" : ""}`}
                >
                  {track.title}
                </b>
                {track.user && (
                  <button
                    type="button"
                    onClick={() => track.user && open.artist(track.user)}
                    className="pointer-events-auto mt-0.5 block max-w-full truncate rounded text-left font-semibold text-[13px] text-fg-muted transition-colors hover:text-fg"
                  >
                    {uploaderName(track.user)}
                  </button>
                )}
              </span>
              <span className="pointer-events-none relative font-bold text-[12.5px] text-fg-faint tabular-nums">
                {t.diary.stats.trackFacts(t.common.times(plays), heardWords(heardMs, t))}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/**
 * Bars of heard time from one baseline, to scale with the most: a quiet stub
 * for nothing, white for the rest, the cover's light for the ones `lit`.
 * Each bar says its value to a screen reader and on hover.
 */
function Bars({
  values,
  said,
  lit,
  height,
  gap,
}: {
  values: readonly number[];
  said: (i: number) => string;
  lit: (i: number) => boolean;
  height: number;
  gap: number;
}) {
  const most = Math.max(1, ...values);
  return (
    <ol className="flex items-end" style={{ height, gap }}>
      {values.map((ms, i) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: one bar per hour or weekday, never reordered
          key={i}
          title={said(i)}
          className="group/bar flex h-full min-w-0 flex-1 items-end"
        >
          <span className="sr-only">{said(i)}</span>
          <i
            aria-hidden="true"
            style={{
              height: ms > 0 ? `${Math.max(3, Math.round((ms / most) * height))}px` : "2px",
            }}
            className={`w-full rounded-t-[4px] rounded-b-[1px] transition-colors ${
              ms === 0
                ? "bg-tint/[0.08]"
                : lit(i)
                  ? "bg-linear-to-b from-glow-1 to-glow-2"
                  : "bg-tint/[0.26] group-hover/bar:bg-tint/50"
            }`}
          />
        </li>
      ))}
    </ol>
  );
}

const PART_ORDER: readonly PartOfDay[] = ["night", "morning", "day", "evening"];
const smallTitle = "font-bold text-[13px] text-fg-faint";

function When({ stats }: { stats: DiaryStats }) {
  const t = useT();
  const words = t.diary.stats;
  const part = mostPart(stats.hours);
  const day = mostAt(stats.weekdays);
  // Diary weekdays run from Sunday; the stats from Monday.
  const dayName = (i: number) => t.diary.weekdays[(i + 1) % 7] ?? "";
  const heard = (ms: number) => (ms > 0 ? heardWords(ms, t) : words.nothing);
  return (
    <Card title={words.when}>
      {part !== null && day !== null && (
        <p className="mt-2.5 font-extrabold text-[17px] leading-snug">
          {words.mostWhen(part, day, stats.period)}
        </p>
      )}
      <h3 className={`mt-5 mb-2.5 ${smallTitle}`}>{words.byHour}</h3>
      <Bars
        values={stats.hours}
        said={(hour) => words.hourBar(hour, heard(stats.hours[hour] ?? 0))}
        lit={(hour) => part !== null && partOfHour(hour) === part}
        height={96}
        gap={2}
      />
      {/* The axis: the hour each part starts at, and the part's name. */}
      <div aria-hidden="true" className="mt-2 grid grid-cols-4 gap-0.5">
        {PART_ORDER.map((name, i) => (
          <span
            key={name}
            className={`border-tint/[0.12] border-l pl-1.5 font-bold text-[11.5px] tabular-nums leading-tight ${name === part ? "text-fg" : "text-fg-faint"}`}
          >
            {String(i * 6).padStart(2, "0")}:00
            <span className="block">{words.parts[name]}</span>
          </span>
        ))}
      </div>
      <h3 className={`mt-6 mb-2.5 ${smallTitle}`}>{words.byWeekday}</h3>
      <Bars
        values={stats.weekdays}
        said={(i) => words.dayBar(dayName(i), heard(stats.weekdays[i] ?? 0))}
        lit={(i) => i === day}
        height={64}
        gap={8}
      />
      <div aria-hidden="true" className="mt-2 flex gap-2">
        {words.weekdaysShort.map((name, i) => (
          <span
            key={name}
            className={`flex-1 text-center font-bold text-[11.5px] ${i === day ? "text-fg" : i >= 5 ? "text-fg-muted" : "text-fg-faint"}`}
          >
            {name}
          </span>
        ))}
      </div>
      <p className="mt-4 font-semibold text-[12.5px] text-fg-faint">{words.byStart}</p>
    </Card>
  );
}

const ENDING_FILLS = {
  finished: "bg-linear-to-r from-glow-1 to-glow-2",
  skipped: "bg-tint/[0.42]",
  other: "bg-tint/[0.14]",
} as const;

function Endings({ stats }: { stats: DiaryStats }) {
  const t = useT();
  const words = t.diary.stats;
  const keys = ["finished", "skipped", "other"] as const;
  const counts = keys.map((key) => stats.endings[key]);
  const shares = percents(counts);
  return (
    <Card title={words.endings}>
      <p className="mt-2.5 font-extrabold text-[17px]">{words.finishedShare(shares[0] ?? 0)}</p>
      {/* One bar split by how plays ended, 2 px apart. */}
      <div aria-hidden="true" className="mt-3.5 flex h-2.5 gap-0.5">
        {keys.map((key, i) =>
          (counts[i] ?? 0) > 0 ? (
            <i
              key={key}
              style={{ flexGrow: counts[i] }}
              className={`basis-0 rounded-[4px] ${ENDING_FILLS[key]}`}
            />
          ) : null,
        )}
      </div>
      <ul className="mt-3.5 grid gap-1.5">
        {keys.map((key, i) => (
          <li key={key} className="flex items-center gap-2.5 font-bold text-[13px]">
            <i
              aria-hidden="true"
              className={`size-2.5 shrink-0 rounded-[3px] ${ENDING_FILLS[key]}`}
            />
            <span className="text-fg-muted">{words.ending[key]}</span>
            <span className="ml-auto text-fg-faint tabular-nums">
              {formatCount(counts[i] ?? 0)} · {words.percent(shares[i] ?? 0)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Sources({ stats }: { stats: DiaryStats }) {
  const t = useT();
  const words = t.diary.stats;
  // By heard time; a stretch with only silent plays is shared by plays instead.
  const byTime = stats.heardMs > 0;
  const values = stats.sources.map((s) => (byTime ? s.heardMs : s.plays));
  const shares = percents(values);
  const most = Math.max(1, ...values);
  return (
    <Card title={words.sources}>
      <ul className="mt-3 grid gap-2.5">
        {stats.sources.map((source, i) => (
          <li key={source.kind}>
            <span className="flex items-baseline gap-3 font-bold text-[13.5px]">
              <span className="min-w-0 truncate">{words.kind[source.kind]}</span>
              <span className="ml-auto shrink-0 text-[12.5px] text-fg-faint tabular-nums">
                {words.percent(shares[i] ?? 0)} ·{" "}
                {byTime ? heardWords(source.heardMs, t) : t.common.plays(source.plays)}
              </span>
            </span>
            <span className="mt-1.5 block">
              <Amount share={(values[i] ?? 0) / most} />
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Nothing in this period: said plainly, with the way to a longer one or to music. */
function EmptyStats({ period }: { period: StatsPeriod }) {
  const t = useT();
  const words = t.diary.stats.empty;
  const all = useDiaryStats("all");
  const selection = useSelection();
  const more = period !== "all" && (all.data?.plays ?? 0) > 0;
  return (
    <div className="mt-6 max-w-[640px] rounded-[22px] bg-panel px-7 py-[26px] phone:mt-4 phone:px-5 phone:py-5">
      <h2 className="font-extrabold text-[17px]">{words.title}</h2>
      <p className="mt-2 text-pretty text-[14.5px] text-fg-muted leading-[1.5]">
        {words.text(period)}
      </p>
      {more ? (
        <button
          type="button"
          onClick={() => useDiaryView.setState({ period: "all" })}
          className={`mt-5 ${primaryButton}`}
        >
          {words.all}
        </button>
      ) : (
        <button
          type="button"
          disabled={selection.status !== "ready"}
          onClick={() => selection.start()}
          className={`mt-5 ${primaryButton}`}
        >
          <PlayIcon className="size-5 fill-current stroke-none" aria-hidden="true" />
          {t.diary.empty.start}
        </button>
      )}
    </div>
  );
}

/** Quiet shapes in the stats' rhythm while they are counted. */
function StatsSkeleton() {
  return (
    <div aria-hidden="true" className="mt-6 animate-pulse">
      <div className="h-[72px] w-72 rounded-2xl bg-panel" />
      <div className="mt-3 h-4 w-56 rounded bg-panel" />
      <div className="mt-8 grid gap-3 @4xl:grid-cols-2">
        <div className="h-72 rounded-[22px] bg-panel" />
        <div className="h-72 rounded-[22px] bg-panel" />
      </div>
    </div>
  );
}

/** «Статистика» for the chosen period. */
export function StatsBody() {
  const period = useDiaryView((s) => s.period);
  const query = useDiaryStats(period);
  const stats = query.data;
  if (query.isPending) return <StatsSkeleton />;
  if (!stats) return <Held error={query.error} frames={<StatsSkeleton />} className="mt-6" />;
  if (stats.plays === 0 && stats.period === period) return <EmptyStats period={period} />;
  return (
    // Another period's numbers stay, dimmed, until this one's are counted.
    <div
      aria-busy={query.isPlaceholderData}
      className={`transition-opacity duration-200 ${query.isPlaceholderData ? "opacity-60" : ""}`}
    >
      <Headline stats={stats} />
      <div className="mt-8 grid items-start gap-3 @4xl:grid-cols-2 phone:mt-6">
        <div className="grid gap-3">
          {stats.artists.length > 0 && <Artists stats={stats} />}
          {stats.top.length > 0 && <TopTracks stats={stats} />}
        </div>
        <div className="grid gap-3">
          <When stats={stats} />
          <Endings stats={stats} />
          {stats.sources.length > 0 && <Sources stats={stats} />}
        </div>
      </div>
      {query.error && <Held error={query.error} rest className="mt-4" />}
    </div>
  );
}
