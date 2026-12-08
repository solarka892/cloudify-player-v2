import { AudioLines, Pause, Play } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import type { Notification, Playlist, Track } from "@/api/types";
import { agoWords, byDay, groupTitle } from "@/features/inbox/days";
import {
  DropPanel,
  EmptyNote,
  Face,
  Name,
  PanelHead,
  RowShapes,
  useOpenPerson,
} from "@/features/inbox/parts";
import { useNotifications } from "@/features/inbox/queries";
import { isNewer, newestOf } from "@/features/inbox/seen";
import { useInbox } from "@/features/inbox/store";
import { said, sentence } from "@/features/inbox/words";
import { useOpener } from "@/features/library/nav";
import { playInOrder } from "@/features/library/play";
import { currentTrack, usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { useLoadMore } from "@/features/search/useLoadMore";
import { canPlay } from "@/features/selection/engine";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { stateBadge } from "@/ui/trackState";

// «Уведомления»: who liked, reposted, commented on or followed, and who you
// follow posted something — newest first, by day, each saying what it was
// about. A track plays from the row (the notifications' tracks become the
// queue), a playlist or a person opens.

const SOURCE = { kind: "notifications" } as const;

/** The tracks the notifications are about, in the panel's order, each once. */
function tracksOf(notifications: readonly Notification[]): Track[] {
  const seen = new Set<number>();
  const out: Track[] = [];
  for (const { item } of notifications) {
    if (item?.kind !== "track" || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

export function NotificationsPanel() {
  const t = useT();
  const list = useNotifications();
  const seenBefore = useInbox((s) => s.seenBefore);
  const scroller = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useLoadMore(end, list, scroller, 400);

  const groups = useMemo(() => byDay(list.items, (n) => n.createdAt), [list.items]);
  const tracks = useMemo(() => tracksOf(groups.flatMap((group) => group.items)), [groups]);

  // Whatever shows while the panel is open has been seen.
  useEffect(() => {
    useInbox.getState().sawNotifications(newestOf(list.items, (n) => n.createdAt));
  }, [list.items]);

  let body: ReactNode;
  if (list.pending) body = <RowShapes />;
  else if (list.items.length === 0 && list.error) {
    body = <Held error={list.error} frames={<RowShapes />} />;
  } else if (list.items.length === 0 && list.hasMore) {
    // A page that read as nothing, with more after it: those come in now.
    body = <RowShapes />;
  } else if (list.items.length === 0) {
    body = <EmptyNote title={t.inbox.quiet}>{t.inbox.quietText}</EmptyNote>;
  } else {
    body = groups.map((group) => (
      <section key={group.key || "undated"} aria-label={groupTitle(group.key)}>
        <h3 className="px-2.5 pt-3 pb-1 font-bold text-[12.5px] text-fg-faint">
          {groupTitle(group.key)}
        </h3>
        <ul>
          {group.items.map((notification) => (
            <NotificationRow
              key={notification.id}
              notification={notification}
              // The very first look marks nothing: everything would be new.
              fresh={seenBefore !== null && isNewer(notification.createdAt, seenBefore)}
              tracks={tracks}
            />
          ))}
        </ul>
      </section>
    ));
  }

  return (
    <DropPanel label={t.inbox.notifications}>
      <PanelHead title={t.inbox.notifications} />
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
        {body}
        {list.items.length > 0 && list.error ? <Held error={list.error} rest /> : null}
        {list.loadingMore && <RowShapes count={2} />}
        <div ref={end} />
      </div>
    </DropPanel>
  );
}

/** What pressing the row does: play its track, open its playlist or its person. */
interface RowAction {
  /** Said after the sentence: «слушать», «открыть плейлист». */
  verb: string;
  run: () => void;
  /** Why it cannot, said before anyone presses. */
  blocked?: string | undefined;
}

function NotificationRow({
  notification,
  fresh,
  tracks,
}: {
  notification: Notification;
  /** Came after the last look at the panel. */
  fresh: boolean;
  tracks: readonly Track[];
}) {
  const t = useT();
  const { user, item } = notification;
  const { did, title, comment } = said(notification);
  const opener = useOpener();
  const openPerson = useOpenPerson();
  const track = item?.kind === "track" ? item : null;
  const playlist = item?.kind === "playlist" ? item : null;
  const isCurrent = usePlayer((s) => track !== null && currentTrack(s)?.id === track.id);
  const playing = usePlayer((s) => s.playing);
  const badge = track ? stateBadge(track) : null;
  const playable = track ? canPlay(track) : false;

  let action: RowAction | null = null;
  if (track) {
    action = {
      verb: isCurrent && playing ? t.inbox.act.pause : t.inbox.act.play,
      run: () => {
        if (isCurrent) usePlayer.getState().toggle();
        else playInOrder(tracks, SOURCE, track);
      },
      blocked: playable ? undefined : (badge ?? t.inbox.act.cantPlay),
    };
  } else if (playlist) {
    const opened: Playlist = playlist;
    action = {
      verb: t.inbox.act.open(opened.isAlbum),
      run: () => {
        useInbox.getState().hide();
        opener.playlist(opened);
      },
    };
  } else if (user) {
    action = { verb: t.inbox.act.openPage, run: () => openPerson(user) };
  }

  return (
    <li
      className={`group/row relative grid grid-cols-[40px_minmax(0,1fr)_44px] items-start gap-3 rounded-xl px-2.5 py-2.5 transition-colors duration-150 ${
        action && !action.blocked ? "focus-within:bg-tint/[0.04] hover:bg-tint/[0.04]" : ""
      }`}
    >
      {/* The whole row answers; the face and the name sit above it and open the person. */}
      {action && (
        <button
          type="button"
          onClick={action.run}
          disabled={action.blocked !== undefined}
          aria-label={t.inbox.actLabel(sentence(notification), action.blocked ?? action.verb)}
          title={action.blocked}
          className="absolute inset-0 rounded-xl outline-offset-[-2px] disabled:cursor-default"
        />
      )}
      <Face user={user} size={40} />
      <div className="pointer-events-none relative min-w-0">
        <p className="line-clamp-3 text-[14px] leading-[1.4]">
          <Name user={user} className="font-extrabold text-fg" />{" "}
          <span className="font-semibold text-fg-muted">{did}</span>
          {title && (
            <>
              {" "}
              <span className={`font-bold ${isCurrent ? "text-glow-1" : "text-fg"}`}>
                {t.inbox.quote(title)}
              </span>
            </>
          )}
          {comment && <span className="font-semibold text-fg-muted">:</span>}
        </p>
        {comment && (
          <p className="mt-1.5 line-clamp-3 w-fit max-w-full whitespace-pre-line break-words rounded-xl bg-tint/[0.05] px-3 py-2 font-semibold text-[13.5px] text-fg leading-snug">
            {comment}
          </p>
        )}
        <span className="mt-1 flex items-center gap-1.5 font-bold text-[12.5px] text-fg-faint tabular-nums">
          {fresh && (
            <i
              role="img"
              aria-label={t.inbox.fresh}
              className="size-1.5 shrink-0 rounded-full bg-glow-1"
            />
          )}
          {agoWords(notification.createdAt)}
          {badge && (
            <span className="whitespace-nowrap rounded-lg bg-tint/[0.07] px-2 py-1 font-extrabold text-[11px] text-fg-muted leading-none">
              {badge}
            </span>
          )}
        </span>
      </div>
      {item ? (
        <Cover
          url={item.artworkUrl}
          dim={track !== null && !playable}
          veil={track !== null && playable}
          sounding={isCurrent}
          playing={isCurrent && playing}
        />
      ) : (
        <span />
      )}
    </li>
  );
}

/**
 * The thing's small cover: a track's takes the play veil on hover or focus,
 * the one sounding shows its sound (and pause on hover), one that cannot play
 * is dimmed.
 */
export function Cover({
  url,
  dim,
  veil,
  sounding,
  playing,
}: {
  url: string | null;
  dim: boolean;
  veil: boolean;
  sounding: boolean;
  playing: boolean;
}) {
  return (
    <span className={`pointer-events-none relative size-11 ${dim ? "opacity-40" : ""}`}>
      <Artwork url={url} size={100} className="size-11 rounded-[9px]" />
      {veil && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 grid place-content-center rounded-[9px] transition-opacity duration-150 group-focus-within/row:opacity-100 group-hover/row:opacity-100 ${
            sounding ? "bg-black/55 text-glow-1 opacity-100" : "bg-black/45 text-white opacity-0"
          }`}
        >
          {sounding && playing ? (
            <>
              <AudioLines className="size-[18px] group-hover/row:hidden" />
              <Pause className="hidden size-[18px] fill-current stroke-none group-hover/row:block" />
            </>
          ) : (
            <Play className="size-[18px] translate-x-px fill-current stroke-none" />
          )}
        </span>
      )}
    </span>
  );
}
