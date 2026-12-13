import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronLeft, Heart, HeartOff, Undo2 } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { waveform } from "@/api/player";
import type { Me, Track } from "@/api/types";
import { useCommand } from "@/features/command/store";
import { staleLikes } from "@/features/library/cleanup";
import {
  cardOf,
  current,
  decide,
  PIECE_SECONDS,
  pieceStart,
  place,
  type Round,
  startRound,
  tally,
  undo,
  upNext,
  type Verdict,
} from "@/features/library/cleanupRound";
import { keepLike, resting, unkeepLike, useKept } from "@/features/library/kept";
import { usePointedCover } from "@/features/library/light";
import { like, takeBack, unlike, unlikeWaits, useLikedIds } from "@/features/library/likes";
import {
  givePlayerBack,
  holdPiece,
  playPiece,
  stopPiece,
  togglePiece,
  usePiece,
  usePieceSession,
} from "@/features/library/piece";
import { useAllLikes } from "@/features/library/queries";
import { primaryButton, StageHeader, StageNote } from "@/features/library/Stage";
import { CARD_SIZE, type CardHandle, CleanupCard } from "@/features/library/views/CleanupCard";
import { onMac } from "@/features/player/hotkeys";
import { Keys } from "@/features/player/KeysHelp";
import { usePanels } from "@/features/player/panels";
import { usePlayer } from "@/features/player/store";
import { normalizeWaveform } from "@/features/player/useLoudness";
import { useSelection } from "@/features/selection/useSelection";
import { tr, useT } from "@/i18n";

/**
 * The likes the diary says you keep leaving, without those you kept not long
 * ago; `ready` once the whole list of likes and the diary are in, so a round
 * never starts from half of them.
 */
export function useStaleLikes(userId: number) {
  const likes = useAllLikes();
  const { taste, status } = useSelection();
  const kept = useKept(userId);
  const tracks = useMemo(() => likes.items.map((like) => like.track), [likes.items]);
  const all = useMemo(() => staleLikes(tracks, taste), [tracks, taste]);
  const stale = useMemo(() => {
    const now = Date.now();
    return all.filter((one) => !resting(kept, one.track.id, now));
  }, [all, kept]);
  const ready =
    (likes.complete || Boolean(likes.error)) && (taste !== null || status !== "loading");
  return { stale, ready };
}

/** How long to wait for a card's waveform before its piece starts from a plain guess. */
const WAVE_WAIT_MS = 1200;

const waveKey = (track: Track) => ["waveform", track.waveformUrl] as const;
const loudnessOf = async (track: Track) =>
  normalizeWaveform(await waveform(track.waveformUrl ?? ""));

/** Seconds of the track that play: a Go+ preview is its 30 seconds. */
const lengthOf = (track: Track) => track.durationMs / 1000;

/**
 * The piece of the card up now: it starts by itself (from the loudest part,
 * once the waveform is in) unless pieces wait for a press. Returns what the
 * round on the cover (and the space bar) does.
 */
