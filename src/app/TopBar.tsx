import {
  ChevronLeft,
  ChevronRight,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
  SunMoon,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Me, Plan } from "@/api/types";
import { roomForTrafficLights } from "@/app/chrome";
import { type Tab, useHistory } from "@/app/history";
import { useStuckRow } from "@/app/scrollRoot";
import { AssistantButton } from "@/features/assistant/AssistantPanel";
import { InboxButtons } from "@/features/inbox/InboxButtons";
import { SETTINGS_KEYS } from "@/features/player/hotkeys";
import { Keys } from "@/features/player/KeysHelp";
import { StatusButton } from "@/features/problems/StatusButton";
import { SearchField } from "@/features/search/SearchField";
import { isGuest, useGuest } from "@/features/session/guest";
import { useSignOut } from "@/features/session/useSession";
import { THEMES, type Theme, useTheme } from "@/features/theme/theme";
import { UpdateButton } from "@/features/update/UpdateButton";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { dragRegion } from "@/ui/dragRegion";
import { Logo } from "@/ui/Mark";
import { Presence } from "@/ui/presence";

export type { Tab };

export const TABS: readonly Tab[] = ["home", "library", "files", "diary"];

const THEME_ICONS: Record<Theme, typeof Moon> = { dark: Moon, light: Sun, system: Monitor };

const choice =
  "grid h-7 min-w-7 place-items-center rounded-full px-1.5 font-extrabold text-[11.5px] text-fg-faint transition-colors hover:text-fg aria-checked:bg-pill aria-checked:text-ink";

/** «Тема»: three small rounds in one row of the account menu. */
function ThemeRow() {
  const t = useT();
  const theme = useTheme((s) => s.theme);
  return (
    <div className="flex h-10 items-center gap-2.5 px-3 font-bold text-fg-muted">
      <SunMoon className="size-[18px]" aria-hidden="true" />
      <span className="flex-1">{t.shell.theme}</span>
      {/* biome-ignore lint/a11y/useSemanticElements: a group of menu radios, not a form fieldset */}
      <div
        role="group"
        aria-label={t.shell.theme}
        className="flex gap-1 rounded-full bg-tint/[0.06] p-0.5"
      >
        {THEMES.map((id) => {
          const Icon = THEME_ICONS[id];
          return (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={theme === id}
              aria-label={t.shell.themes[id]}
              title={t.shell.themes[id]}
              onClick={() => useTheme.getState().setTheme(id)}
              className={choice}
            >
              <Icon className="size-[15px]" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

const PLANS: Record<Plan, string | null> = {
  free: null,
  go: "SoundCloud Go",
  "go-plus": "SoundCloud Go+",
  dj: "SoundCloud DJ",
  other: null,
};

/**
 * The avatar's menu, kept light: who is signed in, «Профиль» (your own page), «Настройки» (everything
 * else lives there), the theme as a quick switch, and signing out.
 */
function AccountMenu({
  me,
  onSettings,
  onProfile,
}: {
  me: Me;
  onSettings: () => void;
  onProfile: () => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const signOut = useSignOut();

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !box.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  const plan = PLANS[me.plan];
  // Without an account the menu offers the way in instead of the profile and signing out.
  const guest = isGuest(me);
  const item =
    "flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg";
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.shell.account(me.user.username)}
        className="block rounded-full"
      >
        <Artwork url={me.user.avatarUrl} size={100} eager className="size-[38px] rounded-full" />
      </button>
      <Presence show={open}>
        <div
          role="menu"
          className="drop-in absolute top-12 right-0 w-60 rounded-2xl border border-line bg-panel p-1.5 shadow-[0_18px_40px_-16px_var(--color-shadow)] phone:max-h-[calc(100dvh-var(--phone-top)-16px)] phone:overflow-y-auto"
        >
          <div className="px-3 py-2.5">
            <b className="block truncate font-extrabold text-[14.5px]">{me.user.username}</b>
            {!guest && (
              <span className="font-bold text-[12.5px] text-fg-faint">
                {plan ?? t.shell.freePlan}
              </span>
            )}
          </div>
          {guest && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                useGuest.getState().set(false);
              }}
              className={`${item} text-fg`}
            >
              <LogIn className="size-[18px]" aria-hidden="true" />
              <span className="flex-1 text-left">{t.session.guest.signIn}</span>
            </button>
          )}
          {!guest && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onProfile();
              }}
              className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg"
            >
              <UserRound className="size-[18px]" aria-hidden="true" />
              <span className="flex-1 text-left">{t.shell.profile}</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSettings();
            }}
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg"
          >
            <Settings className="size-[18px]" aria-hidden="true" />
            <span className="flex-1 text-left">{t.settings.openSettings}</span>
            {/* A phone has no keyboard to press it on. */}
            <Keys caps={SETTINGS_KEYS} small className="phone:hidden" />
          </button>
          <ThemeRow />
          {!guest && (
            <button
              type="button"
              role="menuitem"
              onClick={() => signOut.mutate()}
              disabled={signOut.isPending}
              className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg"
            >
              <LogOut className="size-[18px]" aria-hidden="true" />
              {t.shell.signOut}
            </button>
          )}
        </div>
      </Presence>
    </div>
  );
}

