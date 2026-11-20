import {
  HardDrive,
  Keyboard,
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
import { CommandWell } from "@/features/command/CommandWell";
import { InboxButtons } from "@/features/inbox/InboxButtons";
import { useNames } from "@/features/names/store";
import { Keys } from "@/features/player/KeysHelp";
import { usePanels } from "@/features/player/panels";
import { StatusButton } from "@/features/problems/StatusButton";
import { useSignOut } from "@/features/session/useSession";
import { useStorage } from "@/features/storage/StoragePanel";
import { THEMES, type Theme, useTheme } from "@/features/theme/theme";
import { Artwork } from "@/ui/Artwork";
import { Logo } from "@/ui/Mark";

export type Tab = "home" | "library" | "diary";

const TABS: { id: Tab; label: string }[] = [
  { id: "home", label: "Главная" },
  { id: "library", label: "Библиотека" },
  { id: "diary", label: "Дневник" },
];

const THEME_ICONS: Record<Theme, typeof Moon> = { dark: Moon, light: Sun, system: Monitor };

/** «Тема»: three small rounds in one row of the account menu. */
function ThemeRow() {
  const theme = useTheme((s) => s.theme);
  return (
    <div className="flex h-10 items-center gap-2.5 px-3 font-bold text-fg-muted">
      <SunMoon className="size-[18px]" aria-hidden="true" />
      <span className="flex-1">Тема</span>
      {/* biome-ignore lint/a11y/useSemanticElements: a group of menu radios, not a form fieldset */}
      <div role="group" aria-label="Тема" className="flex gap-1 rounded-full bg-tint/[0.06] p-0.5">
        {THEMES.map((one) => {
          const Icon = THEME_ICONS[one.id];
          return (
            <button
              key={one.id}
              type="button"
              role="menuitemradio"
              aria-checked={theme === one.id}
              aria-label={one.name}
              title={one.name}
              onClick={() => useTheme.getState().setTheme(one.id)}
              className="grid size-7 place-items-center rounded-full text-fg-faint transition-colors hover:text-fg aria-checked:bg-pill aria-checked:text-ink"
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

function AccountMenu({ me }: { me: Me }) {
  const realNames = useNames((s) => s.on);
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
        aria-label={`Аккаунт ${me.user.username}`}
        className="block rounded-full"
      >
        <Artwork url={me.user.avatarUrl} size={100} eager className="size-[38px] rounded-full" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-12 right-0 w-60 rounded-2xl border border-line bg-panel p-1.5 shadow-[0_18px_40px_-16px_var(--color-shadow)]"
        >
          <div className="px-3 py-2.5">
            <b className="block truncate font-extrabold text-[14.5px]">{me.user.username}</b>
            <span className="font-bold text-[12.5px] text-fg-faint">
              {plan ?? "Бесплатный аккаунт"}
            </span>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              usePanels.getState().showKeys(true);
            }}
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg"
          >
            <Keyboard className="size-[18px]" aria-hidden="true" />
            <span className="flex-1 text-left">Горячие клавиши</span>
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
            Хранилище
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={realNames}
            onClick={() => useNames.getState().setOn(!realNames)}
            title="Перезаливы показываются с настоящим артистом и названием, без «ПРЕМЬЕРА» и «[HQ]»; на SoundCloud ничего не меняется"
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg"
          >
            <WandSparkles className="size-[18px]" aria-hidden="true" />
            <span className="flex-1 text-left">Настоящие имена</span>
            <span
              aria-hidden="true"
              className={`relative h-[18px] w-[30px] rounded-full transition-colors ${realNames ? "bg-glow-1" : "bg-tint/[0.16]"} after:absolute after:top-[2px] after:left-[2px] after:size-[14px] after:rounded-full after:bg-pill after:transition-transform ${realNames ? "after:translate-x-3" : ""}`}
            />
          </button>
          <ThemeRow />
          <button
            type="button"
            role="menuitem"
            onClick={() => signOut.mutate()}
            disabled={signOut.isPending}
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg"
          >
            <LogOut className="size-[18px]" aria-hidden="true" />
            Выйти из аккаунта
          </button>
        </div>
      )}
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
  return (
    // A narrow window tightens the bar's spacing, so the inbox rounds keep their room.
    <header
      data-tauri-drag-region
      className={`absolute inset-x-0 top-0 z-20 flex h-[68px] items-center gap-[30px] pr-7 transition-[background-color,backdrop-filter] duration-200 max-[1100px]:gap-5 ${
        roomForTrafficLights ? "pl-[94px]" : "pl-7"
      } ${scrolled ? "bg-ground/80 backdrop-blur-xl" : ""}`}
    >
      <Logo />
      <nav aria-label="Разделы" className="ml-[18px] flex gap-1 max-[1100px]:ml-0">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onTab(item.id)}
            aria-current={item.id === tab ? "page" : undefined}
            className="h-[38px] rounded-[19px] px-4 font-bold text-[15px] text-fg-muted transition-colors duration-150 hover:text-fg aria-[current=page]:bg-tint/10 aria-[current=page]:text-fg"
          >
            {item.label}
          </button>
        ))}
      </nav>
      <CommandWell />
      <StatusButton />
      {/* The bell and the speech bubble stand with the account, 8 px apart. */}
      <div className="flex shrink-0 items-center gap-2">
        <InboxButtons me={me} />
        <AccountMenu me={me} />
      </div>
    </header>
  );
}
