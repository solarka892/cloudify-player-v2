import { useRef } from "react";
import type { Comment } from "@/api/types";
import { useOpener } from "@/features/library/nav";
import { StageNote } from "@/features/library/Stage";
import { SectionTitle } from "@/features/library/views/actions";
import { Held } from "@/features/problems/Held";
import { useLoadMore } from "@/features/search/useLoadMore";
import { useTrackComments } from "@/features/track/queries";
import { momentOf } from "@/features/track/text";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatCount, relativeDay } from "@/ui/format";

function CommentsSkeleton() {
  return (
    <ul aria-hidden="true" className="flex flex-col gap-5">
      {["a", "b", "c", "d"].map((key) => (
        <li key={key} className="flex gap-3.5">
          <span className="size-9 shrink-0 rounded-full bg-panel" />
          <span className="h-11 flex-1 rounded-xl bg-panel" />
        </li>
      ))}
    </ul>
  );
}

function Row({ comment, onPlayFrom }: { comment: Comment; onPlayFrom: (seconds: number) => void }) {
  const t = useT();
  const open = useOpener();
  const user = comment.user;
  const moment = momentOf(comment);
  const when = comment.createdAt ? relativeDay(comment.createdAt) : "";
  return (
    <li className="flex gap-3.5 py-2.5">
      {user ? (
        <button
          type="button"
          onClick={() => open.artist(user)}
          aria-label={t.track.openPerson(user.username)}
          className="shrink-0 self-start rounded-full transition-transform duration-150 hover:scale-105"
        >
          <Artwork url={user.avatarUrl} size={100} className="size-9 rounded-full" />
        </button>
      ) : (
        <span className="size-9 shrink-0 rounded-full bg-panel" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {user ? (
            <button
              type="button"
              onClick={() => open.artist(user)}
              className="max-w-full truncate font-extrabold text-[14px] underline-offset-2 hover:underline"
            >
              {user.username}
            </button>
          ) : (
            <b className="font-extrabold text-[14px]">{t.track.someone}</b>
          )}
          {moment && (
            <button
              type="button"
              onClick={() => onPlayFrom((comment.timestampMs ?? 0) / 1000)}
              title={t.track.playFrom(moment)}
              className="rounded-md bg-tint/[0.07] px-1.5 py-0.5 font-bold text-[12.5px] text-glow-1 tabular-nums transition-colors hover:bg-tint/[0.12]"
            >
              {t.track.at(moment)}
            </button>
          )}
          {when && <span className="font-bold text-[12.5px] text-fg-faint">{when}</span>}
        </div>
        <p className="mt-1 whitespace-pre-line text-[14px] text-fg-muted leading-normal [overflow-wrap:anywhere]">
          {comment.body}
        </p>
      </div>
    </li>
  );
}

/** «Комментарии»: newest first, the next ones paged in while scrolling. */
export function Comments({
  trackId,
  total,
  onPlayFrom,
}: {
  trackId: number;
  total: number | null;
  onPlayFrom: (seconds: number) => void;
}) {
  const t = useT();
  const query = useTrackComments(trackId);
  const end = useRef<HTMLDivElement>(null);
  const comments = query.data?.pages.flatMap((page) => page.items) ?? [];
  useLoadMore(end, {
    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    loadMore: () => void query.fetchNextPage(),
  });

  return (
    <section aria-labelledby="track-comments" className="mt-10">
      <SectionTitle
        id="track-comments"
        title={t.track.comments}
        count={total != null && total > 0 ? formatCount(total) : null}
      />
      {query.isError && comments.length === 0 ? (
        <Held error={query.error} frames={<CommentsSkeleton />} />
      ) : query.isPending ? (
        <CommentsSkeleton />
      ) : comments.length === 0 ? (
        <StageNote text={t.track.noComments} />
      ) : (
        <ul className="fade-in flex max-w-[860px] flex-col">
          {comments.map((comment) => (
            <Row key={comment.id} comment={comment} onPlayFrom={onPlayFrom} />
          ))}
        </ul>
      )}
      <div ref={end} />
    </section>
  );
}
