import { useMemo, useRef } from "react";
import type { Me, Playlist, Track, TrackOrPlaylist } from "@/api/types";
import { useSavedTracks } from "@/features/downloads/store";
import { useSectionCounts } from "@/features/library/Chips";
import { CoverWall } from "@/features/library/CoverWall";
import { makeFilter, queryWords } from "@/features/library/filter";
import { type SectionId, useOpenView } from "@/features/library/nav";
import { playInOrder, shuffleLikes, trackText } from "@/features/library/play";
import {
  useAllAlbums,
  useAllFollowings,
  useAllLikedPlaylists,
  useAllLikes,
  useAllPlaylists,
  useAllReposts,
  useLikesWithOwn,
  useRecentPlays,
} from "@/features/library/queries";
import { CoverRow, RowSkeleton, Shelf, TileRow } from "@/features/library/Rows";
import { foundLine, NoMatch, StageNote } from "@/features/library/Stage";
import { PersonTile, PlaylistTile, StationTile, TileGrid } from "@/features/library/Tiles";
import { useListFilter } from "@/features/library/useListFilter";
import { SectionTitle, SectionTop } from "@/features/library/views/actions";
import { PlaylistGrid, tileLine, usePlayPlaylist } from "@/features/library/views/CollectionViews";
import { topArtists, useArtistRadio } from "@/features/library/views/PeopleViews";
import { Held } from "@/features/problems/Held";
import { useT } from "@/i18n";
import { formatCount } from "@/ui/format";

const playlistText = (playlist: Playlist) => `${playlist.title} ${playlist.user?.username ?? ""}`;
const userText = (user: { username: string; fullName: string | null }) =>
  `${user.username} ${user.fullName ?? ""}`;
const isTrack = (item: TrackOrPlaylist): item is TrackOrPlaylist & { kind: "track" } =>
  item.kind === "track";

/**
 * «Всё»: one row of each section, as much as fits; a section's title opens all
 * of it. Typing turns the rows into everything that matches.
 */
