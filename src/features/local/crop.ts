// Cropping a cover to a square: where the picture sits in the square frame,
// how big, turned and mirrored. Everything is measured in frame units (the
// frame's side is 1, its centre is 0,0), so the preview and the saved
// picture are drawn by the same numbers at any size.

/** How the picture sits in the frame. */
export interface CropView {
  /** Quarter turns clockwise, as seen in the frame. */
  turns: 0 | 1 | 2 | 3;
  /** Mirrored left to right, as seen in the frame. */
  flip: boolean;
  /** 1: the picture's shorter side just fills the frame. */
  zoom: number;
  /** Where the picture's centre is, from the frame's centre, in frame units. */
  x: number;
  y: number;
}

/** The furthest one can zoom in. */
export const MAX_ZOOM = 5;
/** The saved cover's side at most and at least, in pixels. */
export const MAX_SIDE = 1000;
export const MIN_SIDE = 300;

export const START_VIEW: CropView = { turns: 0, flip: false, zoom: 1, x: 0, y: 0 };

/** The picture's width and height as it stands in the frame (turned on its side, or not). */
export function standing(width: number, height: number, turns: number) {
  return turns % 2 === 1 ? { width: height, height: width } : { width, height };
}

/** Frame units per picture pixel at this zoom. */
export function scaleOf(width: number, height: number, zoom: number): number {
  return zoom / Math.max(1, Math.min(width, height));
}

/** The view kept sensible: zoom in range, and the picture covering the whole frame. */
export function clampView(view: CropView, width: number, height: number): CropView {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, Number.isFinite(view.zoom) ? view.zoom : 1));
  const side = standing(width, height, view.turns);
  const scale = scaleOf(width, height, zoom);
  const roomX = Math.max(0, (side.width * scale - 1) / 2);
  const roomY = Math.max(0, (side.height * scale - 1) / 2);
  const hold = (value: number, room: number) =>
    Math.min(room, Math.max(-room, Number.isFinite(value) ? value : 0));
  return { ...view, zoom, x: hold(view.x, roomX), y: hold(view.y, roomY) };
}

/** Moved by so much of the frame's side. */
export function moveBy(
  view: CropView,
  width: number,
  height: number,
  dx: number,
  dy: number,
): CropView {
  return clampView({ ...view, x: view.x + dx, y: view.y + dy }, width, height);
}

/**
 * Zoomed to `zoom`, keeping the spot under `at` (frame units from the
 * centre) where it is — the wheel zooms towards the pointer.
 */
export function zoomTo(
  view: CropView,
  width: number,
  height: number,
  zoom: number,
  at: { x: number; y: number } = { x: 0, y: 0 },
): CropView {
  const next = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const ratio = next / view.zoom;
  return clampView(
    {
      ...view,
      zoom: next,
      x: at.x - (at.x - view.x) * ratio,
      y: at.y - (at.y - view.y) * ratio,
    },
    width,
    height,
  );
}

/** A quarter turn clockwise, as seen in the frame (mirrored or not). */
export function turnRight(view: CropView, width: number, height: number): CropView {
  // Mirrored, the picture's own turn goes the other way to look clockwise.
  const turns = ((view.turns + (view.flip ? 3 : 1)) % 4) as CropView["turns"];
  return clampView({ ...view, turns, x: -view.y, y: view.x }, width, height);
}

/** Mirrored left to right, as seen in the frame. */
export function flipOver(view: CropView, width: number, height: number): CropView {
  return clampView({ ...view, flip: !view.flip, x: -view.x }, width, height);
}

/** The saved cover's side: the part of the picture in the frame, kept between 300 and 1000 pixels. */
export function sideOf(width: number, height: number, zoom: number): number {
  const shown = Math.round(Math.min(width, height) / Math.max(1, zoom));
  return Math.min(MAX_SIDE, Math.max(MIN_SIDE, shown));
}

/**
 * Where to draw the picture on a square of `size` pixels: the canvas is
 * moved to `origin`, mirrored (`mirror` −1), turned by `angle`, and the
 * picture drawn centred, `drawWidth` × `drawHeight`.
 */
export function placement(width: number, height: number, view: CropView, size: number) {
  const scale = scaleOf(width, height, view.zoom) * size;
  return {
    origin: { x: size / 2 + view.x * size, y: size / 2 + view.y * size },
    mirror: view.flip ? -1 : 1,
    angle: (view.turns * Math.PI) / 2,
    drawWidth: width * scale,
    drawHeight: height * scale,
  };
}

/** Draws the picture as it sits in the frame onto a square canvas of `size` pixels. */
export function drawCrop(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  width: number,
  height: number,
  view: CropView,
  size: number,
) {
  const place = placement(width, height, view, size);
  context.save();
  context.clearRect(0, 0, size, size);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.translate(place.origin.x, place.origin.y);
  context.scale(place.mirror, 1);
  context.rotate(place.angle);
  context.drawImage(
    image,
    -place.drawWidth / 2,
    -place.drawHeight / 2,
    place.drawWidth,
    place.drawHeight,
  );
  context.restore();
}

/** The picture's kind by its first bytes: PNG keeps its see-through parts, anything else is saved as JPEG. */
export function isPng(bytes: Uint8Array): boolean {
  const sign = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  return sign.every((byte, i) => bytes[i] === byte);
}
