import { X } from "lucide-react";
import type { ReactNode } from "react";
import type { User } from "@/api/types";
import { useInbox } from "@/features/inbox/store";
import { useOpener } from "@/features/library/nav";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { phoneDrop } from "@/ui/phone";

// The notifications panel's pieces: the panel itself, in «Что не так»'s
// material and place, its head, a person's face and name (both open their
// page), quiet loading rows and the empty note.

/** A panel dropping from the top bar where «Что не так» does; its list scrolls inside it. */
export function DropPanel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section
      role="dialog"
      aria-label={label}
      className={`drop-in fixed top-[62px] right-[22px] z-40 flex max-h-[calc(100vh-190px)] w-[min(460px,calc(100vw-44px))] flex-col overflow-hidden rounded-[22px] border border-line bg-panel shadow-[0_18px_40px_-16px_var(--color-shadow)] ${phoneDrop}`}
    >
      {children}
    </section>
  );
}

/** Closes the panel; the keyboard goes back to the round it came from. */
export function CloseRound() {
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => {
        const { open, hide } = useInbox.getState();
        hide();
        document.querySelector<HTMLElement>(`[data-inbox-round="${open}"]`)?.focus();
      }}
      aria-label={t.common.close}
      className="grid size-8 shrink-0 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg"
    >
      <X className="size-[18px]" aria-hidden="true" />
    </button>
  );
}

/** The panel's name in Section type, and its ×. */
export function PanelHead({ title }: { title: string }) {
  return (
    <header className="flex shrink-0 items-center gap-2.5 pt-[18px] pr-4 pb-1.5 pl-5">
      <h2 className="flex-1 font-bold font-display text-[19px] leading-none tracking-[-0.02em]">
        {title}
      </h2>
      <CloseRound />
    </header>
  );
}

/** Opens a person's page, and steps the panel aside so the page shows. */
export function useOpenPerson(): (user: User) => void {
  const opener = useOpener();
  return (user) => {
    useInbox.getState().hide();
    opener.artist(user);
  };
}

/**
 * A person's round face. It opens their page (The Every Name Opens Rule);
 * without anyone to open it is a quiet round.
 */
export function Face({ user, size }: { user: User | null; size: 32 | 40 }) {
  const t = useT();
  const openPerson = useOpenPerson();
  const box = size === 40 ? "size-10" : "size-8";
  if (!user) return <Artwork url={null} size={100} className={`${box} shrink-0 rounded-full`} />;
  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={() => openPerson(user)}
      aria-label={t.inbox.openPage(user.username)}
      className={`pointer-events-auto relative shrink-0 rounded-full transition-transform duration-150 hover:scale-[1.04] ${box}`}
    >
      <Artwork url={user.avatarUrl} size={100} className={`${box} rounded-full`} />
    </button>
  );
}

/** A person's name that opens their page; «Кто-то» when the entry names nobody. */
export function Name({ user, className = "" }: { user: User | null; className?: string }) {
  const t = useT();
  const openPerson = useOpenPerson();
  if (!user) return <span className={className}>{t.inbox.someone}</span>;
  return (
    <button
      type="button"
      onClick={() => openPerson(user)}
      className={`pointer-events-auto rounded text-left underline-offset-2 hover:underline ${className}`}
    >
      {user.username}
    </button>
  );
}

/** Quiet rows in the panel's rhythm while the list is on its way. */
export function RowShapes({ count = 5 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="motion-safe:animate-pulse">
      {Array.from({ length: count }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: shapes with nothing to tell them apart
        <div key={i} className="flex items-center gap-3 px-2.5 py-2.5">
          <span className="size-10 shrink-0 rounded-full bg-panel-hover" />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="h-3 w-3/4 rounded bg-panel-hover" />
            <span className="h-2.5 w-1/4 rounded bg-panel-hover" />
          </span>
          <span className="size-11 shrink-0 rounded-[9px] bg-panel-hover" />
        </div>
      ))}
    </div>
  );
}

/** An empty list says why it is empty and what will show up. */
export function EmptyNote({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="px-3 pt-2 pb-5 leading-normal">
      <b className="block font-extrabold text-[15px]">{title}</b>
      <p className="mt-1.5 text-pretty font-semibold text-[13.5px] text-fg-muted">{children}</p>
    </div>
  );
}
