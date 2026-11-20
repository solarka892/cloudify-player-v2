import { type InfiniteData, type QueryClient, useQueryClient } from "@tanstack/react-query";
import { Bell, type LucideIcon, MessageCircle } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import type { Conversation, Me, Notification, Page } from "@/api/types";
import { MessagesPanel } from "@/features/inbox/MessagesPanel";
import { NotificationsPanel } from "@/features/inbox/NotificationsPanel";
import {
  useLatestConversations,
  useNewestNotifications,
  useUnreadCount,
} from "@/features/inbox/queries";
import { messagesDot, newestOf, saysUnread } from "@/features/inbox/seen";
import { type InboxPanel, useInbox } from "@/features/inbox/store";
import { Part } from "@/features/problems/Part";
import { useT } from "@/i18n";
import { Presence } from "@/ui/presence";

// Two rounds in the top bar, before the account: «Уведомления» and «Сообщения».
// Each drops its panel where «Что не так» drops, one panel there at a time. A
// small dot in the music's colour says there is something not yet looked at.

/** The newest time in the first page a panel keeps of its list, in ms. */
function newestKept<T>(
  client: QueryClient,
  key: readonly unknown[],
  at: (item: T) => string | null,
): number | null {
  const data = client.getQueryData<InfiniteData<Page<T>>>(key);
  return newestOf(data?.pages[0]?.items ?? [], at);
}

/**
 * A round and its panel, as one box: a press anywhere else or Escape closes
 * the panel, and the keyboard goes back to the round if it was inside.
 */
function InboxRound({
  panel,
  label,
  Icon,
  dot,
  onOpen,
  children,
}: {
  panel: InboxPanel;
  label: string;
  Icon: LucideIcon;
  dot: boolean;
  /** Before the panel shows. */
  onOpen: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const open = useInbox((s) => s.open === panel);
  const box = useRef<HTMLDivElement>(null);
  const round = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) useInbox.getState().hide();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const inside = box.current?.contains(document.activeElement) ?? false;
      useInbox.getState().hide();
      if (inside) round.current?.focus();
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative shrink-0">
      <button
        ref={round}
        type="button"
        data-inbox-round={panel}
        onClick={() => {
          if (!open) onOpen();
          useInbox.getState().toggle(panel);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={dot ? t.inbox.hasNew(label) : label}
        title={label}
        className="relative grid size-[38px] place-content-center rounded-full bg-tint/[0.08] text-fg transition-colors duration-150 hover:bg-tint/[0.13] aria-expanded:bg-tint/[0.16]"
      >
        <Icon className="size-[18px]" aria-hidden="true" />
        {dot && (
          <i
            aria-hidden="true"
            className="status-in absolute top-[7px] right-[7px] size-2 rounded-full bg-glow-1"
          />
        )}
      </button>
      <Presence show={open}>{children}</Presence>
    </div>
  );
}

function NotificationsRound() {
  const t = useT();
  const client = useQueryClient();
  const newest = useNewestNotifications();
  const seenAt = useInbox((s) => s.seenAt);
  const open = useInbox((s) => s.open === "notifications");
  const latest = newestOf(newest.data?.items ?? [], (n) => n.createdAt);
  const dot = !open && latest !== null && (seenAt === null || latest > seenAt);
  return (
    <InboxRound
      panel="notifications"
      label={t.inbox.notifications}
      Icon={Bell}
      dot={dot}
      onOpen={() => {
        // The dot promised something the kept list does not have yet: ask afresh.
        const key = ["inbox", "notifications"];
        const kept = newestKept<Notification>(client, key, (n) => n.createdAt);
        if (latest !== null && kept !== null && latest > kept) {
          void client.resetQueries({ queryKey: key, exact: true });
        }
      }}
    >
      <NotificationsPanel />
    </InboxRound>
  );
}

function MessagesRound() {
  const t = useT();
  const client = useQueryClient();
  const latest = useLatestConversations();
  const readHere = useInbox((s) => s.readHere);
  const seenCount = useInbox((s) => s.seenCount);
  const items = latest.data?.items;
  // SoundCloud's own count stands in only while the conversations say nothing about being read.
  const count = useUnreadCount(latest.isSuccess && !saysUnread(items));
  const unread = count.data;
  useEffect(() => {
    if (unread !== undefined) useInbox.getState().noteCount(unread);
  }, [unread]);
  const dot = messagesDot(items, readHere, unread, seenCount);
  return (
    <InboxRound
      panel="messages"
      label={t.inbox.messages}
      Icon={MessageCircle}
      dot={dot}
      onOpen={() => {
        useInbox.getState().noteCount(unread ?? null, true);
        const key = ["inbox", "conversations"];
        const kept = newestKept<Conversation>(client, key, (c) => c.updatedAt);
        const polled = newestOf(items ?? [], (c) => c.updatedAt);
        if (polled !== null && kept !== null && polled > kept) {
          void client.resetQueries({ queryKey: key, exact: true });
        }
        // And the dot follows what the panel will show.
        void client.invalidateQueries({ queryKey: ["inbox", "latest-conversations"] });
      }}
    >
      <MessagesPanel />
    </InboxRound>
  );
}

/** The bell and the speech bubble, for the signed-in account. */
export function InboxButtons({ me }: { me: Me }) {
  const t = useT();
  const userId = me.user.id;
  useLayoutEffect(() => useInbox.getState().attach(userId), [userId]);
  // Gone with the shell (signed out): nothing stays open for the next time.
  useEffect(() => () => useInbox.getState().hide(), []);
  return (
    <>
      <Part name={{ name: t.inbox.notifications, form: "pl" }} frames={null}>
        <NotificationsRound />
      </Part>
      <Part name={{ name: t.inbox.messages, form: "pl" }} frames={null}>
        <MessagesRound />
      </Part>
    </>
  );
}
