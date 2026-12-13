import { Globe, KeyRound, LoaderCircle, LogIn, UserRoundX } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { isAndroidApp, isMobileApp } from "@/api/app";
import { ApiError } from "@/api/invoke";
import { roomForTrafficLights } from "@/app/chrome";
import { useAndroidBack } from "@/app/history";
import { BrowserSignIn } from "@/features/session/BrowserSignIn";
import { useGuest } from "@/features/session/guest";
import { useSignInWithToken, useSignInWithWindow } from "@/features/session/useSession";
import { tr, useT } from "@/i18n";
import { dragRegion } from "@/ui/dragRegion";
import { describeError } from "@/ui/errors";
import { Logo } from "@/ui/Mark";
import { Ribbon } from "@/ui/Ribbon";

/**
 * A full-window screen in the home's world: the light, one big word, one action.
 * With `dark`, the light is grey: there is no network, or no sign-in.
 */
export function Stage({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  const t = useT();
  useAndroidBack({ pages: false });
  return (
    <div
      data-light={dark ? "out" : undefined}
      className="flex h-full flex-col pt-[var(--safe-top)]"
    >
      <header
        {...dragRegion}
        className={`flex h-[68px] shrink-0 items-center pr-7 ${roomForTrafficLights ? "pl-[94px]" : "pl-7 phone:pl-14"}`}
      >
        <Logo />
      </header>
      <main className="grain relative isolate min-h-0 flex-1 overflow-clip bg-ground">
        <Ribbon
          playing={false}
          energy={0.9}
          pace={0.7}
          loudness={null}
          className="absolute inset-x-0 top-[calc(50%-300px)] h-[440px] w-full"
        />
        {/* Scrolls instead of clipping when a small window meets the open key form. */}
        <div className="relative z-10 flex h-full flex-col overflow-y-auto px-14">
          <div className="@container my-auto w-full max-w-[1100px] py-10">{children}</div>
          <p className="shrink-0 pb-[calc(1.5rem+var(--safe-bottom))] font-bold text-[12.5px] text-fg-faint">
            {t.session.disclaimer}
          </p>
        </div>
      </main>
    </div>
  );
}

function tokenProblem(error: unknown): string {
  const { kind } = ApiError.from(error);
  if (kind === "unauthorized") return tr().session.token.refused;
  return describeError(error);
}

/** The fallback way in: a token copied from soundcloud.com by hand. */
export function TokenForm({ className }: { className: string }) {
  const t = useT();
  const words = t.session.token;
  const viaToken = useSignInWithToken();
  const [token, setToken] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (token.trim()) viaToken.mutate(token);
  };

  return (
    <form onSubmit={submit} className={className}>
      <label htmlFor="token" className="block font-bold text-[13.5px]">
        {words.label} <span className="text-fg-faint">{words.cookie}</span>
      </label>
      <div className="mt-2.5 flex gap-2">
        <input
          id="token"
          type="password"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          placeholder="2-123456-…"
          className="h-11 min-w-0 flex-1 rounded-xl bg-tint/[0.07] px-3.5 font-semibold text-fg outline-none placeholder:text-fg-faint focus-visible:outline-2 focus-visible:outline-glow-1"
        />
        <button
          type="submit"
          disabled={viaToken.isPending || !token.trim()}
          className="h-11 rounded-xl bg-pill px-4 font-extrabold text-ink transition-opacity disabled:opacity-50"
        >
          {viaToken.isPending ? words.checking : words.submit}
        </button>
      </div>
      <p className="mt-2.5 text-[12.5px] text-fg-muted leading-relaxed">
        {viaToken.isError ? tokenProblem(viaToken.error) : words.hint}
      </p>
    </form>
  );
}

/** WebKitGTK tends to get a captcha on SoundCloud's page that cannot be passed. */
const windowMeetsCaptcha =
  /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);

const secondary =
  "flex h-[var(--round)] items-center gap-2 rounded-full bg-[var(--color-smoke)] px-5 font-bold text-[15px] text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors hover:bg-[var(--color-smoke-hover)] hover:text-fg aria-expanded:bg-[var(--color-smoke-hover)] aria-expanded:text-fg";

