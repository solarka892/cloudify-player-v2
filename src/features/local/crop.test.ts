import { describe, expect, it } from "vitest";
import {
  clampView,
  flipOver,
  isPng,
  MAX_ZOOM,
  moveBy,
  placement,
  START_VIEW,
  sideOf,
  standing,
  turnRight,
  zoomTo,
} from "@/features/local/crop";

// A wide picture: 2000 × 1000.
const W = 2000;
const H = 1000;

describe("cropping a cover", () => {
  it("starts with the shorter side filling the frame, centred", () => {
    const place = placement(W, H, START_VIEW, 1000);
    expect(place.drawHeight).toBe(1000);
    expect(place.drawWidth).toBe(2000);
    expect(place.origin).toEqual({ x: 500, y: 500 });
  });

  it("moves only as far as the picture still covers the frame", () => {
    // Half a frame of room each way sideways, none up or down.
    expect(moveBy(START_VIEW, W, H, 2, 1)).toMatchObject({ x: 0.5, y: 0 });
    expect(moveBy(START_VIEW, W, H, -0.2, 0).x).toBeCloseTo(-0.2);
  });

  it("zooms within its range, towards the pointer", () => {
    expect(clampView({ ...START_VIEW, zoom: 99 }, W, H).zoom).toBe(MAX_ZOOM);
    expect(clampView({ ...START_VIEW, zoom: 0.2 }, W, H).zoom).toBe(1);
    // Zooming in at the right edge of the frame keeps that spot there.
    const zoomed = zoomTo(START_VIEW, W, H, 2, { x: 0.5, y: 0 });
    expect(zoomed.zoom).toBe(2);
    expect(zoomed.x).toBeCloseTo(-0.5);
    // Zooming out around the centre draws the picture in; never past covering the frame.
    expect(zoomTo(zoomed, W, H, 1).x).toBeCloseTo(-0.25);
    expect(zoomTo({ ...zoomed, x: -1.5 }, W, H, 1).x).toBeCloseTo(-0.5);
  });

  it("turns clockwise as seen, mirrored or not, and stands the picture up", () => {
    const right = turnRight({ ...START_VIEW, x: 0.4 }, W, H);
    expect(right.turns).toBe(1);
    // Turned, the wide picture is tall: no room sideways, the offset went down.
    expect(right.x).toBeCloseTo(0);
    expect(right.y).toBeCloseTo(0.4);
    expect(standing(W, H, right.turns)).toEqual({ width: H, height: W });
    const mirrored = turnRight(flipOver(START_VIEW, W, H), W, H);
    expect(mirrored.turns).toBe(3);
    expect(mirrored.flip).toBe(true);
    let full = START_VIEW;
    for (let i = 0; i < 4; i++) full = turnRight(full, W, H);
    expect(full.turns).toBe(0);
  });

  it("mirrors where the picture sits too", () => {
    const moved = moveBy(START_VIEW, W, H, 0.3, 0);
    const flipped = flipOver(moved, W, H);
    expect(flipped.x).toBeCloseTo(-0.3);
    expect(placement(W, H, flipped, 100).mirror).toBe(-1);
  });

  it("saves a square of 300…1000 pixels, as sharp as the picture allows", () => {
    expect(sideOf(W, H, 1)).toBe(1000);
    expect(sideOf(W, H, 2)).toBe(500);
    expect(sideOf(400, 200, 1)).toBe(300);
    expect(sideOf(6000, 4000, 1)).toBe(1000);
  });

  it("knows a PNG by its first bytes", () => {
    expect(isPng(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe(true);
    expect(isPng(new Uint8Array([0xff, 0xd8, 0xff]))).toBe(false);
  });
});