function useCardPiece(track: Track | null, after: Track | null): () => void {
  const client = useQueryClient();
  const auto = usePiece((s) => s.auto);
  const wave = useQuery({
    queryKey: track ? waveKey(track) : ["waveform", null],
    queryFn: () => (track ? loudnessOf(track) : Promise.resolve(null)),
    enabled: Boolean(track?.waveformUrl),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  const settled = !track?.waveformUrl || !wave.isPending;
  const loudness = wave.data ?? null;
  const from = useMemo(
    () => (track ? pieceStart(loudness, lengthOf(track)) : 0),
    [track, loudness],
  );
  const started = useRef<number | null>(null);
  const autoNow = useRef(auto);
  autoNow.current = auto;

  useEffect(() => {
    if (!track) {
      // No card (yet, or any more): the player has its sound back.
      started.current = null;
      givePlayerBack();
      return;
    }
    if (started.current === track.id) return;
    // The card that went takes its piece with it.
    if (!settled) stopPiece();
    const go = () => {
      started.current = track.id;
      if (autoNow.current)
        void playPiece(track, pieceStart(loudness, lengthOf(track)), PIECE_SECONDS);
      else holdPiece(track);
    };
    if (settled) {
      go();
      return;
    }
    const wait = setTimeout(go, WAVE_WAIT_MS);
    return () => clearTimeout(wait);
  }, [track, settled, loudness]);

  // The card behind gets its waveform now, so its piece starts at once.
  useEffect(() => {
    if (!after?.waveformUrl) return;
    void client.prefetchQuery({
      queryKey: waveKey(after),
      queryFn: () => loudnessOf(after),
      staleTime: Number.POSITIVE_INFINITY,
      retry: false,
    });
  }, [after, client]);

  return useCallback(() => {
    if (track) togglePiece(track, from, PIECE_SECONDS);
  }, [track, from]);
}

/** Whether the window's keys are this page's now: nothing typed in, nothing open over it. */
function keysAreOurs(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing || event.altKey) return false;
  if (useCommand.getState().open) return false;
  const panels = usePanels.getState();
  if (panels.full || panels.queue || panels.keys || panels.desk || panels.sound || panels.lyrics)
    return false;
  if (document.querySelector("[role='menu'], [role='dialog']")) return false;
  const target = event.target instanceof Element ? event.target : null;
  return !target?.closest("input, textarea, select, [contenteditable='true']");
}

/**
 * «Чистка лайков», one card at a time: a piece of the track plays, and you
 * keep it (→), take its like off (←) or leave it for later (↓). «Убрать»
 * takes the like off the honest way — gone from the lists at once, SoundCloud
 * asked after the player's «Вернуть» — and «Вернуть» here takes back the last
 * card, whatever it was. «Оставить» is remembered, so it is not offered again soon.
 */
export function CleanupView({
  me,
  back,
}: {
  me: Me;
  back: { label: string; onClick: () => void };
}) {
  const t = useT();
  const words = t.library.cleanup;
  const userId = me.user.id;
  const client = useQueryClient();
  const { stale, ready } = useStaleLikes(userId);
  const liked = useLikedIds();
  const kept = useKept(userId);
  const [round, setRoundState] = useState<Round | null>(null);
  // What was decided is acted on at once, so the round is also kept where a press reads it.
  const roundNow = useRef<Round | null>(null);
  const setRound = useCallback((next: Round) => {
    roundNow.current = next;
    setRoundState(next);
  }, []);
  const likedNow = useRef(liked);
  likedNow.current = liked;
  const card = useRef<CardHandle>(null);

  // The round's cards are fixed when it starts: a like leaving the list as it is taken off shifts nothing.
  useEffect(() => {
    if (round === null && ready) setRound(startRound(stale, kept, Date.now()));
  }, [round, ready, stale, kept, setRound]);

  const up = round ? current(round) : null;
  const after = round ? upNext(round) : null;
  usePieceSession();
  const pressPiece = useCardPiece(up?.track ?? null, after?.track ?? null);

  // The light takes the card's colours, and gives them back when the round is left.
  const cover = up?.track.artworkUrl ?? null;
  useEffect(() => {
    usePointedCover.getState().point(cover);
  }, [cover]);
  useEffect(() => () => usePointedCover.getState().point(null), []);

  const commit = useCallback(
    (verdict: Verdict, id: number) => {
      const now = roundNow.current;
      const which = now ? current(now) : null;
      // A card that flew off while «Вернуть» brought back the one before it decides nothing.
      if (!now || !which || which.track.id !== id) return;
      if (verdict === "remove") unlike(client, which.track);
      if (verdict === "keep") keepLike(userId, which.track.id);
      setRound(decide(now, verdict));
    },
    [client, userId, setRound],
  );

  const takeLastBack = useCallback(() => {
    const now = roundNow.current;
    const back = now ? undo(now) : null;
    if (!now || !back) return;
    const { id, verdict } = back.undone;
    const track = cardOf(now, id)?.track;
    if (verdict === "keep") unkeepLike(userId, id);
    if (verdict === "remove" && track) {
      const player = usePlayer.getState();
      // Its notice's «Вернуть» would like it a second time: it goes with the card.
      if (player.notice === tr().library.likes.removed(track.title)) player.say(null);
      // Not asked yet: simply shown again. Refused: in the likes already. Gone: liked anew.
      if (!takeBack(id) && !likedNow.current.has(id)) like(client, track);
    }
    setRound(back.round);
  }, [client, userId, setRound]);

  const send = useCallback(
    (verdict: Verdict) => {
      const which = roundNow.current ? current(roundNow.current) : null;
      if (!which) return;
      if (card.current) card.current.fling(verdict);
      else commit(verdict, which.track.id);
    },
    [commit],
  );

  // ← takes off, → keeps, ↓ leaves for later, space plays the piece, ⌘Z / Ctrl+Z (or ⌫) takes back.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!keysAreOurs(event)) return;
      const undoKey =
        (event.code === "KeyZ" && (onMac ? event.metaKey : event.ctrlKey) && !event.shiftKey) ||
        (event.code === "Backspace" && !event.metaKey && !event.ctrlKey);
      if (undoKey) {
        event.preventDefault();
        if (!event.repeat) takeLastBack();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.shiftKey || !up) return;
      const verdict: Verdict | null =
        event.code === "ArrowLeft"
          ? "remove"
          : event.code === "ArrowRight"
            ? "keep"
            : event.code === "ArrowDown"
              ? "skip"
              : null;
      if (verdict) {
        event.preventDefault();
        if (!event.repeat) send(verdict);
        return;
      }
      if (event.code === "Space") {
        const target = event.target instanceof Element ? event.target : null;
        // A button reached with the keyboard is pressed by its own space.
        if (target?.closest("button, a[href]")?.matches(":focus-visible")) return;
        event.preventDefault();
        if (!event.repeat) pressPiece();
      }
    };
    // Before the player's own keys, which would seek, change the volume or play.
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [up, send, takeLastBack, pressPiece]);

  const last = round?.decisions.at(-1) ?? null;
  // A removal's «Вернуть» stops being a plain show-again after 7 seconds: say so when it does.
  const [, tick] = useState(0);
  useEffect(() => {
    if (last?.verdict !== "remove" || !unlikeWaits(last.id)) return;
    const wait = setInterval(() => {
      if (!unlikeWaits(last.id)) {
        tick((n) => n + 1);
        clearInterval(wait);
      }
    }, 1000);
    return () => clearInterval(wait);
  }, [last]);
  const relike = last?.verdict === "remove" && !unlikeWaits(last.id) && !liked.has(last.id);
  const undoTitle = relike ? words.undoRelike : onMac ? words.undoTitle : words.undoTitleOther;

  const undoButton = last && (
    <button
      type="button"
      onClick={takeLastBack}
      title={undoTitle}
      className="-ml-2 flex h-8 items-center gap-1.5 rounded-full px-2.5 font-bold text-[14px] text-fg-muted transition-colors hover:bg-tint/10 hover:text-fg"
    >
      <Undo2 className="size-4" aria-hidden="true" />
      {words.undo}
    </button>
  );

  return (
    <>
      <StageHeader title={words.title} lead={words.lead} back={back} />
      {!round ? (
        <div className="mx-auto flex flex-col items-center">
          <div className={`${CARD_SIZE} aspect-[4/5] rounded-[30px] bg-panel opacity-45`} />
        </div>
      ) : round.cards.length === 0 ? (
        <StageNote text={words.nothing} />
      ) : up ? (
        <section aria-label={words.title} className="mx-auto flex flex-col items-center">
          <div className={`mb-3 flex h-8 items-center justify-between ${CARD_SIZE}`}>
            <span>{undoButton}</span>
            <span aria-live="polite" className="font-bold text-[14px] text-fg-faint tabular-nums">
              {words.place(place(round).at, place(round).of)}
            </span>
          </div>
          <CleanupCard
            key={up.track.id}
            card={up}
            next={after}
            onDecide={(verdict) => commit(verdict, up.track.id)}
            onPiece={pressPiece}
            handle={card}
          />
          <div className="mt-7 flex items-start justify-center gap-3 phone:mt-6 phone:gap-2.5">
            <Choice keyCap="left">
              <button
                type="button"
                onClick={() => send("remove")}
                title={words.removeTitle}
                className="flex h-[var(--round)] items-center gap-2.5 rounded-full bg-[var(--color-smoke)] pr-[26px] pl-5 font-extrabold text-[16px] text-fg shadow-[inset_0_0_0_1px_var(--color-rim)] transition-[background-color,transform] duration-150 hover:scale-[1.03] hover:bg-[var(--color-smoke-hover)] active:scale-[0.97] phone:pr-5 phone:pl-4"
              >
                <HeartOff className="size-5" aria-hidden="true" />
                {words.remove}
              </button>
            </Choice>
            <Choice keyCap="down">
              <button
                type="button"
                onClick={() => send("skip")}
                title={words.skipTitle}
                aria-label={words.skip}
                className="grid size-[var(--round)] place-content-center rounded-full text-fg-muted transition-[background-color,color] duration-150 hover:bg-tint/10 hover:text-fg"
              >
                <ChevronDown className="size-6" aria-hidden="true" />
              </button>
            </Choice>
            <Choice keyCap="right">
              <button
                type="button"
                onClick={() => send("keep")}
                title={words.keepTitle}
                className={`${primaryButton} phone:pr-5 phone:pl-4`}
              >
                <Heart className="size-5" aria-hidden="true" />
                {words.keep}
              </button>
            </Choice>
          </div>
          <p className={`mt-5 text-center font-semibold text-[12.5px] text-fg-faint ${CARD_SIZE}`}>
            {words.honest}
          </p>
        </section>
      ) : (
        <Done round={round} liked={liked} undoButton={undoButton} back={back.onClick} />
      )}
    </>
  );
}

