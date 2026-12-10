import {
  Check,
  ChevronDown,
  Copy,
  Globe,
  KeyRound,
  LoaderCircle,
  LogIn,
  RotateCcw,
  RotateCw,
  Timer,
  TriangleAlert,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { isMobileApp } from "@/api/app";
import { usePlayer } from "@/features/player/store";
import {
  type Group,
  grouped,
  isActive,
  type Problem,
  useConnection,
  useProblems,
} from "@/features/problems/store";
import { detailsOf, reportOf } from "@/features/problems/words";
import { BrowserSignIn } from "@/features/session/BrowserSignIn";
import { TokenForm } from "@/features/session/SignIn";
import { useSignInWithWindow } from "@/features/session/useSession";
import { locale, useT } from "@/i18n";
import { useCloseOnBack } from "@/ui/backStack";
import { describeError } from "@/ui/errors";
import { phoneDrop } from "@/ui/phone";
import { Presence } from "@/ui/presence";

// «Одно место»: whatever goes wrong gathers in one button in the top bar. It is
// there only while something is wrong, says what in a few words, and opens
// «Что не так»: each problem with why, what can be done and what SoundCloud
// answered. An expired sign-in turns it white and opens a sheet that asks again.

/** «Сеть вернулась» shows this long after the network is back. */
const BACK_MS = 3500;

const clock = (at: number) =>
  new Date(at).toLocaleTimeString(locale(), {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/** Seconds left until SoundCloud's wait is over. */
function useSecondsLeft(until: number | undefined): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (until === undefined) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until]);
  return until === undefined ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
}

export function Countdown({ until }: { until: number }) {
  return <b className="font-extrabold text-fg tabular-nums">{useSecondsLeft(until)}</b>;
}

const quietButton =
  "inline-flex h-8 shrink-0 items-center gap-[7px] whitespace-nowrap rounded-full bg-tint/10 px-[13px] font-bold text-[13.5px] text-fg transition-colors hover:bg-tint/[0.16] [&_svg]:size-4";
const otherWay =
  "inline-flex items-center gap-2 font-bold text-[13px] text-fg-faint transition-colors hover:text-fg aria-expanded:text-fg";

const moreButton =
  "inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 font-extrabold text-[13.5px] text-fg-muted transition-colors hover:text-fg [&_svg]:size-4 [&_svg]:transition-transform aria-expanded:[&_svg]:rotate-180";

