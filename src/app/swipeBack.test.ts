import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THRESHOLD, useSwipeHint, watchSwipes } from "@/app/swipeBack";

// The tests run without a page: a wheel event is a plain Event with deltas.
class FakeWheel extends Event {
  static DOM_DELTA_PIXEL = 0;
  deltaMode = 0;
  ctrlKey = false;
  constructor(
    public deltaX: number,
    public deltaY = 0,
  ) {
    super("wheel");
  }
}

function setup(canBack = true, canForward = true) {
  const target = new EventTarget();
  const back = vi.fn();
  const forward = vi.fn();
  const stop = watchSwipes(target as unknown as HTMLElement, {
    canBack: () => canBack,
    canForward: () => canForward,
    back,
    forward,
  });
  const swipe = (dx: number, dy = 0) => target.dispatchEvent(new FakeWheel(dx, dy));
  return { back, forward, stop, swipe };
}

describe("touchpad swipes", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("WheelEvent", FakeWheel);
    useSwipeHint.setState({ side: null, progress: 0, taken: false });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("goes back once the fingers travel far enough to the right", () => {
    const { back, forward, swipe } = setup();
    for (let i = 0; i < 5; i++) swipe(-20);
    expect(back).not.toHaveBeenCalled();
    expect(useSwipeHint.getState().side).toBe("back");
    for (let i = 0; i < 5; i++) swipe(-20);
    expect(back).toHaveBeenCalledTimes(1);
    expect(forward).not.toHaveBeenCalled();
  });

  it("takes one step per swipe, coasting included", () => {
    const { back, swipe } = setup();
    for (let i = 0; i < 40; i++) swipe(-30);
    expect(back).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(400);
    for (let i = 0; i < 10; i++) swipe(-30);
    expect(back).toHaveBeenCalledTimes(2);
  });

  it("goes forward to the left", () => {
    const { forward, swipe } = setup();
    swipe(THRESHOLD + 1);
    expect(forward).toHaveBeenCalledTimes(1);
  });

  it("leaves an up-and-down scroll alone", () => {
    const { back, swipe } = setup();
    for (let i = 0; i < 20; i++) swipe(-15, -40);
    expect(back).not.toHaveBeenCalled();
    expect(useSwipeHint.getState().side).toBeNull();
  });

  it("shows nothing when there is nowhere to go", () => {
    const { back, swipe } = setup(false);
    for (let i = 0; i < 20; i++) swipe(-30);
    expect(back).not.toHaveBeenCalled();
    expect(useSwipeHint.getState().side).toBeNull();
  });
});
