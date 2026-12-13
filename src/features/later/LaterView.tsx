import { useMemo, useRef } from "react";
import type { Me } from "@/api/types";
import { useLater } from "@/features/later/store";
import { CoverWall } from "@/features/library/CoverWall";
import { playInOrder, playShuffled, trackText } from "@/features/library/play";
import { SortButton } from "@/features/library/SortButton";
import { foundLine, NoMatch, StageNote } from "@/features/library/Stage";
import { byDate, TRACK_SORTS, useSort, useSortedTracks } from "@/features/library/sort";
import { useListFilter } from "@/features/library/useListFilter";
import { SectionTitle, SectionTop } from "@/features/library/views/actions";
import type { QueueSource } from "@/features/player/store";
import { useT } from "@/i18n";
import { formatCount } from "@/ui/format";

/** «Слушать позже»: what you put aside, newest first, as a wall of covers. */
export function LaterView({ me }: { me: Me }) {
  const t = useT();
  const words = t.later;
  const items = useLater((s) => s.items);
  const tracks = useMemo(() => items.map((item) => item.track), [items]);
  const addedAt = useMemo(
    () => new Map(items.map((item) => [item.track.id, new Date(item.addedAt).toISOString()])),
    [items],
  );
  const start = useRef<HTMLDivElement>(null);
  const order = useSort("later", TRACK_SORTS);
  const sorted = useSortedTracks(tracks, order.sort);
  const { query, onQuery, shown, filtering } = useListFilter(sorted, trackText, start);
  // The player says «из «Слушать позже»».
  const source: QueueSource = { kind: "playlist", title: words.title };

  return (
    <>
      <SectionTop
        me={me}
        shuffle={{
          label: filtering ? t.library.shuffle.found : words.shuffle,
          run: () => playShuffled(shown, source),
          disabled: shown.length === 0,
        }}
        download={{ tracks: shown, what: t.library.playlist.from(words.title), ready: true }}
        query={query}
        onQuery={onQuery}
        placeholder={words.find}
        found={foundLine(filtering, shown.length, tracks.length)}
        sort={<SortButton {...order} />}
      />
      <div ref={start} />
      <section aria-labelledby="later-wall">
        <SectionTitle
          id="later-wall"
          title={words.title}
          count={tracks.length > 0 ? formatCount(tracks.length) : null}
        />
        {tracks.length === 0 ? (
          <StageNote text={words.empty} />
        ) : shown.length === 0 ? (
          <NoMatch query={query} />
        ) : (
          <CoverWall
            tracks={[...shown]}
            label={words.title}
            source={source}
            onPlay={(track) => playInOrder([...shown], source, track)}
            dateOf={byDate(order.sort) ? (track) => addedAt.get(track.id) ?? null : undefined}
          />
        )}
      </section>
    </>
  );
}
