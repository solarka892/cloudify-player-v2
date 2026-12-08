import {
  Command as CommandIcon,
  Keyboard,
  Laptop,
  type LucideIcon,
  Search,
  TriangleAlert,
  WifiOff,
} from "lucide-react";
import {
  useDeferredValue,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { wordsRows } from "@/features/ai/wordsRow";
import {
  emptyLines,
  type Lines,
  lines,
  numbered,
  type Row,
  recency,
  type Shown,
  toEntry,
  withOnline,
} from "@/features/command/find";
import { useLinkRow } from "@/features/command/link";
import { type Field, type Hit, marks } from "@/features/command/match";
import {
  MOD,
  type Nav,
  numberRow,
  searchRows,
  useCommandRows,
  useOnlineRows,
  useTrackRows,
} from "@/features/command/rows";
import { useCommand } from "@/features/command/store";
import { uploaderName } from "@/features/names/store";
import { Keys } from "@/features/player/KeysHelp";
import { usePlayer } from "@/features/player/store";
import { useConnection } from "@/features/problems/store";
import { useSearch } from "@/features/search/store";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatDuration } from "@/ui/format";
import { stillMotion } from "@/ui/motion";
import { Presence } from "@/ui/presence";

// The command line: ⌘K / Ctrl+K anywhere (or the top bar's field), one line in
// the middle of the window for everything the app can do and everything that
// is yours. It searches only what is already on this computer, so it works
// without a network; SoundCloud's own answers come last, while there is one.

/** How long the foot keeps saying why a row could not run. */
const WHY_MS = 4500;

/** The command line, mounted once by the shell; ⌘K / Ctrl+K opens and closes it from anywhere. */
export function CommandLine({ nav }: { nav: Nav }) {
  const open = useCommand((s) => s.open);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyK" || !(event.metaKey || event.ctrlKey) || event.altKey) return;
      event.preventDefault();
      const line = useCommand.getState();
      if (line.open) line.hide();
      // The search the top bar shows comes along, ready to be typed over.
      else line.show(useSearch.getState().query ?? "");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return createPortal(
    <Presence show={open}>
      <CommandSheet nav={nav} />
    </Presence>,
    document.body,
  );
}

/** Which verb the foot gives Enter: a row that plays music says «включить», as a track does. */
function verbOf(row: Row): Row["kind"] {
  if (row.track) return "track";
  if (
    row.id.startsWith("again:") ||
    row.id === "selection" ||
    row.id === "words" ||
    row.id.startsWith("mood-")
  )
    return "track";
  return row.kind;
}

