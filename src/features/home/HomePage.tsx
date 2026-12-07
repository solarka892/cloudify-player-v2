import type { Me } from "@/api/types";
import { GenreShelf } from "@/features/genres/GenreShelf";
import { Feed } from "@/features/home/Feed";
import { Hero } from "@/features/home/Hero";
import { LikesPreview } from "@/features/home/LikesPreview";
import { PlaylistsPreview } from "@/features/home/PlaylistsPreview";
import { ResumeCard } from "@/features/home/ResumeCard";
import { ShelvesSkeleton, SoundCloudShelves } from "@/features/home/SoundCloudShelves";
import type { SectionId } from "@/features/library/nav";
import { Part } from "@/features/problems/Part";
import { RowsSkeleton } from "@/features/search/TrackRows";
import { useT } from "@/i18n";

/** A home section's shape while it cannot show itself. */
function Frame() {
  return <div className="mt-[34px] h-[250px] rounded-[18px] bg-panel" />;
}

/**
 * The home screen: the selection under its light, then your own music, then
 * SoundCloud's own rows and the feed from the people you follow.
 */
export function HomePage({
  me,
  onOpenLibrary,
}: {
  me: Me;
  onOpenLibrary: (section: SectionId) => void;
}) {
  const t = useT();
  const parts = t.home.parts;
  // Each name's form is the Russian word's, for «… не загрузилась»; English has none.
  return (
    <>
      <Part name={{ name: parts.mix, form: "f" }} frames={<div className="h-[560px] bg-ground" />}>
        <Hero me={me} />
      </Part>
      <div className="home-grid px-14 pt-5 pb-8 phone:px-4">
        <div className="[grid-area:resume]">
          <Part name={{ name: parts.resume, form: "n" }} frames={<Frame />}>
            <ResumeCard />
          </Part>
        </div>
        <div className="[grid-area:likes]">
          <Part name={{ name: parts.likes, form: "pl" }} frames={<Frame />}>
            <LikesPreview count={me.user.likesCount} onAll={() => onOpenLibrary("likes")} />
          </Part>
        </div>
        <div className="[grid-area:pls]">
          <Part name={{ name: parts.playlists, form: "pl" }} frames={<Frame />}>
            <PlaylistsPreview
              count={me.user.playlistCount}
              onAll={() => onOpenLibrary("playlists")}
            />
          </Part>
        </div>
      </div>
      <div className="px-14 pt-2 pb-14 phone:px-4 phone:pb-10">
        <Part name={{ name: parts.shelves, form: "pl" }} frames={<ShelvesSkeleton />}>
          <SoundCloudShelves />
        </Part>
        <Part name={{ name: t.genres.title, form: "pl" }} frames={null}>
          <GenreShelf />
        </Part>
        <Part name={{ name: parts.feed, form: "f" }} frames={<RowsSkeleton count={8} />}>
          <Feed />
        </Part>
      </div>
    </>
  );
}