/** «Назад» и «Вперёд», as in a browser; Alt + ← / → and the mouse's side buttons do the same. */
function BackForward() {
  const t = useT();
  const canBack = useHistory((s) => s.past.length > 0);
  const canForward = useHistory((s) => s.future.length > 0);
  const { back, forward } = useHistory.getState();
  const round =
    "grid size-[30px] place-content-center rounded-full text-fg-muted transition-colors duration-150 hover:bg-tint/10 hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-fg-muted";
  return (
    <div className="-mr-3 flex shrink-0 gap-0.5 max-[1100px]:-mr-1 phone:hidden">
      <button
        type="button"
        onClick={back}
        disabled={!canBack}
        aria-label={t.shell.back}
        title={`${t.shell.back} (${t.shell.backKeys})`}
        className={round}
      >
        <ChevronLeft className="size-[18px]" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={forward}
        disabled={!canForward}
        aria-label={t.shell.forward}
        title={`${t.shell.forward} (${t.shell.forwardKeys})`}
        className={round}
      >
        <ChevronRight className="size-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
}

/** The top bar floats over the light; once the page scrolls under it, it grows a backing. */
export function TopBar({
  me,
  tab,
  onTab,
  onProfile,
  scrolled,
}: {
  me: Me;
  /** `null` while the search page is open: then no tab is current. */
  tab: Tab | null;
  onTab: (tab: Tab) => void;
  /** Opens your own page, the one others see on SoundCloud. */
  onProfile: () => void;
  scrolled: boolean;
}) {
  const t = useT();
  // A stuck row of actions under the bar draws the glass for both.
  const rowStuck = useStuckRow((s) => s.stuck);
  return (
    // A narrow window tightens the bar's spacing, so the inbox rounds keep their room. On a
    // phone the bar is compact and sits under the status bar: the mark, the search round and
    // the rounds at the right; the sections move to the tab bar at the bottom (`TabBar`).
    <header
      {...dragRegion}
      data-top-bar
      className={`absolute inset-x-0 top-0 z-20 flex h-[68px] items-center gap-[30px] pr-7 transition-[background-color,backdrop-filter] duration-200 max-[1100px]:gap-5 phone:h-[var(--phone-top)] phone:gap-2 phone:pt-[var(--safe-top)] phone:pr-4 phone:pl-4 ${
        roomForTrafficLights ? "pl-[94px]" : "pl-7"
      } ${scrolled && !rowStuck ? "bg-ground/80 backdrop-blur-xl" : ""}`}
    >
      <Logo onHome={() => onTab("home")} label={t.shell.tabs.home} />
      <BackForward />
      <nav
        aria-label={t.shell.sections}
        className="ml-[18px] flex gap-1 max-[1100px]:ml-0 phone:hidden"
      >
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onTab(id)}
            aria-current={id === tab ? "page" : undefined}
            className="h-[38px] shrink-0 whitespace-nowrap rounded-[19px] px-4 font-bold text-[15px] text-fg-muted transition-colors duration-150 hover:text-fg aria-[current=page]:bg-tint/10 aria-[current=page]:text-fg"
          >
            {t.shell.tabs[id]}
          </button>
        ))}
      </nav>
      <SearchField />
      <UpdateButton />
      <StatusButton />
      {/* The bell stands with the account, 8 px apart. */}
      <div className="flex shrink-0 items-center gap-2">
        <AssistantButton />
        <InboxButtons me={me} />
        <AccountMenu me={me} onSettings={() => onTab("settings")} onProfile={onProfile} />
      </div>
    </header>
  );
}