function CommandSheet({ nav }: { nav: Nav }) {
  const t = useT();
  const listId = useId();
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(() => useCommand.getState().text);
  const [active, setActive] = useState(0);
  const [why, setWhy] = useState<string | null>(null);
  const offline = useConnection((s) => s.offline);
  const online = !offline;
  const ran = useCommand((s) => s.ran);
  const recentSearches = useSearch((s) => s.recent);
  const duration = usePlayer((s) => s.duration);
  const volume = usePlayer((s) => (s.muted ? 0 : s.volume));
  const hide = () => useCommand.getState().hide();

  const commands = useCommandRows(nav, online);
  const tracks = useTrackRows(online);

  // Folded once per list, not once per key press.
  const commandEntries = useMemo(() => commands.all.map(toEntry), [commands.all]);
  const trackEntries = useMemo(() => tracks.rows.map(toEntry), [tracks.rows]);
  const entries = useMemo(
    () => [...commandEntries, ...trackEntries],
    [commandEntries, trackEntries],
  );

  // Typing never waits for thousands of likes: the list follows a moment later.
  const typed = useDeferredValue(text).trim();
  const first = useMemo(
    // «подборка: что-то грустное» sets the selection by those words.
    () => [...numberRow(numbered(typed), duration, volume, t), ...wordsRows(typed, t)],
    [typed, duration, volume, t],
  );
  const local = useMemo(() => {
    if (!typed) return null;
    const now = Date.now();
    const total = Math.max(1, tracks.likedAt.size);
    return lines({
      text: typed,
      entries,
      first,
      boost: (row) => {
        let boost = recency(ran, row.id, now);
        const id = row.kind === "track" ? row.track?.id : undefined;
        if (id !== undefined) {
          const heard = tracks.heard.get(id);
          // What you hear to the end comes up sooner; a like a little, the newer the more.
          if (heard) boost += Math.min(8, 2 * Math.log2(1 + heard.finished));
          const at = tracks.likedAt.get(id);
          if (at !== undefined) boost += 2 * (1 - at / total);
        }
        return boost;
      },
    });
  }, [typed, entries, first, ran, tracks.heard, tracks.likedAt]);
  const meant = local?.layout ?? typed;
  const onlineRows = useOnlineRows(meant, online);
  // A pasted soundcloud.com link means one thing: open it.
  const linkRow = useLinkRow(typed);

  const shown: Lines = useMemo(() => {
    if (linkRow) {
      const rows = [{ row: linkRow, hits: [] }];
      return {
        groups: [{ id: "online", rows }],
        rows,
        layout: null,
        empty: false,
      };
    }
    if (local) return withOnline(local, onlineRows);
    const known = new Map<string, Row>();
    for (const row of commands.all) known.set(row.id, row);
    for (const row of tracks.rows) known.set(row.id, row);
    return emptyLines({
      recent: ran.flatMap((r) => known.get(r.id) ?? []).slice(0, 4),
      now: commands.now,
      searches: searchRows(recentSearches, t),
    });
  }, [linkRow, local, onlineRows, commands, tracks.rows, ran, recentSearches, t]);

  // The field takes the focus; what it opened with is selected, so typing replaces it.
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    field.current?.focus({ preventScroll: true });
    field.current?.select();
    return () => {
      // Focus goes back where it was.
      if (before?.isConnected && before !== document.body) before.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (!why) return;
    const timer = window.setTimeout(() => setWhy(null), WHY_MS);
    return () => window.clearTimeout(timer);
  }, [why]);

  // Rows that stay slide to their new place instead of blinking; new ones fade in.
  const places = useRef(new Map<string, number>());
  // biome-ignore lint/correctness/useExhaustiveDependencies: it measures the rows each new answer draws
  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const still = stillMotion();
    const before = places.current;
    const after = new Map<string, number>();
    for (const el of node.querySelectorAll<HTMLElement>("[data-key]")) {
      const key = el.dataset.key ?? "";
      after.set(key, el.offsetTop);
      if (still || before.size === 0) continue;
      const was = before.get(key);
      if (was === undefined) {
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 110, easing: "ease-out" });
      } else if (Math.abs(was - el.offsetTop) > 1) {
        el.animate([{ transform: `translateY(${was - el.offsetTop}px)` }, { transform: "none" }], {
          duration: 140,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
        });
      }
    }
    places.current = after;
  }, [shown]);

  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  const run = (index: number, next: boolean) => {
    const item = shown.rows[index];
    if (!item) return;
    const { row } = item;
    const reason = row.blocked ?? (offline ? row.net : undefined) ?? null;
    if (reason) {
      setActive(index);
      setWhy(reason);
      return;
    }
    row.run(next);
    // Numbers are said afresh each time; SoundCloud's rows are remembered by the search.
    if (!row.id.startsWith("number:") && !row.id.startsWith("forget-") && row.kind !== "online")
      useCommand.getState().remember(row.id);
    if (!row.keepOpen) hide();
  };

  const count = shown.rows.length;
  const scope = offline ? t.command.scope.offline : t.command.scope.online;
  // The rows can change under the pointer (a command's name follows the player): stay inside them.
  const current = Math.min(active, Math.max(0, count - 1));
  const activeRow = shown.rows[current]?.row ?? null;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a press on the dimmed window outside the line closes it, as Escape does
    <div
      className="command-scrim fixed inset-0 z-[70] bg-ground/[0.56] backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) hide();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t.command.name}
        // The field keeps the focus: nothing in the line takes it away.
        onMouseDown={(event) => {
          if (event.target !== field.current) event.preventDefault();
        }}
        // On a phone the line takes the width at the top of the screen, where the keyboard
        // leaves it in sight.
        className="command-in absolute top-[max(76px,13vh)] left-1/2 flex max-h-[calc(100vh-max(76px,13vh)-104px)] w-[min(640px,calc(100vw-64px))] -translate-x-1/2 flex-col overflow-hidden rounded-[22px] border border-line bg-panel shadow-[0_18px_40px_-16px_var(--color-shadow)] phone:top-[calc(var(--safe-top)+8px)] phone:left-2 phone:max-h-[calc(100dvh-var(--safe-top)-16px)] phone:w-[calc(100vw-16px)] phone:translate-x-0"
      >
        <div className="flex h-[60px] shrink-0 items-center gap-3.5 border-line border-b pr-4 pl-5 text-fg-muted phone:gap-3 phone:pl-4">
          <Search
            className={`size-[22px] shrink-0 transition-colors duration-150 ${text.trim() ? "text-glow-1" : ""}`}
            aria-hidden="true"
          />
          <input
            ref={field}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={count ? `${listId}-${current}` : undefined}
            aria-label={t.command.name}
            value={text}
            onChange={(event) => {
              // A new answer starts at its top.
              setText(event.target.value);
              setActive(0);
              setWhy(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                if (count)
                  setActive((i) =>
                    event.key === "ArrowDown" ? (i + 1) % count : (i - 1 + count) % count,
                  );
                setWhy(null);
              } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                run(current, event.metaKey || event.ctrlKey);
              } else if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                hide();
              } else if (event.key === "Tab") {
                // A dialog keeps the keyboard: the arrows walk the rows.
                event.preventDefault();
              }
            }}
            placeholder={t.command.placeholder}
            spellCheck={false}
            autoComplete="off"
            className="h-full min-w-0 flex-1 bg-transparent font-bold text-[17px] text-fg outline-none placeholder:text-fg-muted focus-visible:outline-none"
          />
          <Keys caps={["Esc"]} small className="phone:hidden" />
        </div>

        <div
          ref={list}
          id={listId}
          role="listbox"
          aria-label={t.command.results}
          className="relative min-h-0 flex-1 scroll-py-2 overflow-y-auto px-1.5 pt-1 pb-1.5"
        >
          {shown.layout && (
            <p className="flex items-center gap-2 px-3 pt-2.5 pb-1 font-bold text-[12.5px] text-fg-muted">
              <Keyboard className="size-[15px] shrink-0 text-glow-1" aria-hidden="true" />
              <span>
                {t.command.layout.before}
                <b className="font-extrabold text-fg">{shown.layout}</b>
                {t.command.layout.after}
              </span>
            </p>
          )}
          {count === 0 ? (
            <p className="px-3.5 py-5 text-[13.5px] text-fg-muted">
              <b className="mb-1 block font-extrabold text-[15px] text-fg">{t.command.nothing}</b>
              {t.command.nothingHint}
            </p>
          ) : (
            <>
              {shown.groups.every((g) => g.id === "online") && !shown.empty && (
                <p className="px-3 pt-3 pb-0.5 font-bold text-[13px] text-fg-muted">
                  {t.command.notYours}
                </p>
              )}
              <Groups
                shown={shown}
                listId={listId}
                active={current}
                offline={offline}
                onPoint={(i) => i !== current && setActive(i)}
                onRun={run}
              />
            </>
          )}
        </div>

        <footer
          aria-live="polite"
          className="flex h-[42px] shrink-0 items-center gap-4 border-line border-t px-4 font-bold text-[12px] text-fg-faint"
        >
          {why ? (
            <span className="flex min-w-0 items-center gap-2 text-fg">
              <TriangleAlert className="size-[15px] shrink-0 text-glow-1" aria-hidden="true" />
              <span className="truncate" title={why}>
                {why}
              </span>
            </span>
          ) : (
            <>
              <span className="flex min-w-0 items-center gap-2">
                {offline ? (
                  <WifiOff className="size-[15px] shrink-0" aria-hidden="true" />
                ) : (
                  <Laptop className="size-[15px] shrink-0" aria-hidden="true" />
                )}
                {/* Where it really looks: your own things here, and SoundCloud while there is a network. */}
                <span className="truncate" title={scope}>
                  {scope}
                </span>
              </span>
              <span className="ml-auto flex shrink-0 items-center gap-3 whitespace-nowrap phone:hidden">
                {/* The arrows speak for themselves; the room goes to where the line looks. */}
                <span title={t.command.arrows}>
                  <Keys caps={["up", "down"]} small />
                </span>
                {activeRow && <Hint caps={["Enter"]} label={t.command.verbs[verbOf(activeRow)]} />}
                {activeRow?.track && <Hint caps={[MOD, "Enter"]} label={t.command.playNext} />}
                <Hint caps={["Esc"]} label={t.command.close} />
              </span>
            </>
          )}
        </footer>
      </section>
    </div>
  );
}

