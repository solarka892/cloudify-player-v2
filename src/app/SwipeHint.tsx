import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSwipeHint } from "@/app/swipeBack";
import { stillMotion } from "@/ui/motion";

/**
 * The round arrow that comes out of the window's edge while a touchpad swipe
 * goes back or forward, the further the fingers go; full and bright once the
 * step is taken. Only for the eye: the step itself is `swipeBack.ts`'s.
 */
export function SwipeHint() {
  const side = useSwipeHint((s) => s.side);
  const progress = useSwipeHint((s) => s.progress);
  const taken = useSwipeHint((s) => s.taken);
  if (!side) return null;
  const back = side === "back";
  // From behind the edge to 16 px inside it.
  const shift = -56 + 72 * progress;
  const Icon = back ? ChevronLeft : ChevronRight;
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed top-1/2 z-[60] flex size-11 items-center justify-center rounded-full border border-rim shadow-[0_8px_24px_var(--color-shadow)] backdrop-blur-xl ${
        taken ? "bg-pill text-ink" : "bg-glass text-fg"
      } ${back ? "left-0" : "right-0"}`}
      style={{
        transform: `translate(${back ? shift : -shift}px, -50%)`,
        opacity: Math.min(1, progress * 1.6),
        transition: stillMotion() ? undefined : "background-color 120ms, color 120ms",
      }}
    >
      <Icon className="size-5" strokeWidth={2.25} />
    </div>
  );
}
