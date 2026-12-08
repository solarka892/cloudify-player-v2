import type { ReactNode } from "react";
import type { Track } from "@/api/types";
import { useOpener } from "@/features/library/nav";
import { type ShownName, useShownName } from "@/features/names/store";
import { useSearch } from "@/features/search/store";
import { useT } from "@/i18n";

/**
 * The artist under a track's title. The uploader opens their page, as every
 * name does; a re-upload's real artist is not a SoundCloud account, so it
 * searches for them instead — the search leads with the artist when
 * SoundCloud knows them — and its title says who uploaded it.
 */
export function ArtistName({
  track,
  name,
  className,
}: {
  track: Track;
  name: ShownName;
  className: string;
}) {
  const t = useT();
  const open = useOpener();
  const uploader = track.user;
  if (name.fixed && name.artist !== name.uploaded.artist) {
    return (
      <button
        type="button"
        onClick={() => useSearch.getState().run(name.artist)}
        title={t.names.find(name.artist, name.uploaded.artist)}
        className={className}
      >
        {name.artist}
      </button>
    );
  }
  if (!uploader) return null;
  // The uploader's name as shown: an own file without an artist tag reads «Свой файл».
  return (
    <button type="button" onClick={() => open.artist(uploader)} className={className}>
      {name.uploaded.artist}
    </button>
  );
}

/** The shown name for a track inside a list's loop, where a hook cannot be called. */
export function Shown({
  track,
  children,
}: {
  track: Track;
  children: (name: ShownName) => ReactNode;
}) {
  return <>{children(useShownName(track))}</>;
}
