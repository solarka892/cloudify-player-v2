import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import type { Me, Playlist } from "@/api/types";
import { type SectionId, useOpenView } from "@/features/library/nav";
import { playInOrder, playlistSource } from "@/features/library/play";
import {
  useAllAlbums,
  useAllLikedPlaylists,
  useAllPlaylists,
  wholePlaylist,
} from "@/features/library/queries";
import { SortButton } from "@/features/library/SortButton";
import { foundLine, NoMatch, StageNote } from "@/features/library/Stage";
import { PLAYLIST_SORTS, sortPlaylists, useSort } from "@/features/library/sort";
import { PlaylistTile, TileGrid, TileSkeleton } from "@/features/library/Tiles";
import { useListFilter } from "@/features/library/useListFilter";
import { SectionTop, useShuffleAllLikes } from "@/features/library/views/actions";
import { withOwnTracks } from "@/features/playlists/ownFiles";
import { NewPlaylistPanel } from "@/features/playlists/PlaylistPanels";
import { Held } from "@/features/problems/Held";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { tr, useT } from "@/i18n";
import { Presence, useLast } from "@/ui/presence";

const playlistText = (playlist: Playlist) => `${playlist.title} ${playlist.user?.username ?? ""}`;

/** Plays a playlist from its first track, fetching it whole first; one at a time. */
export function usePlayPlaylist() {
  const client = useQueryClient();
  const play = useMutation({
    mutationFn: async (item: Playlist) => {
      const full = await client.fetchQuery(wholePlaylist(item));
      // Own files put in it play among its tracks.
      return { full, tracks: await withOwnTracks(client, full) };
    },
    onSuccess: ({ full, tracks }) => playInOrder(tracks, playlistSource(full)),
    onError: (error, item) => {
      const failed = tr().library.failed.playlist;
      actionFailed(
        "play-playlist",
        actionWords(failed.title, failed.what(item.title), error),
        error,
      );
    },
  });
  return {
    play: (item: Playlist) => play.mutate(item),
    busyId: play.isPending ? (play.variables?.id ?? null) : null,
    /** What tells SoundCloud's own playlists apart: they all have id 0. */
    busyUrn: play.isPending ? (play.variables?.urn ?? null) : null,
  };
}

/** Under a tile's title: the count for your own, the author (and year) for anyone else's. */
export function tileLine(playlist: Playlist, me: Me): string {
  if (playlist.user && playlist.user.id !== me.user.id) {
    const year = playlist.isAlbum && playlist.createdAt ? playlist.createdAt.slice(0, 4) : null;
    return year ? `${playlist.user.username} · ${year}` : playlist.user.username;
  }
  return tr().common.tracks(playlist.trackCount);
}

/** Playlists and albums as tiles: the tile opens, the white round plays. */
export function PlaylistGrid({
  items,
  me,
  from,
  label,
}: {
  items: readonly Playlist[];
  me: Me;
  from: SectionId;
  label: string;
}) {
  const open = useOpenView();
  const { play, busyId } = usePlayPlaylist();
  return (
    <TileGrid label={label}>
      {items.map((playlist) => (
        <PlaylistTile
          key={playlist.id}
          playlist={playlist}
          line={tileLine(playlist, me)}
          busy={busyId === playlist.id}
          onOpen={() => open({ kind: "playlist", playlist, from })}
          onPlay={() => play(playlist)}
        />
      ))}
    </TileGrid>
  );
}

function CollectionView({
  me,
  section,
  title,
  placeholder,
  empty,
  items,
  pending,
  error,
  action,
}: {
  me: Me;
  section: SectionId;
  title: string;
  placeholder: string;
  empty: string;
  items: Playlist[];
  pending: boolean;
  error: unknown;
  /** Something to do above the tiles: «Новый плейлист». */
  action?: ReactNode;
}) {
  const shuffle = useShuffleAllLikes(me);
  const start = useRef<HTMLDivElement>(null);
  const order = useSort(section, PLAYLIST_SORTS);
  const sorted = useMemo(() => sortPlaylists(items, order.sort), [items, order.sort]);
  const { query, onQuery, shown, filtering } = useListFilter(sorted, playlistText, start);

  return (
    <>
      <SectionTop
        me={me}
        shuffle={shuffle}
        query={query}
        onQuery={onQuery}
        placeholder={placeholder}
        found={foundLine(filtering, shown.length, items.length)}
        sort={<SortButton {...order} />}
      />
      <div ref={start} />
      {action && <div className="mb-6">{action}</div>}
      {error && items.length === 0 ? (
        <Held error={error} frames={<TileSkeleton />} />
      ) : pending ? (
        <TileSkeleton />
      ) : items.length === 0 ? (
        <StageNote text={empty} />
      ) : shown.length === 0 ? (
        <NoMatch query={query} />
      ) : (
        <PlaylistGrid items={shown} me={me} from={section} label={title} />
      )}
      {error && items.length > 0 ? <Held error={error} rest /> : null}
    </>
  );
}

/** «Новый плейлист»: a name and who sees it; the new playlist opens once it is made. */
function NewPlaylistButton() {
  const t = useT();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const shownAnchor = useLast(anchor);
  const open = useOpenView();
  return (
    <>
      <button
        type="button"
        onClick={(event) => setAnchor(anchor ? null : event.currentTarget)}
        aria-expanded={anchor !== null}
        className="inline-flex h-9 items-center gap-2 rounded-full bg-tint/[0.07] px-4 font-extrabold text-[13.5px] text-fg-muted transition-colors hover:bg-tint/[0.12] hover:text-fg aria-expanded:bg-tint/[0.12] aria-expanded:text-fg"
      >
        <Plus className="size-4" aria-hidden="true" />
        {t.playlists.newPlaylist.title}
      </button>
      <Presence show={anchor !== null}>
        {shownAnchor && (
          <NewPlaylistPanel
            anchor={shownAnchor}
            onClose={() => setAnchor(null)}
            onMade={(playlist) => open({ kind: "playlist", playlist, from: "playlists" })}
          />
        )}
      </Presence>
    </>
  );
}

/** «Плейлисты»: your own first, then the ones you liked. */
export function PlaylistsView({ me }: { me: Me }) {
  const t = useT();
  const own = useAllPlaylists();
  const liked = useAllLikedPlaylists();
  const likedOnly = useMemo(() => liked.items.filter((p) => !p.isAlbum), [liked.items]);
  const items = useMemo(() => [...own.items, ...likedOnly], [own.items, likedOnly]);
  return (
    <CollectionView
      me={me}
      section="playlists"
      title={t.library.sections.playlists}
      placeholder={t.library.playlists.find}
      empty={t.library.playlists.empty}
      items={items}
      pending={own.pending || liked.pending}
      error={own.error ?? liked.error}
      action={<NewPlaylistButton />}
    />
  );
}

/** «Альбомы»: your own releases and the albums you liked. */
export function AlbumsView({ me }: { me: Me }) {
  const t = useT();
  const own = useAllAlbums();
  const liked = useAllLikedPlaylists();
  const likedAlbums = useMemo(() => liked.items.filter((p) => p.isAlbum), [liked.items]);
  const items = useMemo(() => [...own.items, ...likedAlbums], [own.items, likedAlbums]);
  return (
    <CollectionView
      me={me}
      section="albums"
      title={t.library.sections.albums}
      placeholder={t.library.albums.find}
      empty={t.library.albums.empty}
      items={items}
      pending={own.pending || liked.pending}
      error={own.error ?? liked.error}
    />
  );
}