export function OverviewView({ me }: { me: Me }) {
  const t = useT();
  const library = t.library;
  const sections = library.sections;
  const open = useOpenView();
  const counts = useSectionCounts(me);
  const likes = useLikesWithOwn();
  // Stations are SoundCloud's artist radio: own files have no artist there.
  const scLikes = useAllLikes();
  const own = useAllPlaylists();
  const liked = useAllLikedPlaylists();
  const albums = useAllAlbums();
  const reposts = useAllReposts();
  const followings = useAllFollowings();
  const plays = useRecentPlays();
  const { play: playPlaylist, busyId } = usePlayPlaylist();
  const radio = useArtistRadio();

  const likeTracks = useMemo(() => likes.items.map((like) => like.track), [likes.items]);
  const playlists = useMemo(
    () => [...own.items, ...liked.items.filter((p) => !p.isAlbum)],
    [own.items, liked.items],
  );
  const albumList = useMemo(
    () => [...albums.items, ...liked.items.filter((p) => p.isAlbum)],
    [albums.items, liked.items],
  );
  const repostTracks = useMemo(() => reposts.items.filter(isTrack), [reposts.items]);
  const recent = useMemo(() => plays.items.map((play) => play.track), [plays.items]);
  const saved = useSavedTracks();
  const savedTracks = useMemo(() => saved.map((one) => one.track), [saved]);
  const stations = useMemo(
    () =>
      topArtists(
        scLikes.items.map((like) => like.track),
        24,
      ),
    [scLikes.items],
  );
  // A shelf SoundCloud did not fill keeps its place, as quiet frames: nothing jumps.
  const failedPlaylists = playlists.length === 0 ? (own.error ?? liked.error) : null;
  const failedAlbums = albumList.length === 0 ? (albums.error ?? liked.error) : null;
  const failedReposts = repostTracks.length === 0 ? reposts.error : null;
  const failedFollowings = followings.items.length === 0 ? followings.error : null;
  const failedHistory = recent.length === 0 ? plays.error : null;

  const start = useRef<HTMLDivElement>(null);
  const { query, onQuery, shown, filtering } = useListFilter(likeTracks, trackText, start);
  const words = queryWords(query);
  const foundCollections = useMemo(
    () => (words.length ? makeFilter([...playlists, ...albumList], playlistText)(query) : []),
    [words.length, playlists, albumList, query],
  );
  const foundPeople = useMemo(
    () => (words.length ? makeFilter(followings.items, userText)(query) : []),
    [words.length, followings.items, query],
  );

  const likesCount = likes.complete ? likeTracks.length : me.user.likesCount;
  const openSection = (section: SectionId) => open({ kind: "section", section });
  const count = (section: SectionId) => {
    const n = counts[section];
    return n != null ? formatCount(n) : null;
  };
  const playlistTile = (playlist: Playlist) => (
    <PlaylistTile
      key={playlist.id}
      playlist={playlist}
      line={tileLine(playlist, me)}
      busy={busyId === playlist.id}
      onOpen={() => open({ kind: "playlist", playlist, from: "all" })}
      onPlay={() => playPlaylist(playlist)}
    />
  );

  return (
    <>
      <SectionTop
        me={me}
        shuffle={{
          label: filtering ? library.shuffle.found : library.shuffle.all(likesCount),
          run: () => shuffleLikes(likeTracks, query, likes.complete),
          disabled: shown.length === 0,
        }}
        query={query}
        onQuery={onQuery}
        placeholder={library.overview.find}
        found={foundLine(filtering, shown.length, likeTracks.length)}
      />
      <div ref={start} />
      {filtering ? (
        // Searching shows everything that matches, not one row of it.
        shown.length + foundCollections.length + foundPeople.length === 0 ? (
          <NoMatch query={query} />
        ) : (
          <>
            {foundCollections.length > 0 && (
              <section aria-labelledby="found-collections" className="mb-10">
                <SectionTitle
                  id="found-collections"
                  title={library.playlistsAndAlbums}
                  count={formatCount(foundCollections.length)}
                />
                <PlaylistGrid
                  items={foundCollections}
                  me={me}
                  from="all"
                  label={library.overview.foundPlaylists}
                />
              </section>
            )}
            {foundPeople.length > 0 && (
              <section aria-labelledby="found-people" className="mb-10">
                <SectionTitle
                  id="found-people"
                  title={sections.followings}
                  count={formatCount(foundPeople.length)}
                />
                <TileGrid label={library.overview.foundPeople}>
                  {foundPeople.map((user) => (
                    <PersonTile
                      key={user.id}
                      user={user}
                      line={
                        user.followersCount != null ? t.common.followers(user.followersCount) : ""
                      }
                      onOpen={() => open({ kind: "artist", user, from: "all" })}
                    />
                  ))}
                </TileGrid>
              </section>
            )}
            {shown.length > 0 && (
              <section aria-labelledby="found-likes">
                <SectionTitle
                  id="found-likes"
                  title={sections.likes}
                  count={library.wall.found(shown.length)}
                />
                <CoverWall
                  tracks={shown}
                  label={library.overview.foundLikes}
                  source={{ kind: "likes" }}
                  onPlay={(track) => playInOrder(shown, { kind: "likes" }, track)}
                />
              </section>
            )}
          </>
        )
      ) : (
        <>
          <Shelf
            id="shelf-likes"
            title={sections.likes}
            count={count("likes")}
            onOpen={() => openSection("likes")}
          >
            {likes.error && likeTracks.length === 0 ? (
              <Held error={likes.error} frames={<RowSkeleton />} />
            ) : likes.pending ? (
              <RowSkeleton />
            ) : likeTracks.length === 0 ? (
              <StageNote text={library.likes.empty} />
            ) : (
              <CoverRow
                tracks={likeTracks}
                label={library.overview.latestLikes}
                source={{ kind: "likes" }}
                onPlay={(track) => playInOrder(likeTracks, { kind: "likes" }, track)}
              />
            )}
          </Shelf>
          {(own.pending || liked.pending || playlists.length > 0 || failedPlaylists) && (
            <Shelf
              id="shelf-playlists"
              title={sections.playlists}
              count={count("playlists")}
              onOpen={() => openSection("playlists")}
            >
              {failedPlaylists ? (
                <Held error={failedPlaylists} frames={<RowSkeleton />} />
              ) : own.pending && liked.pending ? (
                <RowSkeleton />
              ) : (
                <TileRow items={playlists} label={sections.playlists} render={playlistTile} />
              )}
              {/* The liked ones came, your own did not: the row says the rest is missing. */}
              {!failedPlaylists && own.error && own.items.length === 0 ? (
                <Held error={own.error} rest />
              ) : null}
            </Shelf>
          )}
          {(albumList.length > 0 || failedAlbums) && (
            <Shelf
              id="shelf-albums"
              title={sections.albums}
              count={count("albums")}
              onOpen={() => openSection("albums")}
            >
              {failedAlbums ? (
                <Held error={failedAlbums} frames={<RowSkeleton />} />
              ) : (
                <TileRow items={albumList} label={sections.albums} render={playlistTile} />
              )}
              {!failedAlbums && albums.error && albums.items.length === 0 ? (
                <Held error={albums.error} rest />
              ) : null}
            </Shelf>
          )}
          {(repostTracks.length > 0 || failedReposts) && (
            <Shelf
              id="shelf-reposts"
              title={sections.reposts}
              count={count("reposts")}
              onOpen={() => openSection("reposts")}
            >
              {failedReposts ? (
                <Held error={failedReposts} frames={<RowSkeleton />} />
              ) : (
                <CoverRow
                  tracks={repostTracks}
                  label={library.overview.latestReposts}
                  source={{ kind: "reposts" }}
                  onPlay={(track) => playInOrder(repostTracks, { kind: "reposts" }, track)}
                />
              )}
            </Shelf>
          )}
          {(followings.items.length > 0 || failedFollowings) && (
            <Shelf
              id="shelf-followings"
              title={sections.followings}
              count={count("followings")}
              onOpen={() => openSection("followings")}
            >
              {failedFollowings ? (
                <Held error={failedFollowings} frames={<RowSkeleton />} />
              ) : (
                <TileRow
                  items={followings.items}
                  label={sections.followings}
                  min={150}
                  render={(user) => (
                    <PersonTile
                      key={user.id}
                      user={user}
                      line={
                        user.followersCount != null ? t.common.followers(user.followersCount) : ""
                      }
                      onOpen={() => open({ kind: "artist", user, from: "all" })}
                    />
                  )}
                />
              )}
            </Shelf>
          )}
          {stations.length > 0 && (
            <Shelf
              id="shelf-stations"
              title={sections.stations}
              count={null}
              onOpen={() => openSection("stations")}
            >
              <TileRow
                items={stations}
                label={sections.stations}
                render={({ user, count: n }) => (
                  <StationTile
                    key={user.id}
                    user={user}
                    line={library.stations.line(n)}
                    busy={radio.busyId === user.id}
                    onPlay={() => radio.play(user)}
                  />
                )}
              />
            </Shelf>
          )}
          {(recent.length > 0 || failedHistory) && (
            <Shelf
              id="shelf-history"
              title={sections.history}
              one
              count={null}
              onOpen={() => openSection("history")}
            >
              {failedHistory ? (
                <Held error={failedHistory} frames={<RowSkeleton />} />
              ) : (
                <CoverRow
                  tracks={recent}
                  label={library.history.title}
                  source={{ kind: "history" }}
                  onPlay={(track: Track) => playInOrder(recent, { kind: "history" }, track)}
                />
              )}
            </Shelf>
          )}
          {/* Saved music: there only once something is saved, and it plays without a network. */}
          {savedTracks.length > 0 && (
            <Shelf
              id="shelf-downloads"
              title={sections.downloads}
              count={count("downloads")}
              onOpen={() => openSection("downloads")}
            >
              <CoverRow
                tracks={savedTracks}
                label={library.overview.saved}
                source={{ kind: "downloads" }}
                onPlay={(track: Track) => playInOrder(savedTracks, { kind: "downloads" }, track)}
              />
            </Shelf>
          )}
        </>
      )}
    </>
  );
}
