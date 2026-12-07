import { Heart, HeartOff, Loader2, Pause, Play, RotateCcw, VolumeX } from "lucide-react";
import { type Ref, useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { StaleLike } from "@/features/library/cleanup";
import { staleWords } from "@/features/library/cleanup";
import type { Verdict } from "@/features/library/cleanupRound";
import { type PieceStatus, usePiece } from "@/features/library/piece";
import { useShownName } from "@/features/names/store";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";

// The card of «Чистка лайков»: the cover with its piece's round, the name, and
// why it is offered. It follows a finger or the pointer sideways, tilting, and
// flies off the side it was let go on; a key or a button sends it the same way.
// Under «Уменьшить движение» it neither tilts nor flies: it fades.

/** What the view asks of the card: send it off as `verdict`, then say so. */
export interface CardHandle {
  fling: (verdict: Verdict) => void;
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The way things leave (DESIGN.md, «Coming and Going»). */
const EASE_OUT_OF_SIGHT = "cubic-bezier(0.4, 0, 1, 1)";
/** A drag this far, or a quick flick, decides. */
const DECIDE_PX = 120;
const FLICK_PX_PER_MS = 0.5;

/** The card's size: as big as the window's height allows, whole on a phone. */
export const CARD_SIZE =
  "w-[clamp(260px,calc(100dvh-500px),400px)] max-w-full phone:w-full phone:max-w-[440px]";

export function CleanupCard({
  card,
  next,
  onDecide,
  onPiece,
  handle,
}: {
  card: StaleLike;
  /** The card after it, standing behind. */
  next: StaleLike | null;
  onDecide: (verdict: Verdict) => void;
  /** The round on the cover was pressed. */
  onPiece: () => void;
  handle: Ref<CardHandle>;
}) {
  const top = useRef<HTMLDivElement>(null);
  const keep = useRef<HTMLSpanElement>(null);
  const remove = useRef<HTMLSpanElement>(null);
  /** Leaving now: no second decision until the next card is up. */
  const going = useRef(false);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    dx: number;
    moving: boolean;
    last: { x: number; t: number };
    speed: number;
  } | null>(null);

  // A new card (or one brought back) rises into the place of the one behind.
  useLayoutEffect(() => {
    going.current = false;
    const node = top.current;
    if (!node) return;
    const rise = still()
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { opacity: 0.6, transform: "translateY(14px) scale(0.94)" },
          { opacity: 1, transform: "none" },
        ];
    node.animate(rise, { duration: still() ? 120 : 220, easing: "cubic-bezier(0.2, 0, 0, 1)" });
  }, []);

  const lean = (dx: number, dy = 0) => {
    const node = top.current;
    if (!node) return;
    const tilt = still() ? 0 : Math.max(-14, Math.min(14, dx / 18));
    node.style.transform = `translate(${dx}px, ${dy}px) rotate(${tilt}deg)`;
    const share = Math.min(1, Math.abs(dx) / DECIDE_PX);
    if (keep.current) keep.current.style.opacity = dx > 0 ? String(share) : "0";
    if (remove.current) remove.current.style.opacity = dx < 0 ? String(share) : "0";
  };

  const fling = (verdict: Verdict) => {
    const node = top.current;
    if (!node || going.current) return;
    going.current = true;
    const from = node.style.transform || "none";
    const side = verdict === "remove" ? -1 : verdict === "keep" ? 1 : 0;
    if (keep.current) keep.current.style.opacity = side > 0 ? "1" : "0";
    if (remove.current) remove.current.style.opacity = side < 0 ? "1" : "0";
    const away = still()
      ? [{ opacity: 1 }, { opacity: 0 }]
      : side === 0
        ? [
            { transform: from, opacity: 1 },
            { transform: "translateY(60px) scale(0.92)", opacity: 0 },
          ]
        : [
            { transform: from, opacity: 1 },
            {
              transform: `translate(${side * (window.innerWidth * 0.6 + node.offsetWidth)}px, 40px) rotate(${side * 24}deg)`,
              opacity: 0.4,
            },
          ];
    const flight = node.animate(away, {
      duration: still() ? 120 : 300,
      easing: EASE_OUT_OF_SIGHT,
      fill: "forwards",
    });
    flight.onfinish = () => onDecide(verdict);
  };

  useImperativeHandle(handle, () => ({ fling }));

  const back = () => {
    const node = top.current;
    if (!node) return;
    const from = node.style.transform;
    node.style.transform = "";
    if (keep.current) keep.current.style.opacity = "0";
    if (remove.current) remove.current.style.opacity = "0";
    if (from && !still()) {
      node.animate([{ transform: from }, { transform: "none" }], {
        duration: 220,
        easing: "cubic-bezier(0.2, 0, 0, 1)",
      });
    }
  };

  return (
    <div className={`relative ${CARD_SIZE}`}>
      {next && (
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-y-[14px] scale-[0.94] rounded-[30px] bg-panel p-3 opacity-60"
        >
          <Artwork
            url={next.track.artworkUrl}
            size={500}
            className="aspect-square rounded-[22px]"
          />
        </div>
      )}
      <div
        ref={top}
        className="relative cursor-grab touch-pan-y select-none rounded-[30px] bg-panel p-3 shadow-[0_30px_60px_-24px_var(--color-shadow)] active:cursor-grabbing"
        onPointerDown={(event) => {
          if (going.current || event.button !== 0) return;
          if (event.target instanceof Element && event.target.closest("button")) return;
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            dx: 0,
            moving: false,
            last: { x: event.clientX, t: event.timeStamp },
            speed: 0,
          };
        }}
        onPointerMove={(event) => {
          const now = drag.current;
          if (!now || now.id !== event.pointerId || going.current) return;
          const dx = event.clientX - now.x;
          const dy = event.clientY - now.y;
          if (!now.moving) {
            // Up and down is the page scrolling, not the card.
            if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
              drag.current = null;
              return;
            }
            if (Math.abs(dx) < 6) return;
            now.moving = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          const dt = Math.max(1, event.timeStamp - now.last.t);
          now.speed = (event.clientX - now.last.x) / dt;
          now.last = { x: event.clientX, t: event.timeStamp };
          now.dx = dx;
          lean(dx, dy * 0.15);
        }}
        onPointerUp={(event) => {
          const now = drag.current;
          drag.current = null;
          if (!now?.moving || now.id !== event.pointerId) return;
          const flick = Math.abs(now.speed) > FLICK_PX_PER_MS && Math.abs(now.dx) > 30;
          if (Math.abs(now.dx) >= DECIDE_PX || flick) {
            fling((flick ? now.speed : now.dx) < 0 ? "remove" : "keep");
          } else back();
        }}
        onPointerCancel={() => {
          drag.current = null;
          back();
        }}
      >
        <Face card={card} onPiece={onPiece} keep={keep} remove={remove} />
      </div>
    </div>
  );
}

