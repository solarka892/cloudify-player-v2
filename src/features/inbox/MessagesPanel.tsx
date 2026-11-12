import { ChevronLeft, LoaderCircle } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Conversation, Message, Track, TrackOrPlaylist } from "@/api/types";
import { chatOrder, clock, runsByDay, timeOf, whenWords } from "@/features/inbox/days";
import { Cover } from "@/features/inbox/NotificationsPanel";
import {
  CloseRound,
  DropPanel,
  EmptyNote,
  Face,
  Name,
  PanelHead,
  RowShapes,
} from "@/features/inbox/parts";
import { useConversations, useThread } from "@/features/inbox/queries";
import { isUnread } from "@/features/inbox/seen";
import { useInbox } from "@/features/inbox/store";
import { useOpener } from "@/features/library/nav";
import { playInOrder } from "@/features/library/play";
import { currentTrack, usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { useLoadMore } from "@/features/search/useLoadMore";
import { canPlay } from "@/features/selection/engine";
import { stateBadge } from "@/ui/trackState";

// «Сообщения», read only: the conversations, and one of them as a thread in
// the same panel. There is no field to type in and no send button anywhere —
// SoundCloud does not let other apps send messages, so a thread ends with one
// quiet line saying where to answer instead.

export const NO_REPLY =
  "Ответить можно только на soundcloud.com — SoundCloud не даёт сторонним приложениям отправлять сообщения.";

export function MessagesPanel() {
  const [thread, setThread] = useState<Conversation | null>(null);
  /** The conversation the thread was opened from, to hand the focus back to. */
  const back = useRef<string | null>(null);
  const otherId = thread?.userId ?? null;
  // One panel for both: switching between the list and a thread does not drop it in again.
  return (
    <DropPanel label={thread ? `Переписка с ${thread.user?.username ?? "Кто-то"}` : "Сообщения"}>
      {thread && otherId !== null ? (
        <Thread
          conversation={thread}
          userId={otherId}
          onBack={() => {
            back.current = thread.id;
            setThread(null);
          }}
        />
      ) : (
        <Inbox
          focusOn={back.current}
          onOpen={(conversation) => {
            useInbox.getState().readConversation(conversation);
            setThread(conversation);
          }}
        />
      )}
    </DropPanel>
  );
}

/** What a conversation's last message says, in one line: «Ты: …», or the track it carries. */
function previewOf(message: Message | null): string {
  if (!message) return "";
  const line = message.text
    .split("\n")
    .find((part) => part.trim())
    ?.trim();
  const said =
    line ??
    (message.item
      ? `${message.item.kind === "track" ? "Трек" : message.item.isAlbum ? "Альбом" : "Плейлист"} «${message.item.title}»`
      : "");
  return message.mine && said ? `Ты: ${said}` : said;
}

function Inbox({
  focusOn,
  onOpen,
}: {
  focusOn: string | null;
  onOpen: (conversation: Conversation) => void;
}) {
  const list = useConversations();
  const readHere = useInbox((s) => s.readHere);
  const scroller = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useLoadMore(end, list, scroller, 400);

  // Back from a thread: the keyboard is where it was.
  const ready = !list.pending;
  useEffect(() => {
    if (!ready || !focusOn) return;
    scroller.current
      ?.querySelector<HTMLElement>(`[data-conversation="${CSS.escape(focusOn)}"]`)
      ?.focus();
  }, [ready, focusOn]);

  let body: ReactNode;
  if (list.pending) body = <RowShapes />;
  else if (list.items.length === 0 && list.error) {
    body = <Held error={list.error} frames={<RowShapes />} />;
  } else if (list.items.length === 0 && list.hasMore) {
    // A page that read as nothing, with more after it: those come in now.
    body = <RowShapes />;
  } else if (list.items.length === 0) {
    body = (
      <EmptyNote title="Сообщений нет">
        Когда тебе напишут на SoundCloud, переписка появится здесь. Ответить можно только на
        soundcloud.com.
      </EmptyNote>
    );
  } else {
    body = (
      <ul className="pt-1">
        {list.items.map((conversation) => (
          <ConversationRow
            key={conversation.id}
            conversation={conversation}
            unread={isUnread(conversation, readHere)}
            onOpen={() => onOpen(conversation)}
          />
        ))}
      </ul>
    );
  }

  return (
    <>
      <PanelHead title="Сообщения" />
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
        {body}
        {list.items.length > 0 && list.error ? <Held error={list.error} rest /> : null}
        {list.loadingMore && <RowShapes count={2} />}
        <div ref={end} />
      </div>
    </>
  );
}

function ConversationRow({
  conversation,
  unread,
  onOpen,
}: {
  conversation: Conversation;
  unread: boolean;
  onOpen: () => void;
}) {
  const { user, userId, lastMessage } = conversation;
  const name = user?.username ?? "Кто-то";
  const preview = previewOf(lastMessage);
  const openable = userId !== null;
  return (
    <li
      className={`group/row relative flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors duration-150 ${
        openable ? "focus-within:bg-white/[0.04] hover:bg-white/[0.04]" : ""
      }`}
    >
      {/* The whole row opens the thread; the face and the name open the person. */}
      <button
        type="button"
        data-conversation={conversation.id}
        onClick={onOpen}
        disabled={!openable}
        aria-label={`Переписка с ${name}${unread ? ", не прочитано" : ""}${preview ? `: ${preview}` : ""}`}
        title={openable ? undefined : "SoundCloud не сказал, с кем эта переписка: её не открыть"}
        className="absolute inset-0 rounded-xl outline-offset-[-2px] disabled:cursor-default"
      />
      <Face user={user} size={40} />
      <div className="pointer-events-none relative min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <Name
            user={user}
            className={`min-w-0 truncate text-[14.5px] text-fg ${unread ? "font-extrabold" : "font-bold"}`}
          />
          <span className="ml-auto shrink-0 font-bold text-[12.5px] text-fg-faint tabular-nums">
            {whenWords(conversation.updatedAt)}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <span
            className={`min-w-0 truncate text-[13px] ${
              !preview
                ? "font-semibold text-fg-faint"
                : unread
                  ? "font-bold text-fg"
                  : "font-semibold text-fg-muted"
            }`}
          >
            {preview || "Открой, чтобы прочитать"}
          </span>
          {unread && (
            <i
              role="img"
              aria-label="не прочитано"
              className="ml-auto size-2 shrink-0 rounded-full bg-glow-1"
            />
          )}
        </div>
      </div>
    </li>
  );
}

/** The tracks a thread carries, in reading order, each once. */
function tracksOf(messages: readonly Message[]): Track[] {
  const seen = new Set<number>();
  const out: Track[] = [];
  for (const { item } of messages) {
    if (item?.kind !== "track" || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

function Thread({
  conversation,
  userId,
  onBack,
}: {
  conversation: Conversation;
  /** Who it is with: what the thread is asked for by. */
  userId: number;
  onBack: () => void;
}) {
  const thread = useThread(userId);
  // The person: as the inbox named them, else as the thread's own messages do.
  const sender = thread.items.find((m) => !m.mine && m.sender)?.sender ?? null;
  const user = conversation.user ?? sender;
  const name = user?.username ?? "Кто-то";
  const ordered = useMemo(() => chatOrder(thread.items), [thread.items]);
  const runs = useMemo(() => runsByDay(ordered, (m) => m.sentAt), [ordered]);
  const tracks = useMemo(() => tracksOf(ordered), [ordered]);
  const source = useMemo(() => ({ kind: "messages", title: name }) as const, [name]);

  const backButton = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  /** The distance from the bottom to keep while older messages come in above. */
  const anchor = useRef<number | null>(null);
  const placed = useRef(false);

  useEffect(() => backButton.current?.focus({ preventScroll: true }), []);

  // Read here up to its newest message shown, which may be newer than the inbox knew.
  const newest = timeOf(ordered.at(-1)?.sentAt ?? null);
  useEffect(() => {
    if (newest !== null) useInbox.getState().readConversation(conversation, newest);
  }, [newest, conversation]);

  // Opens at the newest message; older ones arriving above leave the view where it was.
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box || ordered.length === 0) return;
    if (!placed.current) {
      box.scrollTop = box.scrollHeight;
      placed.current = true;
      anchor.current = null;
    } else if (anchor.current !== null) {
      box.scrollTop = box.scrollHeight - anchor.current;
      anchor.current = null;
    }
  }, [ordered]);

  // Scrolled up to the oldest one: the next page of older ones comes in. A
  // first page that read as nothing asks for the next one straight away.
  const load = useRef(thread.loadMore);
  load.current = thread.loadMore;
  const { hasMore, loadingMore } = thread;
  const empty = ordered.length === 0;
  useEffect(() => {
    const node = top.current;
    const root = scroller.current;
    if (!node || !root || !hasMore || loadingMore || (!empty && !placed.current)) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        anchor.current = root.scrollHeight - root.scrollTop;
        load.current();
      },
      { root, rootMargin: "300px 0px 0px 0px" },
    );
    watch.observe(node);
    return () => watch.disconnect();
  }, [hasMore, loadingMore, empty]);

  let body: ReactNode;
  if (thread.pending) body = <BubbleShapes />;
  else if (empty && thread.error) {
    body = <Held error={thread.error} frames={<BubbleShapes />} />;
  } else if (empty && hasMore) {
    body = <BubbleShapes />;
  } else if (empty) {
    body = (
      <EmptyNote title="Здесь пусто">
        SoundCloud не отдал ни одного сообщения из этой переписки.
      </EmptyNote>
    );
  } else {
    body = runs.map((run) => (
      // Keyed by its day alone: older messages of the same day join it without rebuilding it.
      <section key={run.key || "undated"} aria-label={run.title || undefined}>
        {run.title && (
          <h3 className="pt-3 pb-1.5 text-center font-bold text-[12.5px] text-fg-faint">
            {run.title}
          </h3>
        )}
        {run.items.map((message, i) => (
          <Bubble
            key={message.id}
            message={message}
            follows={run.items[i - 1]?.mine === message.mine}
            tracks={tracks}
            source={source}
          />
        ))}
      </section>
    ));
  }

  return (
    <>
      <header className="flex shrink-0 items-center gap-2.5 pt-3.5 pr-4 pb-2.5 pl-3">
        <button
          ref={backButton}
          type="button"
          onClick={onBack}
          aria-label="Назад к сообщениям"
          title="Назад к сообщениям"
          className="grid size-8 shrink-0 place-content-center rounded-full text-fg-muted transition-colors hover:bg-white/[0.08] hover:text-fg"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <Face user={user} size={32} />
        <Name user={user} className="min-w-0 truncate font-extrabold text-[15px] text-fg" />
        <span className="flex-1" />
        <CloseRound />
      </header>
      <div
        ref={scroller}
        onScroll={(event) => {
          // Moved while older ones are on their way: keep the view where it is now.
          if (anchor.current === null) return;
          const box = event.currentTarget;
          anchor.current = box.scrollHeight - box.scrollTop;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3"
      >
        {(!empty || hasMore) && (
          <div ref={top} className="grid h-7 place-content-center text-fg-faint">
            {loadingMore ? (
              <LoaderCircle
                className="size-4 motion-safe:animate-spin"
                aria-label="Загружаю раньше"
              />
            ) : (
              !hasMore &&
              !thread.error && <span className="font-bold text-[12px]">Начало переписки</span>
            )}
          </div>
        )}
        {!empty && thread.error ? <Held error={thread.error} rest /> : null}
        {body}
      </div>
      <p className="shrink-0 border-line border-t px-5 py-3 text-center font-bold text-[12.5px] text-fg-faint leading-snug">
        {NO_REPLY}
      </p>
    </>
  );
}

/** Quiet bubbles in the thread's rhythm while it is on its way. */
function BubbleShapes() {
  const widths = ["w-1/2", "w-2/3 ml-auto", "w-2/5", "w-1/2 ml-auto"];
  return (
    <div aria-hidden="true" className="flex flex-col gap-2 pt-3 motion-safe:animate-pulse">
      {widths.map((width) => (
        <span key={width} className={`h-10 rounded-[18px] bg-panel-hover ${width}`} />
      ))}
    </div>
  );
}

/**
 * One message: yours on the right, theirs on the left; a run from one side
 * sits closer. A track inside plays from here, with the thread's other tracks after it.
 */
function Bubble({
  message,
  follows,
  tracks,
  source,
}: {
  message: Message;
  /** The one before it came from the same side. */
  follows: boolean;
  tracks: readonly Track[];
  source: { readonly kind: "messages"; readonly title: string };
}) {
  const { mine, text, item } = message;
  return (
    <div
      className={`flex ${mine ? "justify-end" : "justify-start"} ${follows ? "mt-1" : "mt-2.5"}`}
    >
      <div
        className={`max-w-[85%] rounded-[18px] px-3.5 pt-2 pb-1.5 ${
          mine ? "rounded-br-md bg-white/[0.12]" : "rounded-bl-md bg-white/[0.06]"
        }`}
      >
        {text && (
          <p className="select-text whitespace-pre-wrap break-words font-semibold text-[14px] text-fg leading-[1.45]">
            {text}
          </p>
        )}
        {item && <Shared item={item} tracks={tracks} source={source} />}
        <span className="mt-0.5 block text-right font-bold text-[11.5px] text-fg-faint tabular-nums">
          {clock(message.sentAt)}
        </span>
      </div>
    </div>
  );
}

/** A track or playlist a message carries: a small row that plays it, or opens the playlist. */
function Shared({
  item,
  tracks,
  source,
}: {
  item: TrackOrPlaylist;
  tracks: readonly Track[];
  source: { readonly kind: "messages"; readonly title: string };
}) {
  const opener = useOpener();
  const track = item.kind === "track" ? item : null;
  const isCurrent = usePlayer((s) => track !== null && currentTrack(s)?.id === track.id);
  const playing = usePlayer((s) => s.playing);
  const badge = track ? stateBadge(track) : null;
  const playable = track ? canPlay(track) : true;
  const artist = item.user;

  const press = () => {
    if (item.kind === "playlist") {
      useInbox.getState().hide();
      opener.playlist(item);
    } else if (isCurrent) usePlayer.getState().toggle();
    else playInOrder(tracks, source, item);
  };
  const what =
    item.kind === "track" ? "Слушать" : `Открыть ${item.isAlbum ? "альбом" : "плейлист"}`;

  return (
    <div className="group/row relative mt-1.5 grid w-[260px] max-w-full grid-cols-[44px_minmax(0,1fr)] items-center gap-2.5 rounded-xl bg-black/25 p-1.5 pr-3 transition-colors duration-150 focus-within:bg-black/40 hover:bg-black/40">
      <button
        type="button"
        onClick={press}
        disabled={!playable}
        aria-label={`${isCurrent && playing ? "Пауза" : what}: ${item.title}${badge ? ` — ${badge}` : ""}`}
        title={playable ? undefined : (badge ?? undefined)}
        className="absolute inset-0 rounded-xl outline-offset-[-2px] disabled:cursor-default"
      />
      <Cover
        url={item.artworkUrl}
        dim={!playable}
        veil={track !== null && playable}
        sounding={isCurrent}
        playing={isCurrent && playing}
      />
      <span className="pointer-events-none relative min-w-0">
        <b
          title={item.title}
          className={`block truncate font-extrabold text-[13.5px] leading-tight ${isCurrent ? "text-glow-1" : "text-fg"}`}
        >
          {item.title}
        </b>
        {badge ? (
          <span className="mt-1 inline-block whitespace-nowrap rounded-lg bg-white/[0.07] px-2 py-1 font-extrabold text-[11px] text-fg-muted leading-none">
            {badge}
          </span>
        ) : (
          artist && (
            <Name
              user={artist}
              className="mt-0.5 block max-w-full truncate font-semibold text-[12.5px] text-fg-muted transition-colors hover:text-fg"
            />
          )
        )}
      </span>
    </div>
  );
}
