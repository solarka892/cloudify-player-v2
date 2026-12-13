import { dragRegion } from "@/ui/dragRegion";

/** Cloudify's mark: one swell of a sound wave, drawn in the playing cover's colour. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <path
        d="M5 27c4.5 0 4.5-9 9-9s4.5 15 9 15 4.5-21 9-21 4.5 15 9 15"
        fill="none"
        stroke="currentColor"
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The mark and the name. Given `onHome`, it is a button to «Главная», as a
 * site's logo is; without it (the sign-in screen) it is only a picture.
 */
export function Logo({ onHome, label }: { onHome?: () => void; label?: string }) {
  const inside = (
    <>
      <Mark className="pointer-events-none size-[30px] text-glow-1" />
      {/* A phone's bar keeps only the mark: the rounds beside it need the room. */}
      <span className="pointer-events-none font-bold font-display text-[19px] leading-none tracking-[-0.02em] phone:hidden">
        Cloudify
      </span>
    </>
  );
  if (!onHome) {
    return (
      <div {...dragRegion} className="flex items-center gap-2.5">
        {inside}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onHome}
      aria-label={label}
      title={label}
      className="-mx-1.5 flex items-center gap-2.5 rounded-full px-1.5 py-1 transition-opacity duration-150 hover:opacity-80"
    >
      {inside}
    </button>
  );
}