function Face({
  card,
  onPiece,
  keep,
  remove,
}: {
  card: StaleLike;
  onPiece: () => void;
  keep: Ref<HTMLSpanElement>;
  remove: Ref<HTMLSpanElement>;
}) {
  const t = useT();
  const words = t.library.cleanup;
  const name = useShownName(card.track);
  return (
    <>
      <div className="relative">
        <Artwork
          url={card.track.artworkUrl}
          size={500}
          eager
          className="pointer-events-none aspect-square rounded-[22px]"
        />
        <span
          ref={keep}
          aria-hidden="true"
          className="-rotate-6 absolute top-4 left-4 flex items-center gap-1.5 rounded-full bg-pill px-3.5 py-1.5 font-extrabold text-[15px] text-ink opacity-0"
        >
          <Heart className="size-4" aria-hidden="true" />
          {words.keep}
        </span>
        <span
          ref={remove}
          aria-hidden="true"
          className="absolute top-4 right-4 flex rotate-6 items-center gap-1.5 rounded-full bg-ground/85 px-3.5 py-1.5 font-extrabold text-[15px] text-fg opacity-0"
        >
          <HeartOff className="size-4" aria-hidden="true" />
          {words.remove}
        </span>
        <PieceRound trackId={card.track.id} onPress={onPiece} />
      </div>
      <div className="px-1.5 pt-3.5 pb-1.5">
        <b className="line-clamp-2 font-extrabold text-[19px] leading-tight phone:text-[17px]">
          {name.title}
        </b>
        <span className="mt-1 block truncate font-bold text-[14.5px] text-fg-muted">
          {name.artist}
        </span>
        <p className="mt-2.5 font-semibold text-[13.5px] text-fg-faint leading-snug">
          {staleWords(card)}
        </p>
      </div>
    </>
  );
}

const PIECE_ICONS: Record<PieceStatus, typeof Play> = {
  idle: Play,
  loading: Loader2,
  playing: Pause,
  paused: Play,
  ended: RotateCcw,
  failed: VolumeX,
};

/** The piece's round on the cover, with how far it has played along the cover's foot. */
function PieceRound({ trackId, onPress }: { trackId: number; onPress: () => void }) {
  const words = useT().library.cleanup.piece;
  const status = usePiece((s) => (s.trackId === trackId ? s.status : "idle"));
  const progress = usePiece((s) => (s.trackId === trackId ? s.progress : 0));
  const Icon = PIECE_ICONS[status];
  const label =
    status === "playing"
      ? words.pause
      : status === "ended"
        ? words.again
        : status === "loading"
          ? words.loading
          : status === "failed"
            ? words.failed
            : words.play;
  return (
    <>
      <div
        aria-hidden="true"
        className="absolute inset-x-5 bottom-4 h-[3px] overflow-hidden rounded-full bg-tint/20"
      >
        <div
          className="h-full rounded-full bg-[linear-gradient(90deg,var(--glow-1),var(--glow-2))] transition-[width] duration-300 ease-linear"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
      <button
        type="button"
        onClick={onPress}
        aria-label={label}
        title={label}
        className="absolute bottom-7 left-4 grid size-12 place-content-center rounded-full bg-pill text-ink shadow-[0_8px_24px_-8px_var(--color-shadow)] transition-transform duration-150 hover:scale-105 active:scale-95"
      >
        <Icon
          className={`size-5 ${status === "loading" ? "animate-spin motion-reduce:animate-none" : ""}`}
          fill={status === "paused" || status === "idle" ? "currentColor" : "none"}
          aria-hidden="true"
        />
      </button>
      {status === "failed" && (
        <span className="absolute bottom-[34px] left-[72px] rounded-full bg-ground/80 px-2.5 py-1 font-bold text-[12.5px] text-fg-muted">
          {words.failed}
        </span>
      )}
    </>
  );
}