function Hint({ caps, label }: { caps: readonly string[]; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Keys caps={caps} small />
      {label}
    </span>
  );
}

function Groups({
  shown,
  listId,
  active,
  offline,
  onPoint,
  onRun,
}: {
  shown: Lines;
  listId: string;
  active: number;
  offline: boolean;
  onPoint: (index: number) => void;
  onRun: (index: number, next: boolean) => void;
}) {
  const t = useT();
  let index = 0;
  return shown.groups.map((group) => (
    // biome-ignore lint/a11y/useSemanticElements: a listbox's groups are not form fields, so not a fieldset
    <div key={group.id} role="group" aria-labelledby={`${listId}-${group.id}`}>
      <div
        id={`${listId}-${group.id}`}
        className="px-3 pt-3 pb-1.5 font-extrabold text-[12.5px] text-fg-faint"
      >
        {t.command.groups[group.id]}
      </div>
      {group.rows.map((item) => {
        const i = index++;
        return (
          <RowView
            key={item.row.id}
            item={item}
            id={`${listId}-${i}`}
            selected={i === active}
            offline={offline}
            onPoint={() => onPoint(i)}
            onRun={(next) => onRun(i, next)}
          />
        );
      })}
    </div>
  ));
}

/** Matched letters in white over a line of the music's colour. */
function Marked({ text, hits, field }: { text: string; hits: readonly Hit[]; field: Field }) {
  if (hits.length === 0) return text;
  return marks(text, hits, field).map((part, i) =>
    part.hit ? (
      <mark
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one fixed text
        key={i}
        className="bg-transparent text-fg shadow-[inset_0_-2px_0_color-mix(in_srgb,var(--glow-1)_60%,transparent)]"
      >
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );
}

/** A completion: what was typed as typed, the rest brighter. */
function Completion({ output, typed }: { output: string; typed: string }) {
  if (!output.toLowerCase().startsWith(typed.toLowerCase()))
    return <b className="text-fg">{output}</b>;
  return (
    <>
      {output.slice(0, typed.length)}
      <b className="font-extrabold text-fg">{output.slice(typed.length)}</b>
    </>
  );
}

function Lead({ row }: { row: Row }) {
  if (row.track || row.art !== undefined) {
    return (
      <Artwork
        url={row.track?.artworkUrl ?? row.art ?? null}
        size={100}
        className={`size-9 shrink-0 ${row.round ? "rounded-full" : "rounded-[9px]"}`}
      />
    );
  }
  const Icon: LucideIcon = row.icon ?? CommandIcon;
  return (
    <span className="grid size-9 shrink-0 place-content-center rounded-[10px] bg-tint/[0.07] transition-colors duration-150 group-aria-selected:bg-glow-1/15 group-aria-selected:text-glow-1">
      <Icon className="size-[18px]" aria-hidden="true" />
    </span>
  );
}

function RowView({
  item,
  id,
  selected,
  offline,
  onPoint,
  onRun,
}: {
  item: Shown;
  id: string;
  selected: boolean;
  offline: boolean;
  onPoint: () => void;
  onRun: (next: boolean) => void;
}) {
  const t = useT();
  const { row, hits } = item;
  const needsNet = offline && row.net !== undefined;
  const off = needsNet || row.blocked !== undefined;
  const track = row.track;
  const line = track ? (
    <>
      <Marked text={uploaderName(track.user)} hits={hits} field="artist" />
      {row.line ? ` · ${row.line}` : ""}
    </>
  ) : (
    row.line
  );
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the field keeps the keyboard (arrows, Enter), as a combobox does
    <div
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={selected}
      aria-disabled={off || undefined}
      data-key={row.id}
      onMouseMove={onPoint}
      onClick={(event) => onRun(event.metaKey || event.ctrlKey)}
      className={`group grid cursor-default grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2.5 text-fg-muted aria-selected:bg-tint/[0.06] aria-selected:text-fg ${track ? "h-[52px]" : "h-12"}`}
    >
      <span className={off ? "opacity-55" : undefined}>
        <Lead row={row} />
      </span>
      <span className="min-w-0 leading-tight">
        <span
          className={`block truncate font-extrabold text-[14.5px] ${off ? "opacity-55" : ""}`}
          title={row.title}
        >
          {row.typed !== undefined ? (
            <Completion output={row.title} typed={row.typed} />
          ) : (
            <Marked text={row.title} hits={hits} field="title" />
          )}
        </span>
        {line && (
          <span className="mt-0.5 block truncate font-bold text-[12.5px] text-fg-faint">
            {line}
          </span>
        )}
      </span>
      <span className="flex items-center gap-2 font-bold text-[12.5px] text-fg-faint tabular-nums">
        {needsNet ? (
          <span className="inline-flex h-[22px] items-center gap-1.5 rounded-lg bg-tint/[0.07] px-2 font-extrabold text-[11px] text-fg-muted">
            <WifiOff className="size-3" aria-hidden="true" />
            {t.command.needsNet}
          </span>
        ) : track ? (
          <>
            {track.access.preview && (
              <span className="rounded-lg bg-tint/[0.07] px-2 py-1 font-extrabold text-[11px] text-fg-muted">
                {t.command.preview}
              </span>
            )}
            {formatDuration(track.durationMs)}
          </>
        ) : (
          <>
            {row.state && <span>{row.state}</span>}
            {row.keys && <Keys caps={row.keys} small className="phone:hidden" />}
          </>
        )}
      </span>
    </div>
  );
}
