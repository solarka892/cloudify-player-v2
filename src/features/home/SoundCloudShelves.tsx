import { useState } from "react";
import type { Playlist, Selection } from "@/api/types";
import { useSelections } from "@/features/home/queries";
import { rowTitle, shelfLine } from "@/features/home/selections";
import { useOpener } from "@/features/library/nav";
import { RowSkeleton, Shelf, TileRow } from "@/features/library/Rows";
import { PlaylistTile } from "@/features/library/Tiles";
import { usePlayPlaylist } from "@/features/library/views/CollectionViews";
import { Held } from "@/features/problems/Held";
import { useT } from "@/i18n";
import { formatCount } from "@/ui/format";

/**
 * SoundCloud's own rows under your music — «Кураторские подборки», «Тренды по
 * жанрам» and the rest, in SoundCloud's order. Each is one shelf of playlist
 * tiles, as many as fit; its title unfolds the whole row in place, since these
 * rows have no page of their own. A tile opens its playlist, its round plays it.
 */
export function SoundCloudShelves() {
  const rows = useSelections();
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(() => new Set());

  if (rows.isError) return <Held error={rows.error} frames={<ShelvesSkeleton />} />;
  if (rows.isPending) return <ShelvesSkeleton />;

  const fold = (id: string) =>
    setUnfolded((was) => {
      const now = new Set(was);
      if (!now.delete(id)) now.add(id);
      return now;
    });
  return rows.data.map((row, i) => (
    <SoundCloudShelf
      key={row.id}
      id={`soundcloud-shelf-${i}`}
      row={row}
      unfolded={unfolded.has(row.id)}
      onFold={() => fold(row.id)}
    />
  ));
}

function SoundCloudShelf({
  id,
  row,
  unfolded,
  onFold,
}: {
  id: string;
  row: Selection;
  unfolded: boolean;
  onFold: () => void;
}) {
  const t = useT();
  const open = useOpener();
  const { play, busyUrn } = usePlayPlaylist();
  const title = rowTitle(row, t);
  const tile = (playlist: Playlist) => (
    <PlaylistTile
      // SoundCloud's own playlists have no id: the URN tells every tile apart.
      key={playlist.urn}
      playlist={playlist}
      line={shelfLine(playlist, t)}
      busy={busyUrn === playlist.urn}
      onOpen={() => open.playlist(playlist)}
      onPlay={() => play(playlist)}
    />
  );
  return (
    <Shelf
      id={id}
      title={title}
      count={formatCount(row.playlists.length)}
      onOpen={onFold}
      unfolded={unfolded}
    >
      <TileRow items={row.playlists} label={title} all={unfolded} render={tile} />
    </Shelf>
  );
}

/** Two shelves' worth of quiet shapes while SoundCloud's rows load. */
export function ShelvesSkeleton() {
  return (
    <div aria-hidden="true">
      {["a", "b"].map((key) => (
        <div key={key} className="mb-10">
          <span className="mb-[18px] block h-[19px] w-60 rounded-md bg-panel" />
          <RowSkeleton />
        </div>
      ))}
    </div>
  );
}
