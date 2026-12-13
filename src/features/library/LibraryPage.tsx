import type { Me } from "@/api/types";
import { ArtistView } from "@/features/artist/ArtistView";
import { DownloadsView } from "@/features/downloads/DownloadsView";
import { genreKey } from "@/features/genres/catalog";
import { GenreView } from "@/features/genres/GenreView";
import { LaterView } from "@/features/later/LaterView";
import { WallSkeleton } from "@/features/library/CoverWall";
import {
  type LibraryView,
  type SectionId,
  useLibraryNav,
  useOpenView,
} from "@/features/library/nav";
import { PageLight } from "@/features/library/PageLight";
import { CleanupView } from "@/features/library/views/CleanupView";
import { AlbumsView, PlaylistsView } from "@/features/library/views/CollectionViews";
import { OverviewView } from "@/features/library/views/OverviewView";
import { FollowingsView, StationsView } from "@/features/library/views/PeopleViews";
import { PlaylistView } from "@/features/library/views/PlaylistView";
import { HistoryView, LikesWallView, RepostsView } from "@/features/library/views/WallViews";
import { LocalFilesView } from "@/features/local/LocalFilesView";
import { Part } from "@/features/problems/Part";
import type { Part as Named } from "@/features/problems/words";
import { TrackView } from "@/features/track/TrackView";
import { tr, useT, type Words } from "@/i18n";

/** The cover an opened playlist or person lends the light; sections keep the room's. */
function openedCover(view: LibraryView): string | null {
  if (view.kind === "playlist") return view.playlist.artworkUrl ?? view.playlist.covers[0] ?? null;
  if (view.kind === "artist") return view.user.avatarUrl;
  if (view.kind === "track") return view.track.artworkUrl;
  return null;
}

/** Each view's own key: a new one starts from its top. */
function keyOf(view: LibraryView): string {
  if (view.kind === "section") return view.section;
  if (view.kind === "cleanup") return "cleanup";
  if (view.kind === "playlist") return `playlist:${view.playlist.urn}`;
  if (view.kind === "track") return `track:${view.track.id}`;
  if (view.kind === "genre") return `genre:${genreKey(view.genre)}`;
  return `artist:${view.user.id}`;
}

// A playlist by its URN: SoundCloud's own playlists all have id 0.
const viewKey = keyOf;

/** What a view is called when it breaks: «Лайки сломались», «Плейлист сломался». */
function partName(view: LibraryView, words: Words["library"]): Named {
  if (view.kind === "playlist") {
    return {
      name: view.playlist.isAlbum ? words.playlist.album : words.playlist.playlist,
      form: "m",
    };
  }
  if (view.kind === "artist") return { name: words.parts.artist, form: "f" };
  if (view.kind === "track") return { name: words.parts.track, form: "f" };
  if (view.kind === "cleanup") return { name: words.cleanup.title, form: "f" };
  if (view.kind === "genre") return { name: tr().genres.part, form: "pl" };
  // «Библиотека» and «История» are one thing each; every other section is many.
  const one = view.section === "all" || view.section === "history";
  return { name: words.sections[view.section], form: one ? "f" : "pl" };
}

function View({ view, me }: { view: LibraryView; me: Me }) {
  const t = useT();
  const open = useOpenView();
  const back = (from: SectionId) => ({
    label: t.library.sections[from],
    onClick: () => open({ kind: "section", section: from }),
  });
  switch (view.kind) {
    case "playlist":
      return (
        <PlaylistView
          key={view.playlist.urn}
          me={me}
          playlist={view.playlist}
          back={back(view.from)}
        />
      );
    case "artist":
      return <ArtistView key={view.user.id} me={me} user={view.user} back={back(view.from)} />;
    case "track":
      return <TrackView key={view.track.id} me={me} track={view.track} back={back(view.from)} />;
    case "genre":
      return <GenreView key={genreKey(view.genre)} genre={view.genre} back={back(view.from)} />;
    case "cleanup":
      return <CleanupView me={me} back={back(view.from)} />;
    case "section":
      switch (view.section) {
        case "all":
          return <OverviewView me={me} />;
        case "likes":
          return <LikesWallView me={me} />;
        case "playlists":
          return <PlaylistsView me={me} />;
        case "albums":
          return <AlbumsView me={me} />;
        case "reposts":
          return <RepostsView me={me} />;
        case "followings":
          return <FollowingsView me={me} />;
        case "stations":
          return <StationsView me={me} />;
        case "history":
          return <HistoryView me={me} />;
        case "downloads":
          return <DownloadsView me={me} />;
        case "files":
          return <LocalFilesView me={me} place="library" />;
        case "later":
          return <LaterView me={me} />;
      }
  }
}

/**
 * «Библиотека»: one big word on the light, the white «Перемешать все» and the
 * filter, the sections as chips, then one row of each section — and each
 * section in full as a wall of its covers.
 */
export function LibraryPage({ me }: { me: Me }) {
  const t = useT();
  const view = useLibraryNav((s) => s.view);
  return (
    // The ground behind the light is what its grain blends into; without it the grain shows as haze.
    <div className="relative isolate min-h-full bg-ground">
      <PageLight cover={openedCover(view)} />
      <div className="@container relative z-10 px-14 pb-12 phone:px-4 phone:pb-10">
        {view.kind === "section" && (
          <h1 className="whitespace-nowrap pt-[clamp(88px,13vh,104px)] pb-6 font-display font-extrabold text-[length:min(108px,12.5cqi)] leading-[0.92] tracking-[-0.055em] [text-shadow:0_10px_50px_var(--color-haze)] phone:pt-[calc(var(--phone-top)+14px)] phone:text-[40px] phone:pb-4">
            {t.library.sections.all}
          </h1>
        )}
        <Part key={viewKey(view)} name={partName(view, t.library)} frames={<WallSkeleton />}>
          <View view={view} me={me} />
        </Part>
      </div>
    </div>
  );
}
