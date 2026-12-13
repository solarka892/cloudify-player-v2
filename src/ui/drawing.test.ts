import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetSlow, foundSlow, watchDrawing } from "@/ui/drawing";

// Frames come every `every` ms (or never), on the faked clock.
function frames(every: number | null) {
  let next = 1;
  const due = new Map<number, ReturnType<typeof setTimeout>>();
  vi.stubGlobal("requestAnimationFrame", (tick: FrameRequestCallback) => {
    const id = next++;
    if (every !== null)
      due.set(
        id,
        setTimeout(() => tick(performance.now()), every),
      );
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    clearTimeout(due.get(id));
    due.delete(id);
  });
}

// A window shown all along, and its storage (the tests run without a browser).
function page() {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
  });
  vi.stubGlobal("document", {
    hidden: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

describe("watching how fast the window draws", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    page();
    forgetSlow();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("goes light after two slow looks in a row, and remembers it", async () => {
    frames(null);
    const slow = vi.fn();
    const stop = watchDrawing(slow);
    await vi.advanceTimersByTimeAsync(4000 + 3000);
    expect(slow).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(3100);
    expect(slow).toHaveBeenCalledOnce();
    expect(foundSlow()).toBe(true);
    stop();
  });

  it("leaves a window that keeps up alone", async () => {
    frames(16);
    const slow = vi.fn();
    const stop = watchDrawing(slow);
    await vi.advanceTimersByTimeAsync(4000 + 3 * 63_000);
    expect(slow).not.toHaveBeenCalled();
    expect(foundSlow()).toBe(false);
    stop();
  });
});
