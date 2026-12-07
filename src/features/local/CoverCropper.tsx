import { FlipHorizontal2, RotateCw } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import {
  type CropView,
  drawCrop,
  flipOver,
  isPng,
  MAX_ZOOM,
  moveBy,
  START_VIEW,
  sideOf,
  turnRight,
  zoomTo,
} from "@/features/local/crop";
import { useT } from "@/i18n";
import { StepSlider } from "@/ui/StepSlider";

// The cover's crop step, in the edit panel's place: the picture in a square
// frame — drag it, zoom with the wheel or the slider, turn it, mirror it.
// «Готово» draws the square at up to 1000 px on a canvas, right here in the
// window, and hands it on as a JPEG (a PNG stays a PNG, so its see-through
// parts stay).

const quietPill =
  "inline-flex h-9 items-center justify-center gap-2 rounded-full bg-tint/10 px-4 font-extrabold text-[13.5px] text-fg transition-colors hover:bg-tint/[0.16] disabled:opacity-45";
const quietText =
  "inline-flex h-9 items-center gap-1.5 rounded-full px-3 font-bold text-[13px] text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg disabled:opacity-40 aria-pressed:bg-tint/10 aria-pressed:text-fg";
const whitePill =
  "inline-flex h-10 items-center justify-center rounded-full bg-pill px-5 font-extrabold text-[14px] text-ink transition-opacity disabled:opacity-45";

/** A cropped cover: base64 for the app, and an address to show it meanwhile. */
export interface Cropped {
  data: string;
  url: string;
}

