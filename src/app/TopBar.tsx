import {
  AppWindow,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  HardDrive,
  Keyboard,
  Languages,
  LogOut,
  Monitor,
  Moon,
  Sun,
  SunMoon,
  WandSparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Me, Plan } from "@/api/types";
import { roomForTrafficLights } from "@/app/chrome";
import { type Tab, useHistory } from "@/app/history";
import { CommandWell } from "@/features/command/CommandWell";
import { InboxButtons } from "@/features/inbox/InboxButtons";
import { useLinkTrap } from "@/features/links/linkTrap";
import { useNames } from "@/features/names/store";
import { Keys } from "@/features/player/KeysHelp";
import { usePanels } from "@/features/player/panels";
import { StatusButton } from "@/features/problems/StatusButton";
import { useSignOut } from "@/features/session/useSession";
import { useStorage } from "@/features/storage/StoragePanel";
import { DOCK_ICONS, hasDock, useDockIcon } from "@/features/theme/dockIcon";
import { THEMES, type Theme, useTheme } from "@/features/theme/theme";
import { useT } from "@/i18n";
import { LANGS, useLang } from "@/i18n/lang";
import { Artwork } from "@/ui/Artwork";
import { Logo } from "@/ui/Mark";
import { Presence } from "@/ui/presence";

export type { Tab };

export const TABS: readonly Tab[] = ["home", "library", "diary"];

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

/** «Иконка» (macOS only): the Dock's picture, night or day, as two small rounds. */
function IconRow() {
  const t = useT();
  const icon = useDockIcon((s) => s.icon);
  return (
    <div
      className="flex h-10 items-center gap-2.5 px-3 font-bold text-fg-muted"
      title={t.shell.iconHint}
    >
      <AppWindow className="size-[18px]" aria-hidden="true" />
      <span className="flex-1">{t.shell.icon}</span>
      {/* biome-ignore lint/a11y/useSemanticElements: a group of menu radios, not a form fieldset */}
      <div
        role="group"
        aria-label={t.shell.icon}
        className="flex gap-1 rounded-full bg-tint/[0.06] p-0.5"
      >
        {DOCK_ICONS.map((id) => (
          <button
            key={id}
            type="button"
            role="menuitemradio"
            aria-checked={icon === id}
            aria-label={t.shell.icons[id]}
            title={t.shell.icons[id]}
            onClick={() => useDockIcon.getState().setIcon(id)}
            className={choice}
          >
            <span
              aria-hidden="true"
              className={`size-[15px] rounded-[5px] shadow-[inset_0_0_0_1px_var(--color-rim)] ${
                id === "night"
                  ? "bg-[linear-gradient(135deg,#14141a,#3a2340_55%,#1b1f3a)]"
                  : "bg-[linear-gradient(135deg,#fbfaf7,#f6d9e6_55%,#dfe3fb)]"
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

/** «Язык»: each language by its own name, switched at once. */
function LanguageRow() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  return (
    <div className="flex h-10 items-center gap-2.5 px-3 font-bold text-fg-muted">
      <Languages className="size-[18px]" aria-hidden="true" />
      <span className="flex-1">{t.shell.language}</span>
      {/* biome-ignore lint/a11y/useSemanticElements: a group of menu radios, not a form fieldset */}
      <div
        role="group"
        aria-label={t.shell.language}
        className="flex gap-1 rounded-full bg-tint/[0.06] p-0.5"
      >
        {LANGS.map((one) => (
          <button
            key={one.id}
            type="button"
            role="menuitemradio"
            aria-checked={lang === one.id}
            aria-label={one.name}
            lang={one.id}
            title={one.name}
            onClick={() => useLang.getState().setLang(one.id)}
            className={choice}
          >
            {one.short}
          </button>
        ))}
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

function AccountMenu({ me }: { me: Me }) {
  const t = useT();
  const realNames = useNames((s) => s.on);
  const linkTrap = useLinkTrap((s) => s.on);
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
            <span className="font-bold text-[12.5px] text-fg-faint">
              {plan ?? t.shell.freePlan}
            </span>
          </div>
          {/* A phone has no keyboard to learn. */}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              usePanels.getState().showKeys(true);
            }}
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg phone:hidden"
          >
            <Keyboard className="size-[18px]" aria-hidden="true" />
            <span className="flex-1 text-left">{t.shell.keys}</span>
            <Keys caps={["?"]} small />
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              useStorage.getState().show(true);
            }}
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg"
          >
            <HardDrive className="size-[18px]" aria-hidden="true" />
            {t.shell.storage}
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={realNames}
            onClick={() => useNames.getState().setOn(!realNames)}
            title={t.shell.realNamesHint}
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg"
          >
            <WandSparkles className="size-[18px]" aria-hidden="true" />
            <span className="flex-1 text-left">{t.shell.realNames}</span>
            <span
              aria-hidden="true"
              className={`relative h-[18px] w-[30px] rounded-full transition-colors ${realNames ? "bg-glow-1" : "bg-tint/[0.16]"} after:absolute after:top-[2px] after:left-[2px] after:size-[14px] after:rounded-full after:bg-pill after:transition-transform ${realNames ? "after:translate-x-3" : ""}`}
            />
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={linkTrap}
            onClick={() => useLinkTrap.getState().setOn(!linkTrap)}
            title={t.shell.linkTrap.hint}
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg"
          >
            <ClipboardCheck className="size-[18px]" aria-hidden="true" />
            <span className="flex-1 text-left">{t.shell.linkTrap.label}</span>
            <span
              aria-hidden="true"
              className={`relative h-[18px] w-[30px] rounded-full transition-colors ${linkTrap ? "bg-glow-1" : "bg-tint/[0.16]"} after:absolute after:top-[2px] after:left-[2px] after:size-[14px] after:rounded-full after:bg-pill after:transition-transform ${linkTrap ? "after:translate-x-3" : ""}`}
            />
          </button>
          <ThemeRow />
          {hasDock && <IconRow />}
          <LanguageRow />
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
  scrolled,
}: {
  me: Me;
  /** `null` while the search page is open: then no tab is current. */
  tab: Tab | null;
  onTab: (tab: Tab) => void;
  scrolled: boolean;
}) {
  const t = useT();
  return (
    // A narrow window tightens the bar's spacing, so the inbox rounds keep their room. On a
    // phone the bar is compact and sits under the status bar: the mark, the search round and
    // the rounds at the right; the sections move to the tab bar at the bottom (`TabBar`).
    <header
      data-tauri-drag-region
      data-top-bar
      className={`absolute inset-x-0 top-0 z-20 flex h-[68px] items-center gap-[30px] pr-7 transition-[background-color,backdrop-filter] duration-200 max-[1100px]:gap-5 phone:h-[var(--phone-top)] phone:gap-2 phone:pt-[var(--safe-top)] phone:pr-4 phone:pl-4 ${
        roomForTrafficLights ? "pl-[94px]" : "pl-7"
      } ${scrolled ? "bg-ground/80 backdrop-blur-xl" : ""}`}
    >
      <Logo />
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
            className="h-[38px] rounded-[19px] px-4 font-bold text-[15px] text-fg-muted transition-colors duration-150 hover:text-fg aria-[current=page]:bg-tint/10 aria-[current=page]:text-fg"
          >
            {t.shell.tabs[id]}
          </button>
        ))}
      </nav>
      <CommandWell />
      <StatusButton />
      {/* The bell stands with the account, 8 px apart. */}
      <div className="flex shrink-0 items-center gap-2">
        <InboxButtons me={me} />
        <AccountMenu me={me} />
      </div>
    </header>
  );
}
