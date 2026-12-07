import { useMutation } from "@tanstack/react-query";
import { useMemo, useRef } from "react";
import { artistStation } from "@/api/player";
import type { Me, Track, User } from "@/api/types";
import { useOpenView } from "@/features/library/nav";
import { playInOrder } from "@/features/library/play";
import { useAllFollowings, useAllLikes } from "@/features/library/queries";
import { SortButton } from "@/features/library/SortButton";
import { foundLine, NoMatch, StageNote } from "@/features/library/Stage";
import { PEOPLE_SORTS, sortPeople, useSort } from "@/features/library/sort";
import { PersonTile, StationTile, TileGrid, TileSkeleton } from "@/features/library/Tiles";
import { useListFilter } from "@/features/library/useListFilter";
import { SectionTitle, SectionTop, useShuffleAllLikes } from "@/features/library/views/actions";
import { Held } from "@/features/problems/Held";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { tr, useT } from "@/i18n";

const userText = (user: User) => `${user.username} ${user.fullName ?? ""}`;
const artistText = (entry: { user: User }) => entry.user.username;

function followersLine(user: User): string {
  const n = user.followersCount;
  return n == null ? "" : tr().common.followers(n);
}

/** Plays an artist's radio; one at a time, with the reason when SoundCloud says no. */
export function useArtistRadio() {
  const radio = useMutation({
    mutationFn: (user: User) => artistStation(user.id),
    onSuccess: (tracks, user) => playInOrder(tracks, { kind: "station", title: user.username }),
    onError: (error, user) => {
      const failed = tr().library.failed.artistRadio;
      actionFailed(
        "artist-radio",
        actionWords(failed.title, failed.what(user.username), error),
        error,
      );
    },
  });
  return {
    play: (user: User) => radio.mutate(user),
    busyId: radio.isPending ? (radio.variables?.id ?? null) : null,
  };
}

/** «Подписки»: the people you follow; each opens their popular tracks and radio. */
export function FollowingsView({ me }: { me: Me }) {
  const t = useT();
  const followings = useAllFollowings();
  const open = useOpenView();
  const shuffle = useShuffleAllLikes(me);
  const start = useRef<HTMLDivElement>(null);
  const order = useSort("followings", PEOPLE_SORTS);
  const sorted = useMemo(
    () => sortPeople(followings.items, order.sort),
    [followings.items, order.sort],
  );
  const { query, onQuery, shown, filtering } = useListFilter(sorted, userText, start);
  const total = followings.items.length;

  return (
    <>
      <SectionTop
        me={me}
        shuffle={shuffle}
        query={query}
        onQuery={onQuery}
        placeholder={t.library.followings.find}
        found={foundLine(filtering, shown.length, total)}
        sort={<SortButton {...order} />}
      />
      <div ref={start} />
      {followings.error && total === 0 ? (
        <Held error={followings.error} frames={<TileSkeleton round />} />
      ) : followings.pending ? (
        <TileSkeleton round />
      ) : total === 0 ? (
        <StageNote text={t.library.followings.empty} />
      ) : shown.length === 0 ? (
        <NoMatch query={query} />
      ) : (
        <TileGrid label={t.library.sections.followings}>
          {shown.map((user) => (
            <PersonTile
              key={user.id}
              user={user}
              line={followersLine(user)}
              onOpen={() => open({ kind: "artist", user, from: "followings" })}
            />
          ))}
        </TileGrid>
      )}
    </>
  );
}

/** The artists you like most, by how many of their tracks sit in your likes. */
export function topArtists(
  tracks: readonly Track[],
  limit: number,
): { user: User; count: number }[] {
  const byArtist = new Map<number, { user: User; count: number }>();
  for (const track of tracks) {
    if (!track.user) continue;
    const entry = byArtist.get(track.user.id);
    if (entry) entry.count += 1;
    else byArtist.set(track.user.id, { user: track.user, count: 1 });
  }
  return [...byArtist.values()]
    .filter((entry) => entry.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** «Станции»: radio from the artists that fill your likes the most. Pressing one plays it. */
export function StationsView({ me }: { me: Me }) {
  const t = useT();
  const words = t.library.stations;
  const likes = useAllLikes();
  const radio = useArtistRadio();
  const shuffle = useShuffleAllLikes(me);
  const artists = useMemo(
    () =>
      topArtists(
        likes.items.map((like) => like.track),
        24,
      ),
    [likes.items],
  );
  const start = useRef<HTMLDivElement>(null);
  const { query, onQuery, shown, filtering } = useListFilter(artists, artistText, start);

  return (
    <>
      <SectionTop
        me={me}
        shuffle={shuffle}
        query={query}
        onQuery={onQuery}
        placeholder={words.find}
        found={foundLine(filtering, shown.length, artists.length)}
      />
      <div ref={start} />
      <SectionTitle id="stations-title" title={likes.complete ? words.title : words.gathering} />
      {likes.error && likes.items.length === 0 ? (
        <Held error={likes.error} frames={<TileSkeleton />} />
      ) : likes.pending ? (
        <TileSkeleton />
      ) : artists.length === 0 ? (
        <StageNote text={words.empty} />
      ) : shown.length === 0 ? (
        <NoMatch query={query} />
      ) : (
        <TileGrid label={t.library.sections.stations}>
          {shown.map(({ user, count }) => (
            <StationTile
              key={user.id}
              user={user}
              line={words.line(count)}
              busy={radio.busyId === user.id}
              onPlay={() => radio.play(user)}
            />
          ))}
        </TileGrid>
      )}
    </>
  );
}
