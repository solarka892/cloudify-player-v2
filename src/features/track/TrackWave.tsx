import { type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Comment, Track } from "@/api/types";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useLoudness } from "@/features/player/useLoudness";
import { marksOf, momentOf } from "@/features/track/text";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatSeconds } from "@/ui/format";

const BAR = 3;
const GAP = 2;
const HEIGHT = 72;
/** Room for a face per this many pixels, so marks never cover each other. */
const MARK_ROOM = 26;

/**
 * The track's waveform, wide, with the faces of people who left a timed
 * comment standing over the moment they commented on. A press on the wave
 * plays the track from there (or moves there, while it plays); a press on a
 * face plays from that comment.
 */
export function TrackWave({
  track,
  comments,
  onPlayFrom,
}: {
  track: Track;
  comments: readonly Comment[];
  onPlayFrom: (seconds: number) => void;
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const loudness = useLoudness(track);
  const position = usePlayer((s) => (currentTrack(s)?.id === track.id ? s.position : null));

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const seconds = track.durationMs / 1000;
  // Comments are left on the whole song, a preview or not.
  const fullMs = track.fullDurationMs || track.durationMs;
  const count = Math.max(24, Math.floor((width + GAP) / (BAR + GAP)));
  const played = position != null && seconds > 0 ? position / seconds : null;
  const marks = useMemo(
    () => marksOf(comments, fullMs, Math.max(1, Math.floor(width / MARK_ROOM))),
    [comments, fullMs, width],
  );

  const bars = Array.from({ length: count }, (_, id) => {
    let level = 0.25;
    if (loudness && loudness.length > 0) {
      const from = Math.floor((id / count) * loudness.length);
      const to = Math.max(from + 1, Math.floor(((id + 1) / count) * loudness.length));
      level = 0;
      for (let j = from; j < to; j++) level = Math.max(level, loudness[j] ?? 0);
    }
    return {
      id,
      height: 10 + Math.max(0.1, level) * (HEIGHT - 10),
      done: played != null && id / count < played,
    };
  });

  const fractionAt = (event: MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return rect.width > 0 ? Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) : 0;
  };

  return (
    <div ref={box} className="relative pt-8">
      {/* The faces of timed comments, each over its moment. */}
      <ul aria-label={t.track.waveComments} className="absolute inset-x-0 top-0 h-7">
        {marks.map(({ comment, at }) => {
          const moment = momentOf(comment) ?? "";
          const said = t.track.waveComment(
            comment.user?.username ?? t.track.someone,
            moment,
            comment.body,
          );
          return (
            <li
              key={comment.id}
              className="absolute top-0 -translate-x-1/2"
              style={{ left: `${at * 100}%` }}
            >
              <button
                type="button"
                onClick={() => onPlayFrom((comment.timestampMs ?? 0) / 1000)}
                aria-label={said}
                title={said}
                className="block rounded-full shadow-[0_0_0_2px_var(--color-ground)] transition-transform duration-150 hover:-translate-y-0.5 hover:scale-110"
              >
                <Artwork
                  url={comment.user?.avatarUrl ?? null}
                  size={100}
                  className="size-5 rounded-full"
                />
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={(event) => onPlayFrom(fractionAt(event) * seconds)}
        onPointerMove={(event) => setHover(fractionAt(event))}
        onPointerLeave={() => setHover(null)}
        aria-label={t.track.playFromWave}
        className="relative flex w-full cursor-pointer items-center gap-[2px]"
        style={{ height: HEIGHT }}
      >
        {bars.map((bar) => (
          <span
            key={bar.id}
            aria-hidden="true"
            className={`shrink-0 rounded-[2px] transition-colors duration-150 ${bar.done ? "bg-glow-1" : "bg-tint/[0.22]"}`}
            style={{ width: BAR, height: bar.height }}
          />
        ))}
        {hover != null && seconds > 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 -translate-x-1/2 -translate-y-full rounded-md bg-[var(--color-smoke-solid)] px-1.5 py-0.5 font-bold text-[12px] text-fg tabular-nums"
            style={{ left: `${hover * 100}%` }}
          >
            {formatSeconds(hover * seconds)}
          </span>
        )}
      </button>
      <div className="mt-2 flex justify-between font-bold text-[12.5px] text-fg-faint tabular-nums">
        <span>{formatSeconds(position ?? 0)}</span>
        <span>{formatSeconds(seconds)}</span>
      </div>
    </div>
  );
}
