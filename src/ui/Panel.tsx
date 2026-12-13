import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCloseOnBack } from "@/ui/backStack";
import { KEYBOARD_EVENT } from "@/ui/keyboard";
import { isPhone, phoneRoom, resizedFrom } from "@/ui/phone";
import { useLeaving } from "@/ui/presence";

// A small panel that drops from the control it belongs to: the diary's
// settings, and the playlist panels (new, add to, rename, delete).

/** The top bar above, the player bar below: a panel stays between them. */
const TOP = 76;
const BOTTOM = 96;

/**
 * A panel under (or, without room, over) the control it drops from. Escape,
 * a press elsewhere, a resize or a scroll close it, and the focus goes back
 * to the control.
 */
export function Panel({
  anchor,
  label,
  onClose,
  width = 340,
  align = "start",
  children,
}: {
  anchor: HTMLElement;
  label: string;
  onClose: () => void;
  width?: number;
  /** The control's edge the panel lines up with: its left, or its right (a control at a row's end). */
  align?: "start" | "end";
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const leaving = useLeaving();
  const [place, setPlace] = useState<{
    left: number;
    top: number;
    height: number;
    width: number;
  } | null>(null);

  // Placed when it opens, and again when an iPhone's keyboard comes or goes under it.
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const again = () => setKeyboard((n) => n + 1);
    window.addEventListener(KEYBOARD_EVENT, again);
    return () => window.removeEventListener(KEYBOARD_EVENT, again);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `keyboard` asks for a new place
  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    const rect = anchor.getBoundingClientRect();
    const natural = node.scrollHeight;
    // A phone has a tab bar over the mini player, and may be narrower than the panel.
    const room = isPhone() ? phoneRoom() : { top: TOP, bottom: window.innerHeight - BOTTOM };
    const wide = Math.min(width, window.innerWidth - 32);
    const below = room.bottom - (rect.bottom + 8);
    const above = rect.top - 8 - room.top;
    const down = natural <= below || below >= above;
    const height = Math.min(natural, down ? below : above);
    const edge = align === "end" ? rect.right - wide : rect.left;
    setPlace({
      left: Math.min(window.innerWidth - wide - 16, Math.max(16, edge)),
      top: down ? rect.bottom + 8 : rect.top - 8 - height,
      height,
      width: wide,
    });
  }, [anchor, width, align, keyboard]);

  useCloseOnBack(true, onClose);

  useEffect(() => {
    const close = () => {
      onClose();
      anchor.focus();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      // The control toggles the panel itself.
      if (!box.current?.contains(target) && !anchor.contains(target)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    };
    const onScroll = (event: Event) => {
      // Scrolling the panel's own list is not leaving it; nor is the iPhone's webview moving
      // the whole document for its keyboard (src/ui/keyboard.ts puts it back).
      if (event.target === document) return;
      if (!box.current?.contains(event.target as Node)) onClose();
    };
    // A phone's keyboard coming up for the panel's own field is not leaving it either.
    const wide = window.innerWidth;
    const onResize = () => {
      if (resizedFrom(wide)) onClose();
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("scroll", onScroll, true);
    };
  }, [anchor, onClose]);

  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-label={label}
      style={
        place
          ? { left: place.left, top: place.top, maxHeight: place.height, width: place.width }
          : { left: -9999, top: 0, width }
      }
      data-leaving={leaving || undefined}
      className="fixed z-50 flex flex-col overflow-hidden rounded-2xl border border-line bg-panel p-2 shadow-[0_18px_40px_-16px_var(--color-shadow)] drop-in"
    >
      {children}
    </div>,
    document.body,
  );
}

export function PanelTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="shrink-0 px-2.5 pt-2.5 pb-1.5 font-bold font-display text-[15px] leading-none tracking-[-0.02em]">
      {children}
    </h3>
  );
}

export function PanelText({ children }: { children: ReactNode }) {
  return (
    <p className="shrink-0 text-pretty px-2.5 pt-1 pb-2 text-[13px] text-fg-muted leading-[1.45]">
      {children}
    </p>
  );
}

/** A row of a panel's list: an icon, words, pressed or not. */
export const panelOption =
  "flex h-10 w-full shrink-0 items-center gap-2.5 rounded-xl px-3 text-left font-bold text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg focus-visible:bg-tint/[0.06] focus-visible:text-fg aria-checked:bg-tint/10 aria-checked:text-fg";
