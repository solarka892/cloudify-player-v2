import { AudioLines, CircleArrowDown, Ellipsis, Play, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import type { Track } from "@/api/types";
import { Ring } from "@/features/downloads/DownloadButton";
import { useDownloadState } from "@/features/downloads/store";
import { TrackMenu } from "@/features/library/TrackMenu";
import { useShownName } from "@/features/names/store";
import type { QueueSource } from "@/features/player/store";
import { canPlay } from "@/features/selection/engine";
import { compactCount } from "@/features/track/text";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatDuration } from "@/ui/format";
import { Presence } from "@/ui/presence";
import { stateBadge } from "@/ui/trackState";

/** A row's cover, and the space from one row to the next. */
export const ROW_COVER = 64;
export const ROW_PITCH = 76;

/**
 * One track as a row, as in SoundCloud's app: the cover, the name, the artist,
 * the plays and the length; a tap anywhere plays it, «…» holds the rest (the
 * like included: a row has no heart of its own). The phone's other look of a
 * `CoverWall`, chosen in Settings → Look → «Треки».
 */
export function TrackRow({
  track,
  isNow,
  playing,
  liked,
  source,
  onPlay,
  onLike,
}: {
  track: Track;
  isNow: boolean;
  playing: boolean;
  liked: boolean;
  source: QueueSource;
  onPlay: () => void;
  onLike: () => void;
}) {
  const t = useT();
  const more = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState(false);
  const badge = stateBadge(track);
  const off = !canPlay(track);
  const name = useShownName(track);
  const download = useDownloadState(track.id);
  const plays = track.playbackCount;

  return (
    <div className="relative flex h-[64px] items-center gap-3.5">
      {/* The whole row plays; the «…» sits above it and takes its own taps. */}
      <button
        type="button"
        disabled={off}
        onClick={onPlay}
        aria-label={t.library.tile.play(track.title, isNow && playing, badge)}
        className="absolute inset-0 rounded-lg transition-colors active:bg-tint/[0.05]"
      />
      <span
        className={`pointer-events-none relative shrink-0 overflow-hidden rounded-lg bg-panel-hover ${isNow ? "shadow-[0_0_0_2px_var(--glow-1)]" : ""}`}
        style={{ width: ROW_COVER, height: ROW_COVER }}
      >
        <Artwork
          url={track.artworkUrl}
          size={100}
          className={`size-full ${off ? "opacity-35" : ""}`}
        />
        {isNow && (
          <span className="absolute inset-0 grid place-content-center bg-black/45 text-white">
            <AudioLines className={`size-5 ${playing ? "" : "opacity-60"}`} aria-hidden="true" />
          </span>
        )}
      </span>
      <span
        className={`pointer-events-none min-w-0 flex-1 leading-tight ${off ? "opacity-45" : ""}`}
      >
        <b className={`block truncate font-extrabold text-[15px] ${isNow ? "text-glow-text" : ""}`}>
          {name.title}
        </b>
        <span className="mt-0.5 block truncate font-bold text-[13.5px] text-fg-muted">
          {name.artist}
        </span>
        <span className="mt-1 flex items-center gap-1.5 font-bold text-[12.5px] text-fg-faint tabular-nums">
          {off && badge ? (
            <span className="truncate">{badge}</span>
          ) : (
            <>
              {download.kind === "saved" ? (
                <CircleArrowDown className="size-3.5 fill-glow-1 text-on-glow" aria-hidden="true" />
              ) : download.kind === "failed" ? (
                <TriangleAlert className="size-3.5 text-glow-1" aria-hidden="true" />
              ) : download.kind !== "none" ? (
                <Ring progress={download.progress} size={14} quiet={download.kind !== "running"} />
              ) : null}
              {track.access.preview && <span>{t.library.tile.preview} ·</span>}
              {plays !== null && plays > 0 && (
                <>
                  <Play className="size-3 fill-current stroke-none" aria-hidden="true" />
                  <span aria-hidden="true">{compactCount(plays)}</span>
                  <span className="sr-only">{t.track.stats.plays(plays, compactCount(plays))}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{formatDuration(track.durationMs)}</span>
            </>
          )}
        </span>
      </span>
      <button
        ref={more}
        type="button"
        onClick={() => setMenu((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={menu}
        aria-label={t.library.tile.moreFor(track.title)}
        title={t.library.tile.more}
        className="relative -mr-2 grid size-10 shrink-0 place-content-center rounded-full text-fg-muted transition-colors active:bg-tint/[0.08]"
      >
        <Ellipsis className="size-5" aria-hidden="true" />
      </button>
      <Presence show={menu}>
        {more.current && (
          <TrackMenu
            track={track}
            anchor={more.current}
            source={source}
            like={{ liked, toggle: onLike }}
            onClose={() => setMenu(false)}
          />
        )}
      </Presence>
    </div>
  );
}

/** Quiet rows in the list's rhythm while it loads. */
export function RowsSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul aria-hidden="true" className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: placeholders with no identity
        <li key={i} className="flex items-center gap-3.5">
          <span className="block size-16 shrink-0 rounded-lg bg-panel" />
          <span className="flex-1">
            <span className="block h-3 w-3/4 rounded bg-panel" />
            <span className="mt-2 block h-2.5 w-1/2 rounded bg-panel/70" />
          </span>
        </li>
      ))}
    </ul>
  );
}
