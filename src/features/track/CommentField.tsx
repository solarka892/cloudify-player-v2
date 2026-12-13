import { useQueryClient } from "@tanstack/react-query";
import { ArrowUp } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { COMMENT_MAX } from "@/api/tracks";
import type { Me, Track } from "@/api/types";
import { currentTrack, usePlayer } from "@/features/player/store";
import { sendComment } from "@/features/track/commentEdits";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { formatSeconds } from "@/ui/format";

/** The counter shows once this few characters are left. */
const COUNT_FROM = 100;

/** Characters as SoundCloud counts them: code points of the trimmed text. */
export const commentLength = (text: string) => [...text.trim()].length;

/**
 * «Написать комментарий…»: your face, then a field that grows with what is
 * typed. While this track plays, a chip «на 1:23» puts the comment on that
 * moment of the waveform — the moment typing began, the way SoundCloud does
 * it; a press on the chip leaves the comment untimed. Enter sends, Shift +
 * Enter starts a new line; near the limit a counter says how much is left.
 */
export function CommentField({ track, me }: { track: Track; me: Me }) {
  const t = useT();
  const words = t.track.write;
  const client = useQueryClient();
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  /** Where the track was when typing began, in ms; `null` before that. */
  const [pinned, setPinned] = useState<number | null>(null);
  const [timed, setTimed] = useState(true);
  // A preview's position is not the whole song's, so only a whole track takes a moment.
  const whole = !track.fullDurationMs || track.fullDurationMs <= track.durationMs;
  const positionMs = usePlayer((s) =>
    whole && currentTrack(s)?.id === track.id ? Math.round(s.position * 1000) : null,
  );
  const moment = pinned ?? positionMs;
  const length = commentLength(text);
  const left = COMMENT_MAX - length;
  const canSend = length > 0 && left >= 0;

  // The field grows with its text, up to its max height, then scrolls.
  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again whenever the text changes
  useLayoutEffect(() => {
    const node = field.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${node.scrollHeight}px`;
  }, [text]);

  const change = (next: string) => {
    if (text.trim() === "" && next.trim() !== "") setPinned(positionMs);
    if (next.trim() === "") setPinned(null);
    setText(next);
  };

  const send = (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend) return;
    const body = text;
    const at = timed && moment != null ? Math.max(0, moment) : null;
    setText("");
    setPinned(null);
    setTimed(true);
    void sendComment(client, track, me.user, body, at).then((sent) => {
      // Refused: the text comes back, unless something new was typed meanwhile.
      if (!sent) setText((now) => (now.trim() === "" ? body : now));
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  const at = moment != null ? formatSeconds(moment / 1000) : null;
  return (
    <form onSubmit={send} className="mb-3 flex max-w-[860px] gap-3.5 py-2.5">
      <Artwork url={me.user.avatarUrl} size={100} className="size-9 shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-1 items-end gap-1.5 rounded-xl bg-tint/[0.07] py-1 pr-1 pl-3.5 focus-within:outline-2 focus-within:outline-glow-1 focus-within:outline-offset-3">
        <textarea
          ref={field}
          value={text}
          rows={1}
          onChange={(event) => change(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={words.placeholder}
          aria-label={words.label}
          aria-keyshortcuts="Enter"
          className="max-h-40 min-w-0 flex-1 resize-none bg-transparent py-1.5 font-semibold text-[14px] text-fg leading-normal outline-none placeholder:text-fg-faint"
        />
        {length > 0 && left < COUNT_FROM && (
          <span
            title={left >= 0 ? words.left(left) : words.over(-left)}
            className={`mb-1.5 shrink-0 font-bold text-[12.5px] tabular-nums ${left < 0 ? "font-extrabold text-fg" : "text-fg-faint"}`}
          >
            {left}
          </span>
        )}
        {at && (
          <button
            type="button"
            onClick={() => setTimed((on) => !on)}
            aria-pressed={timed}
            title={timed ? words.timedOn(at) : words.timedOff(at)}
            className={`mb-1 h-7 shrink-0 rounded-md px-1.5 font-bold text-[12.5px] tabular-nums transition-colors ${timed ? "bg-tint/[0.08] text-glow-text hover:bg-tint/[0.12]" : "text-fg-muted hover:text-fg"}`}
          >
            {t.track.at(at)}
          </button>
        )}
        <button
          type="submit"
          disabled={!canSend}
          aria-label={words.send}
          title={`${words.send} · ${words.hint}`}
          className="grid size-8 shrink-0 place-items-center rounded-full bg-pill text-ink transition-[opacity,transform] duration-150 enabled:hover:scale-105 enabled:active:scale-95 disabled:opacity-30"
        >
          <ArrowUp className="size-4.5" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