/** A big button with its key under it (not on a touch screen, which has no keys). */
function Choice({ keyCap, children }: { keyCap: "left" | "right" | "down"; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2">
      {children}
      <Keys caps={[keyCap]} small className="opacity-70 touch:hidden phone:hidden" />
    </div>
  );
}

/** The end of the round: how it went, honestly, and the way back to the likes. */
function Done({
  round,
  liked,
  undoButton,
  back,
}: {
  round: Round;
  liked: ReadonlySet<number>;
  undoButton: ReactNode;
  back: () => void;
}) {
  const words = useT().library.cleanup;
  const sum = tally(round, liked);
  return (
    <section className="mx-auto flex flex-col items-center">
      <div className={`mb-3 flex h-8 items-center ${CARD_SIZE}`}>{undoButton}</div>
      <div className={`rounded-[30px] bg-panel p-7 phone:p-6 ${CARD_SIZE}`}>
        <span className="grid size-12 place-content-center rounded-full bg-glow-1 text-on-glow">
          <Check className="size-6" strokeWidth={3} aria-hidden="true" />
        </span>
        <h2 className="mt-5 font-extrabold text-[28px] leading-tight">{words.done.title}</h2>
        <p
          aria-live="polite"
          className="mt-1.5 font-bold text-[17px] text-fg-muted first-letter:uppercase"
        >
          {words.done.line(sum.removed, sum.kept, sum.skipped)}
        </p>
        {sum.stayed > 0 && (
          <p className="mt-3 font-semibold text-[13.5px] text-fg-faint leading-snug">
            {words.done.stayed(sum.stayed)}
          </p>
        )}
        {sum.kept > 0 && (
          <p className="mt-3 font-semibold text-[13.5px] text-fg-faint leading-snug">
            {words.done.rest}
          </p>
        )}
        <button type="button" onClick={back} className={`${primaryButton} mt-6`}>
          <ChevronLeft className="size-5" aria-hidden="true" />
          {words.done.back}
        </button>
      </div>
    </section>
  );
}
