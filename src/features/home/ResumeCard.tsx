import { SectionHeader } from "@/features/home/SectionHeader";
import { useHistory } from "@/features/library/queries";
import { ArtistName, Shown } from "@/features/names/ArtistName";
import { useResume } from "@/features/player/resumeKeeper";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatSeconds, relativeDay } from "@/ui/format";

/**
 * «Продолжить»: the track in the player — the one the last run left, back
 * where it stopped, or what played since — and from where; with nothing in
 * the player, the last thing SoundCloud says you played (it knows only the day).
 */
export function ResumeCard({ className = "" }: { className?: string }) {
  const t = useT();
  const words = t.home.resume;
  const history = useHistory();
  const loaded = usePlayer(currentTrack);
  const playing = usePlayer((s) => s.playing);
  const position = usePlayer((s) => s.position);
  const stopped = useResume((s) => s.stopped);
  const last = history.data?.items[0];

  const track = loaded ?? last?.track ?? null;
  const isLoaded = loaded !== null;
  const at = isLoaded ? position : 0;
  const length = track ? track.durationMs / 1000 : 0;

  let when = "";
  if (loaded && playing) {
    when = words.nowPlaying(formatSeconds(at));
  } else if (loaded && at >= 1) {
    // The track the restart brought back stopped on its own day; anything since, today.
    const day =
      stopped?.trackId === loaded.id ? relativeDay(new Date(stopped.savedAt).toISOString()) : "";
    when = words.stopped(day || t.common.today, formatSeconds(at));
  } else if (!loaded && last?.playedAt) {
    when = words.played(relativeDay(last.playedAt));
  }

  const resume = () => {
    if (!track) return;
    const player = usePlayer.getState();
    if (isLoaded) player.toggle();
    else player.playQueue([track], 0, { kind: "history" });
  };

  return (
    <section aria-labelledby="resume-title" className={className}>
      <SectionHeader id="resume-title" title={words.title} />
      {track ? (
        <div className="relative mt-[18px] grid w-full grid-cols-[104px_minmax(0,1fr)] items-center gap-4 rounded-[22px] bg-panel p-4 text-left transition-colors duration-150 hover:bg-panel-hover">
          {/* The whole card resumes; the artist's name on it opens their page. */}
          <button
            type="button"
            onClick={resume}
            aria-label={isLoaded && playing ? words.pause(track.title) : words.resume(track.title)}
            className="absolute inset-0 rounded-[22px]"
          />
          <Artwork
            url={track.artworkUrl}
            size={300}
            className="pointer-events-none relative size-[104px] rounded-[14px]"
          />
          <span className="pointer-events-none relative min-w-0">
            <Shown track={track}>
              {(name) => (
                <>
                  <b className="line-clamp-2 font-extrabold text-[16.5px] leading-[1.25]">
                    {name.title}
                  </b>
                  {track.user && (
                    <ArtistName
                      track={track}
                      name={name}
                      className="pointer-events-auto block max-w-full truncate rounded text-left font-bold text-fg-muted transition-colors duration-150 hover:text-fg"
                    />
                  )}
                </>
              )}
            </Shown>
            {when && (
              <small className="mt-2.5 block font-bold text-[12.5px] text-fg-faint tabular-nums">
                {when}
              </small>
            )}
          </span>
          {at > 0 && length > 0 && (
            <span
              aria-hidden="true"
              className="pointer-events-none relative col-span-2 h-1 rounded-sm bg-tint/10"
            >
              <span
                className="absolute inset-y-0 left-0 rounded-sm bg-linear-to-r from-glow-2 to-glow-1"
                style={{ width: `${Math.min(100, (at / length) * 100)}%` }}
              />
            </span>
          )}
        </div>
      ) : (
        <div className="mt-[18px] grid min-h-[136px] place-content-center rounded-[22px] bg-panel p-6 text-center text-[13.5px] text-fg-muted">
          {history.isPending ? "" : words.empty}
        </div>
      )}
    </section>
  );
}
