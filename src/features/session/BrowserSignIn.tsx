import { Ban, Globe, LoaderCircle, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/invoke";
import { openDiskAccessSettings, stopBrowserSignIn } from "@/api/session";
import type { BrowserId, BrowserState, BrowserWay } from "@/api/types";
import { useSignInWays, useSignInWithBrowser } from "@/features/session/useSession";
import { describeError } from "@/ui/errors";

const NAMES: Record<BrowserId, string> = {
  firefox: "Firefox",
  librewolf: "LibreWolf",
  waterfox: "Waterfox",
  zen: "Zen",
  floorp: "Floorp",
  safari: "Safari",
  chrome: "Google Chrome",
  yandex: "Яндекс Браузер",
  edge: "Microsoft Edge",
  brave: "Brave",
  arc: "Arc",
  opera: "Opera",
  vivaldi: "Vivaldi",
  chromium: "Chromium",
};

/** What each state means, said before anything is tried. */
const STATE_LINE: Record<BrowserState, string> = {
  ready: "Можно войти",
  "needs-access": "macOS прячет его файлы — нужен полный доступ к диску",
  "never-opened": "Ни разу не открывался — открой его хотя бы раз",
  encrypted: "Не выйдет: он шифрует вход, его не прочитать",
};

const STATE_ICON: Record<BrowserState, typeof Globe> = {
  ready: Globe,
  "needs-access": LockKeyhole,
  "never-opened": Globe,
  encrypted: Ban,
};

const pill =
  "inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 font-extrabold text-[13.5px] transition-colors disabled:cursor-default disabled:opacity-45";

/** Words for a refused sign-in through a browser, in this panel's terms. */
function problemOf(error: unknown): string {
  const { kind, message } = ApiError.from(error);
  if (kind !== "app") return describeError(error);
  if (message.includes("Full Disk Access"))
    return "macOS не пустил Cloudify к файлам браузера. Дай ему полный доступ к диску — кнопка выше.";
  if (message.includes("did not open"))
    return "Браузер не открылся. Попробуй ещё раз или войди другим способом.";
  return message;
}

/**
 * Sign-in through the person's own browser: each browser on this computer,
 * with what it can do said up front; «Войти» opens soundcloud.com in it (or
 * signs in at once when it is signed in there already) and waits.
 */
export function BrowserSignIn({ className }: { className: string }) {
  const ways = useSignInWays(true);
  const viaBrowser = useSignInWithBrowser();
  const waitingFor = viaBrowser.isPending ? viaBrowser.variables : null;
  const [stopped, setStopped] = useState(false);
  const { refetch } = ways;

  // Back from System Settings, the list says what changed.
  useEffect(() => {
    const again = () => void refetch();
    window.addEventListener("focus", again);
    return () => window.removeEventListener("focus", again);
  }, [refetch]);

  // A wait nobody can see any more is called off.
  useEffect(() => () => void stopBrowserSignIn().catch(() => {}), []);

  const start = (id: BrowserId) => {
    setStopped(false);
    viaBrowser.mutate(id, {
      // A refusal can mean the access was taken away: look again.
      onError: () => void refetch(),
    });
  };
  const stop = () => {
    setStopped(true);
    void stopBrowserSignIn().catch(() => {});
  };

  const browsers = ways.data?.browsers ?? [];
  const guarded = browsers.some((b) => b.state === "needs-access");
  const note = viaBrowser.isError
    ? problemOf(viaBrowser.error)
    : viaBrowser.isSuccess && viaBrowser.data === null && !stopped
      ? "За десять минут вход так и не появился. Можно попробовать ещё раз."
      : null;

  return (
    <section aria-labelledby="browser-title" className={className}>
      <h2 id="browser-title" className="font-bold text-[13.5px]">
        Через браузер
      </h2>
      <p className="mt-1.5 max-w-[60ch] text-[12.5px] text-fg-muted leading-relaxed">
        Cloudify откроет soundcloud.com в браузере. Войди там как обычно — вход заберётся сам. Если
        ты там уже вошёл, всё случится сразу.
      </p>

      {ways.isPending ? (
        <p className="mt-3 flex items-center gap-2 font-bold text-[13px] text-fg-muted">
          <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
          Смотрю, какие браузеры есть…
        </p>
      ) : ways.isError ? (
        <p className="mt-3 font-bold text-[13px] text-fg-muted">{describeError(ways.error)}</p>
      ) : browsers.length === 0 ? (
        <p className="mt-3 max-w-[60ch] font-bold text-[13px] text-fg-muted">
          Браузера, из которого можно войти, тут нет. Подойдёт Firefox — или войди через окно
          SoundCloud.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-1">
          {browsers.map((browser) => (
            <Row
              key={browser.id}
              browser={browser}
              waiting={waitingFor === browser.id}
              busy={waitingFor !== null}
              onStart={() => start(browser.id)}
              onStop={stop}
            />
          ))}
        </ul>
      )}

      {guarded && (
        <p className="mt-3 max-w-[60ch] text-[12.5px] text-fg-faint leading-relaxed">
          «Полный доступ к диску» — в Системных настройках, в разделе «Конфиденциальность и
          безопасность». Включи там Cloudify и вернись сюда; если не помогло, перезапусти его.
          {import.meta.env.DEV &&
            " Пока Cloudify запущен из терминала, доступ нужен самому терминалу."}
        </p>
      )}

      {note && (
        <p role="status" className="mt-3 max-w-[60ch] font-bold text-[13px] text-fg-muted">
          {note}
        </p>
      )}
    </section>
  );
}

function Row({
  browser,
  waiting,
  busy,
  onStart,
  onStop,
}: {
  browser: BrowserWay;
  waiting: boolean;
  busy: boolean;
  onStart: () => void;
  onStop: () => void;
}) {
  const name = NAMES[browser.id];
  const usable = browser.state === "ready" || browser.state === "needs-access";
  const Icon = waiting ? LoaderCircle : STATE_ICON[browser.state];

  return (
    <li className="flex min-h-[52px] items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-white/[0.04]">
      <span
        aria-hidden="true"
        className={`grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.07] ${usable ? "text-fg" : "text-fg-faint"}`}
      >
        <Icon className={`size-4 ${waiting ? "motion-safe:animate-spin" : ""}`} />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate font-extrabold text-[14.5px] ${usable ? "text-fg" : "text-fg-muted"}`}
        >
          {name}
        </span>
        <span
          role={waiting ? "status" : undefined}
          className={`block text-[12.5px] leading-snug ${browser.state === "ready" || waiting ? "text-fg-muted" : "text-fg-faint"}`}
        >
          {waiting ? `Жду вход в ${name}…` : STATE_LINE[browser.state]}
        </span>
      </span>
      {waiting ? (
        <button
          type="button"
          onClick={onStop}
          className={`${pill} bg-white/10 text-fg hover:bg-white/[0.16]`}
        >
          Отмена
        </button>
      ) : browser.state === "ready" ? (
        <button
          type="button"
          onClick={onStart}
          disabled={busy}
          aria-label={`Войти через ${name}`}
          className={`${pill} bg-white text-ink`}
        >
          Войти
        </button>
      ) : browser.state === "needs-access" ? (
        <button
          type="button"
          onClick={() => void openDiskAccessSettings().catch(() => {})}
          className={`${pill} bg-white/10 text-fg hover:bg-white/[0.16]`}
        >
          Открыть настройки
        </button>
      ) : null}
    </li>
  );
}