/** What SoundCloud answered, and a way to hand it over in a bug report. */
function Details({ problem }: { problem: Problem }) {
  const t = useT();
  const words = t.problems.details;
  const details = detailsOf(problem.error, problem.kind === "crash", problem.stack);
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(reportOf(problem.title, problem.at, details)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  const rows: [string, string][] = [
    [words.answer, details.answer],
    ...(details.asked ? ([[words.asked, details.asked]] as [string, string][]) : []),
    [
      words.when,
      `${clock(problem.at)}${problem.resolvedAt ? ` · ${t.problems.status.resolvedAt(clock(problem.resolvedAt))}` : ""}`,
    ],
  ];
  return (
    <div className="mt-3 rounded-xl bg-tint/[0.04] px-3.5 pt-3 pb-3.5">
      <dl className="grid gap-[9px] font-bold text-[13px] leading-[1.45]">
        {rows.map(([name, value]) => (
          <div key={name} className="grid grid-cols-[124px_minmax(0,1fr)] gap-3.5">
            <dt className="text-fg-faint">{name}</dt>
            <dd className="min-w-0 break-words text-fg">{value}</dd>
          </div>
        ))}
        <div className="grid grid-cols-[124px_minmax(0,1fr)] gap-3.5">
          <dt className="text-fg-faint">{words.responseText}</dt>
          <dd className="min-w-0">
            <code className="block max-h-28 overflow-auto whitespace-pre-wrap break-words rounded-[10px] bg-tint/5 px-[11px] py-[9px] font-mono font-semibold text-[12px] text-fg-muted leading-normal">
              {details.message}
            </code>
          </dd>
        </div>
      </dl>
      <button type="button" onClick={copy} className={`${quietButton} mt-3 bg-tint/[0.08]`}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {copied ? t.problems.status.copied : t.problems.status.copy}
      </button>
    </div>
  );
}

function ProblemCard({
  group,
  open,
  onToggle,
  hot,
}: {
  group: Group;
  open: boolean;
  onToggle: () => void;
  hot: boolean;
}) {
  const t = useT();
  const words = t.problems.status;
  const problem = group.lead;
  const ask = useConnection((s) => s.ask);
  const resolve = useProblems((s) => s.resolve);
  const past = !isActive(problem);
  const actions = [];
  if (!past) {
    if (problem.waitUntil !== undefined) {
      actions.push(
        <span
          key="wait"
          className="inline-flex h-8 items-center gap-[7px] whitespace-nowrap rounded-full bg-tint/[0.06] px-[13px] font-extrabold text-[13px] text-fg-muted [&_svg]:size-[15px]"
        >
          <Timer aria-hidden="true" />
          {words.retryIn.before} <Countdown until={problem.waitUntil} /> {words.retryIn.after}
        </span>,
      );
    }
    if (group.retry) {
      actions.push(
        <button key="retry" type="button" onClick={group.retry} className={quietButton}>
          <RotateCw aria-hidden="true" />
          {t.common.retry}
        </button>,
      );
    }
    if (problem.restart) {
      actions.push(
        <button key="restart" type="button" onClick={problem.restart} className={quietButton}>
          <RotateCcw aria-hidden="true" />
          {words.restart}
        </button>,
      );
    }
    if (problem.kind === "session") {
      actions.push(
        <button key="sign-in" type="button" onClick={() => ask(true)} className={quietButton}>
          <LogIn aria-hidden="true" />
          {words.signInAgain}
        </button>,
      );
    }
    // Something that did not happen has nothing left to wait for: it is read and put away.
    if (problem.kind === "action") {
      actions.push(
        <button
          key="seen"
          type="button"
          onClick={() => {
            for (const id of group.ids) resolve(id);
          }}
          className={quietButton}
        >
          <Check aria-hidden="true" />
          {words.gotIt}
        </button>,
      );
    }
  }
  return (
    <article
      id={`problem-${problem.id}`}
      className={`rounded-2xl ${past ? "py-2.5" : "py-3.5"} pr-3.5 pl-4 ${hot ? "bg-tint/[0.04]" : ""}`}
    >
      <b
        className={`block font-extrabold leading-[1.3] ${past ? "text-[14px] text-fg-muted" : "text-[15px]"}`}
      >
        {problem.title}
      </b>
      {!past && (
        <p className="mt-1 text-pretty font-semibold text-[13.5px] text-fg-muted leading-normal">
          {problem.text}
        </p>
      )}
      <div className={`flex flex-wrap items-center gap-1.5 ${past ? "mt-1.5" : "mt-3"}`}>
        {actions}
        <button type="button" onClick={onToggle} aria-expanded={open} className={moreButton}>
          {words.details}
          <ChevronDown aria-hidden="true" />
        </button>
        <span className="ml-auto font-bold text-[12.5px] text-fg-faint tabular-nums">
          {past && problem.resolvedAt
            ? words.resolvedAt(clock(problem.resolvedAt))
            : clock(problem.at)}
        </span>
      </div>
      {open && <Details problem={problem} />}
    </article>
  );
}

function ProblemsPanel() {
  const t = useT();
  const words = t.problems.status;
  const list = useProblems((s) => s.list);
  const focus = useProblems((s) => s.focus);
  const hide = useProblems((s) => s.hide);
  const now = grouped(list.filter(isActive));
  const past = grouped(list.filter((p) => !isActive(p)));
  // A part of the page asks for its own problem, which may be read as part of a group.
  const focused = focus ? (now.find((g) => g.ids.includes(focus))?.lead.id ?? focus) : null;
  const [opened, setOpened] = useState<ReadonlySet<string>>(
    () => new Set(focused ? [focused] : []),
  );

  useEffect(() => {
    if (!focused) return;
    setOpened((was) => new Set([...was, focused]));
    document.getElementById(`problem-${focused}`)?.scrollIntoView({ block: "nearest" });
  }, [focused]);

  const toggle = (id: string) =>
    setOpened((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const card = (group: Group) => (
    <ProblemCard
      key={group.lead.id}
      group={group}
      open={opened.has(group.lead.id)}
      onToggle={() => toggle(group.lead.id)}
      hot={group.lead.id === focused}
    />
  );

  return (
    <section
      aria-label={words.title}
      className={`drop-in fixed top-[62px] right-[22px] z-40 max-h-[calc(100vh-190px)] w-[min(440px,calc(100vw-44px))] overflow-y-auto overscroll-contain rounded-[22px] border border-line bg-panel p-2 shadow-[0_18px_40px_-16px_var(--color-shadow)] ${phoneDrop}`}
    >
      <header className="flex items-center gap-2.5 pt-2.5 pr-2 pb-1.5 pl-3">
        <h2 className="flex-1 font-bold font-display text-[19px] tracking-[-0.02em]">
          {words.title}
        </h2>
        <button
          type="button"
          onClick={hide}
          aria-label={t.common.close}
          className="grid size-8 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg"
        >
          <X className="size-[18px]" aria-hidden="true" />
        </button>
      </header>
      {now.length > 0 ? (
        now.map(card)
      ) : (
        <p className="px-4 pt-2 pb-4 font-semibold text-[13.5px] text-fg-muted leading-normal">
          {words.allGood}
        </p>
      )}
      {past.length > 0 && (
        <>
          <h3 className="mx-4 mt-3.5 mb-1.5 font-bold text-[12.5px] text-fg-faint">{words.past}</h3>
          {past.map(card)}
        </>
      )}
    </section>
  );
}

/** «Вход устарел»: the window stays as it is; signing in again brings everything back. */
function ExpiredSheet() {
  const t = useT();
  const ask = useConnection((s) => s.ask);
  const problem = useProblems((s) => s.list.find((p) => p.id === "session" && isActive(p)));
  const viaWindow = useSignInWithWindow();
  const [more, setMore] = useState(false);
  // One of the other ways in at a time.
  const [other, setOther] = useState<"browser" | "token" | null>(null);
  const waiting = viaWindow.isPending;
  const note = waiting
    ? t.session.window.opening
    : viaWindow.isError
      ? describeError(viaWindow.error)
      : viaWindow.isSuccess && viaWindow.data === null
        ? t.session.window.closed
        : null;

  return (
    <section
      role="alertdialog"
      aria-labelledby="expired-title"
      className={`drop-in fixed top-[62px] right-[22px] z-40 max-h-[calc(100vh-190px)] w-[min(460px,calc(100vw-44px))] overflow-y-auto rounded-[22px] border border-line bg-panel px-[22px] pt-[22px] pb-5 shadow-[0_18px_40px_-16px_var(--color-shadow)] ${phoneDrop}`}
    >
      <h2
        id="expired-title"
        className="font-display font-extrabold text-[30px] leading-none tracking-[-0.045em]"
      >
        {t.problems.expired.title}
      </h2>
      <p className="mt-2.5 text-pretty font-semibold text-[14px] text-fg-muted leading-normal">
        {t.problems.expired.text}
      </p>
      <div className="mt-[18px] flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => viaWindow.mutate()}
          disabled={waiting}
          className="flex h-[46px] items-center gap-2.5 rounded-full bg-pill pr-[22px] pl-[18px] font-extrabold text-[15px] text-ink transition-transform duration-150 ease-out hover:scale-[1.03] active:scale-[0.97] disabled:cursor-default disabled:hover:scale-100"
        >
          {waiting ? (
            <LoaderCircle className="size-[18px] motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="size-[18px]" aria-hidden="true" />
          )}
          {waiting ? t.session.window.waiting : t.problems.status.signInAgain}
        </button>
        <button type="button" onClick={() => ask(false)} className={moreButton}>
          {t.problems.status.later}
        </button>
        {problem && (
          <button
            type="button"
            onClick={() => setMore((open) => !open)}
            aria-expanded={more}
            className={moreButton}
          >
            {t.problems.status.details}
            <ChevronDown aria-hidden="true" />
          </button>
        )}
      </div>
      {note && (
        <p role="status" className="mt-3 font-bold text-[13px] text-fg-muted">
          {note}
        </p>
      )}
      {more && problem && <Details problem={problem} />}
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {!isMobileApp() && (
          <button
            type="button"
            onClick={() => setOther((open) => (open === "browser" ? null : "browser"))}
            aria-expanded={other === "browser"}
            className={otherWay}
          >
            <Globe className="size-4" aria-hidden="true" />
            {t.session.viaBrowser}
          </button>
        )}
        <button
          type="button"
          onClick={() => setOther((open) => (open === "token" ? null : "token"))}
          aria-expanded={other === "token"}
          className={otherWay}
        >
          <KeyRound className="size-4" aria-hidden="true" />
          {t.session.viaToken}
        </button>
      </div>
      {other === "browser" && <BrowserSignIn className="mt-2.5 rounded-2xl bg-tint/[0.04] p-3.5" />}
      {other === "token" && <TokenForm className="mt-2.5 rounded-2xl bg-tint/[0.04] p-3.5" />}
    </section>
  );
}

/** The one place for what is wrong, beside the account in the top bar. */
export function StatusButton() {
  const t = useT();
  const list = useProblems((s) => s.list);
  const open = useProblems((s) => s.open);
  const pings = useProblems((s) => s.pings);
  const show = useProblems((s) => s.show);
  const hide = useProblems((s) => s.hide);
  const offline = useConnection((s) => s.offline);
  const backAt = useConnection((s) => s.backAt);
  const expired = useConnection((s) => s.expired);
  const asking = useConnection((s) => s.asking);
  const ask = useConnection((s) => s.ask);
  const box = useRef<HTMLDivElement>(null);
  const [, redraw] = useState(0);

  const now = grouped(list.filter(isActive));
  const back = !offline && backAt !== null && Date.now() - backAt < BACK_MS;

  // «Сеть вернулась» goes away by itself.
  useEffect(() => {
    if (!back || backAt === null) return;
    const timer = setTimeout(() => redraw((n) => n + 1), backAt + BACK_MS - Date.now() + 50);
    return () => clearTimeout(timer);
  }, [back, backAt]);

  // A press that failed (a like, a track that would not play) is said over the player too,
  // where the eyes are, with the way to the details: the round alone is easy to miss.
  useEffect(() => {
    if (pings === 0) return;
    const latest = useProblems.getState().list.find((p) => p.kind === "action" && isActive(p));
    if (!latest) return;
    usePlayer
      .getState()
      .say(
        latest.title,
        { label: t.problems.status.details, run: () => show(latest.id) },
        latest.short,
      );
  }, [pings, show, t]);

  useCloseOnBack(open || asking, () => {
    hide();
    ask(false);
  });

  // A click elsewhere or Escape closes the list and the sheet.
  useEffect(() => {
    if (!open && !asking) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      const away =
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !box.current?.contains(event.target as Node);
      if (!away) return;
      hide();
      ask(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open, asking, hide, ask]);

  // The sign and the words. In a narrow window the words shorten first, and at
  // 1100 px and less only the sign stays (the words are in its title and the
  // panel), so the top bar's rounds are never pushed off its end.
  let sign: ReactNode = null;
  let words = "";
  if (expired) {
    sign = <LogIn aria-hidden="true" className="size-[17px] shrink-0" />;
    words = t.problems.status.signInAgain;
  } else if (offline) {
    sign = (
      <i
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full bg-fg-faint motion-safe:animate-pulse"
      />
    );
    words = t.problems.noConnection;
  } else if (now.length === 0 && back) {
    sign = <i aria-hidden="true" className="size-2 shrink-0 rounded-full bg-glow-1" />;
    words = t.problems.status.back;
  } else if (now.length > 0) {
    const first = now[0];
    sign = <TriangleAlert aria-hidden="true" className="size-[17px] shrink-0 text-warn" />;
    words = now.length === 1 && first ? first.lead.short : t.problems.status.count(now.length);
  }
  // Something is wrong now (not the network, not the sign-in): the round takes the warning colour.
  const failing = !expired && !offline && now.length > 0;
  const label: ReactNode = sign ? (
    <>
      {sign}
      <span className="min-w-0 truncate max-[1100px]:sr-only">{words}</span>
    </>
  ) : null;

  const toggle = () => {
    if (expired) {
      hide();
      ask(!asking);
    } else if (open) hide();
    else show();
  };

  return (
    // On a phone the round's room opens and closes smoothly, so the search beside it slides
    // aside rather than jumping; with nothing to say it takes no room at all.
    <div
      ref={box}
      className={`relative min-w-[38px] shrink phone:transition-[width,min-width,margin] phone:duration-300 phone:ease-[cubic-bezier(0.2,0.8,0.2,1)] ${label ? "phone:w-[38px]" : "phone:-ml-2 phone:w-0 phone:min-w-0"}`}
    >
      {label && (
        <button
          key={pings}
          type="button"
          onClick={toggle}
          aria-expanded={expired ? asking : open}
          aria-haspopup="dialog"
          title={words}
          className={`flex h-[38px] max-w-full items-center gap-[9px] whitespace-nowrap rounded-full pr-[15px] pl-3 font-extrabold text-[13.5px] transition-colors duration-150 max-[1100px]:w-[38px] max-[1100px]:justify-center max-[1100px]:px-0 ${
            expired
              ? "bg-pill text-ink"
              : failing
                ? "bg-warn/15 text-warn hover:bg-warn/25 aria-expanded:bg-warn/25"
                : "bg-tint/[0.08] text-fg hover:bg-tint/[0.13] aria-expanded:bg-tint/[0.16]"
          } ${pings > 0 ? "status-ping" : "status-in"}`}
        >
          {label}
        </button>
      )}
      <Presence show={open && !expired}>
        <ProblemsPanel />
      </Presence>
      <Presence show={expired && asking}>
        <ExpiredSheet />
      </Presence>
    </div>
  );
}