export function CoverCropper({
  source,
  onDone,
  onCancel,
  onFailed,
}: {
  /** The picture's bytes, a JPEG or a PNG. */
  source: Uint8Array;
  onDone: (cropped: Cropped) => void;
  onCancel: () => void;
  /** The picture would not open, or the square would not draw. */
  onFailed: (unreadable: boolean) => void;
}) {
  const t = useT();
  const words = t.local.edit.crop;
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [view, setView] = useState<CropView>(START_VIEW);
  const [side, setSide] = useState(0);
  const [making, setMaking] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const failed = useRef(onFailed);
  failed.current = onFailed;

  useEffect(() => {
    let alive = true;
    let opened: ImageBitmap | null = null;
    const type = isPng(source) ? "image/png" : "image/jpeg";
    createImageBitmap(new Blob([new Uint8Array(source)], { type }))
      .then((bitmap) => {
        if (!alive) {
          bitmap.close();
          return;
        }
        opened = bitmap;
        setImage(bitmap);
      })
      .catch(() => {
        if (alive) failed.current(true);
      });
    return () => {
      alive = false;
      opened?.close();
    };
  }, [source]);

  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setSide(entry?.contentRect.width ?? 0));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const width = image?.width ?? 1;
  const height = image?.height ?? 1;

  useEffect(() => {
    const node = canvas.current;
    if (!node || !image || side <= 0) return;
    const pixels = Math.round(side * (window.devicePixelRatio || 1));
    if (node.width !== pixels) node.width = pixels;
    if (node.height !== pixels) node.height = pixels;
    const context = node.getContext("2d");
    if (context) drawCrop(context, image, image.width, image.height, view, pixels);
  }, [image, view, side]);

  // The wheel zooms towards the pointer; the panel must not scroll meanwhile.
  useEffect(() => {
    const node = stage.current;
    if (!node || !image) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = node.getBoundingClientRect();
      if (rect.width === 0) return;
      const at = {
        x: (event.clientX - rect.left) / rect.width - 0.5,
        y: (event.clientY - rect.top) / rect.height - 0.5,
      };
      setView((old) =>
        zoomTo(old, image.width, image.height, old.zoom * Math.exp(-event.deltaY * 0.0015), at),
      );
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [image]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!image) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (!from || side <= 0) return;
    drag.current = { x: event.clientX, y: event.clientY };
    setView((old) =>
      moveBy(old, width, height, (event.clientX - from.x) / side, (event.clientY - from.y) / side),
    );
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move) setView((old) => moveBy(old, width, height, move[0], move[1]));
    else if (event.key === "+" || event.key === "=")
      setView((old) => zoomTo(old, width, height, old.zoom * 1.1));
    else if (event.key === "-") setView((old) => zoomTo(old, width, height, old.zoom / 1.1));
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const apply = () => {
    if (!image) return;
    setMaking(true);
    const size = sideOf(image.width, image.height, view.zoom);
    const out = document.createElement("canvas");
    out.width = size;
    out.height = size;
    const context = out.getContext("2d");
    const png = isPng(source);
    if (!context) {
      setMaking(false);
      failed.current(false);
      return;
    }
    drawCrop(context, image, image.width, image.height, view, size);
    out.toBlob(
      (blob) => {
        if (!blob) {
          setMaking(false);
          failed.current(false);
          return;
        }
        void base64Of(blob)
          .then((data) => onDone({ data, url: URL.createObjectURL(blob) }))
          .catch(() => {
            setMaking(false);
            failed.current(false);
          });
      },
      png ? "image/png" : "image/jpeg",
      0.9,
    );
  };

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2">
        <p className="mb-3 font-bold text-[12.5px] text-fg-faint leading-snug">{words.hint}</p>
        <div
          ref={stage}
          role="application"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the frame moves the picture with the arrow keys
          tabIndex={0}
          aria-label={words.title}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onKeyDown={onKeyDown}
          className="group relative aspect-square w-full cursor-grab touch-none select-none overflow-hidden rounded-[14px] bg-panel-hover outline-none focus-visible:outline-2 focus-visible:outline-glow-1 active:cursor-grabbing"
        >
          <canvas ref={canvas} className="absolute inset-0 size-full" />
          {/* The thirds, to place the picture by; brighter while it moves. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35 transition-opacity group-active:opacity-80"
          >
            <span className="absolute inset-y-0 left-1/3 w-px bg-pill/60" />
            <span className="absolute inset-y-0 left-2/3 w-px bg-pill/60" />
            <span className="absolute inset-x-0 top-1/3 h-px bg-pill/60" />
            <span className="absolute inset-x-0 top-2/3 h-px bg-pill/60" />
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[14px] ring-1 ring-tint/20 ring-inset"
          />
        </div>

        <div className="mt-3">
          <b className="block font-extrabold text-[13.5px]">{words.zoom}</b>
          <StepSlider
            name={words.zoom}
            value={Math.round(view.zoom * 20) / 20}
            min={1}
            max={MAX_ZOOM}
            step={0.05}
            text={words.zoomAt(view.zoom)}
            left={words.zoomAt(1)}
            right={words.zoomAt(MAX_ZOOM)}
            onChange={(zoom) => setView((old) => zoomTo(old, width, height, zoom))}
          />
        </div>
        <div className="mt-1 flex flex-wrap gap-1">
          <button
            type="button"
            disabled={!image}
            onClick={() => setView((old) => turnRight(old, width, height))}
            className={quietText}
          >
            <RotateCw className="size-4" aria-hidden="true" />
            {words.turn}
          </button>
          <button
            type="button"
            disabled={!image}
            aria-pressed={view.flip}
            onClick={() => setView((old) => flipOver(old, width, height))}
            className={quietText}
          >
            <FlipHorizontal2 className="size-4" aria-hidden="true" />
            {words.flip}
          </button>
          <button
            type="button"
            disabled={!image}
            onClick={() => setView(START_VIEW)}
            className={quietText}
          >
            {words.reset}
          </button>
        </div>
      </div>
      <footer className="flex justify-end gap-2 px-5 pt-3 pb-5">
        <button type="button" onClick={onCancel} className={quietPill}>
          {words.cancel}
        </button>
        <button type="button" disabled={!image || making} onClick={apply} className={whitePill}>
          {words.apply}
        </button>
      </footer>
    </>
  );
}

/** A picture's bytes as base64, a piece at a time (one call cannot take a megabyte). */
async function base64Of(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(text);
}
