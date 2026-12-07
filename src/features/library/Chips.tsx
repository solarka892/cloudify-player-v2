import { useLayoutEffect, useRef } from "react";
import type { Me } from "@/api/types";
import { useSavedTracks } from "@/features/downloads/store";
import { useLater } from "@/features/later/store";
import {
  SECTION_IDS,
  type SectionId,
  sectionOf,
  useLibraryNav,
  useOpenView,
} from "@/features/library/nav";
import {
  useAllAlbums,
  useAllFollowings,
  useAllLikedPlaylists,
  useAllPlaylists,
  useAllReposts,
  useLikesWithOwn,
} from "@/features/library/queries";
import { useLocalFiles } from "@/features/local/LocalFilesView";
import { useT } from "@/i18n";
import { formatCount } from "@/ui/format";

/** How much each section holds, as each list arrives. Stations and history have no count. */
export function useSectionCounts(me: Me): Partial<Record<SectionId, number | null>> {
  const likes = useLikesWithOwn();
  const own = useAllPlaylists();
  const liked = useAllLikedPlaylists();
  const albums = useAllAlbums();
  const reposts = useAllReposts();
  const followings = useAllFollowings();
  const likedAlbums = liked.items.filter((playlist) => playlist.isAlbum).length;
  const saved = useSavedTracks().length;
  const ownFiles = useLocalFiles().data?.length ?? 0;
  const later = useLater((s) => s.items.length);
  return {
    downloads: saved > 0 ? saved : null,
    files: ownFiles > 0 ? ownFiles : null,
    later: later > 0 ? later : null,
    likes: likes.complete ? likes.items.length : me.user.likesCount,
    playlists:
      own.complete && liked.complete
        ? own.items.length + liked.items.length - likedAlbums
        : me.user.playlistCount,
    albums: albums.complete && liked.complete ? albums.items.length + likedAlbums : null,
    reposts: reposts.complete ? reposts.items.length : null,
    followings: followings.complete ? followings.items.length : me.user.followingsCount,
  };
}

/** The library's sections as chips, in the home's mood-chip material; the current one is white. */
export function Chips({ me }: { me: Me }) {
  const t = useT();
  const view = useLibraryNav((s) => s.view);
  const open = useOpenView();
  const counts = useSectionCounts(me);
  const current = sectionOf(view);
  const row = useRef<HTMLElement>(null);

  // On a phone the chips are one row that scrolls sideways: the current one is brought into view.
  useLayoutEffect(() => {
    const nav = row.current;
    const chip = nav?.querySelector<HTMLElement>("[aria-current=page]");
    if (!nav || !chip || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft = chip.offsetLeft - (nav.clientWidth - chip.offsetWidth) / 2;
  }, []);

  return (
    <nav
      ref={row}
      aria-label={t.library.chips.label}
      className="relative z-10 mt-1 mb-8 flex flex-wrap gap-2 phone:-mx-4 phone:mt-0 phone:mb-5 phone:flex-nowrap phone:overflow-x-auto phone:whitespace-nowrap phone:px-4 phone:py-1 phone:scrollbar-none"
    >
      {SECTION_IDS.map((id) => {
        const count = counts[id];
        return (
          <button
            key={id}
            type="button"
            onClick={() => open({ kind: "section", section: id })}
            aria-current={view.kind === "section" && current === id ? "page" : undefined}
            className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 hover:text-fg aria-[current=page]:bg-pill aria-[current=page]:text-ink aria-[current=page]:shadow-none"
          >
            {id === "all" ? t.library.chips.all : t.library.sections[id]}
            {count != null && (
              <span className="font-bold text-[12.5px] tabular-nums opacity-55">
                {formatCount(count)}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