export function SignIn({ expired }: { expired: boolean }) {
  const t = useT();
  const words = t.session;
  const viaWindow = useSignInWithWindow();
  // One of the other ways in at a time.
  const [other, setOther] = useState<"browser" | "token" | null>(null);
  const toggle = (way: "browser" | "token") => setOther((open) => (open === way ? null : way));
  const waiting = viaWindow.isPending;
  const closedWithoutSignIn = viaWindow.isSuccess && viaWindow.data === null;

  return (
    <Stage dark={expired}>
      <h1 className="whitespace-nowrap font-display font-extrabold text-[length:min(132px,15cqi)] leading-[0.92] tracking-[-0.055em] [text-shadow:0_10px_50px_var(--color-haze)]">
        Cloudify
      </h1>
      <p className="mt-[18px] max-w-[46ch] text-[17px] text-tint/80 leading-[1.45] [text-shadow:0_2px_16px_var(--color-haze)]">
        {words.pitch}
      </p>
      {expired && (
        <p className="mt-4 inline-flex w-fit max-w-full items-center gap-2.5 rounded-full bg-[var(--color-smoke-deep)] px-4 py-2 font-bold text-[14px] text-fg">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-glow-1" />
          {words.expired}
        </p>
      )}
      <div className="mt-[26px] flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => viaWindow.mutate()}
          disabled={waiting}
          className="flex h-[var(--round)] items-center gap-2.5 rounded-full bg-pill pr-[26px] pl-5 font-extrabold text-[16px] text-ink transition-transform duration-150 ease-out hover:scale-[1.03] active:scale-[0.97] disabled:cursor-default disabled:hover:scale-100"
        >
          {waiting ? (
            <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="size-5" aria-hidden="true" />
          )}
          {waiting ? words.window.waiting : words.signIn}
        </button>
        {/* A phone has no other browser whose cookies the app could read. */}
        {!isMobileApp() && (
          <button
            type="button"
            onClick={() => toggle("browser")}
            aria-expanded={other === "browser"}
            className={secondary}
          >
            <Globe className="size-[18px]" aria-hidden="true" />
            {words.viaBrowser}
          </button>
        )}
        <button
          type="button"
          onClick={() => toggle("token")}
          aria-expanded={other === "token"}
          className={secondary}
        >
          <KeyRound className="size-[18px]" aria-hidden="true" />
          {words.viaToken}
        </button>
        {/* For those who listen to their own files and what they saved (not on Android yet). */}
        {!isAndroidApp() && (
          <button
            type="button"
            onClick={() => useGuest.getState().set(true)}
            title={words.guest.hint}
            className={secondary}
          >
            <UserRoundX className="size-[18px]" aria-hidden="true" />
            {words.guest.go}
          </button>
        )}
      </div>
      <p role="status" className="mt-4 min-h-5 max-w-[60ch] font-bold text-[13.5px] text-fg-muted">
        {waiting
          ? words.window.opening
          : viaWindow.isError
            ? describeError(viaWindow.error)
            : closedWithoutSignIn
              ? windowMeetsCaptcha
                ? words.window.closedCaptcha
                : words.window.closed
              : windowMeetsCaptcha
                ? words.window.linuxCaptcha
                : ""}
      </p>
      {other === "browser" && (
        <BrowserSignIn className="mt-2 max-w-[560px] rounded-[22px] bg-panel/95 p-4" />
      )}
      {other === "token" && (
        <TokenForm className="mt-2 max-w-[560px] rounded-[22px] bg-panel/95 p-4" />
      )}
      {!isAndroidApp() && (
        <p className="mt-2 max-w-[60ch] text-[12.5px] text-fg-faint leading-relaxed">
          {words.guest.go}: {words.guest.hint}
        </p>
      )}
      <p className="mt-4 max-w-[60ch] text-[12.5px] text-fg-faint leading-relaxed">
        {words.privacy}
      </p>
    </Stage>
  );
}
