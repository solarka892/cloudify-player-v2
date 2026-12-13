import { beforeEach, describe, expect, it, vi } from "vitest";

const check = vi.fn();
const install = vi.fn();
vi.mock("@/api/update", () => ({
  updateCheck: () => check(),
  updateInstall: () => install(),
  onUpdateProgress: () => () => {},
}));

const { useUpdate } = await import("@/features/update/store");
const { usePlayer } = await import("@/features/player/store");

const NEWER = { version: "1.1.0", current: "1.0.0", notes: null };

describe("updates", () => {
  const say = vi.fn();
  beforeEach(() => {
    check.mockReset();
    install.mockReset();
    say.mockReset();
    usePlayer.setState({ say });
    useUpdate.setState({ available: null, phase: "idle", progress: null, error: null });
  });

  it("offers a newer version once", async () => {
    check.mockResolvedValue(NEWER);
    await useUpdate.getState().check();
    expect(useUpdate.getState().available?.version).toBe("1.1.0");
    expect(say).toHaveBeenCalledTimes(1);
    await useUpdate.getState().check();
    expect(say).toHaveBeenCalledTimes(1);
  });

  it("says «newest» only when asked by hand", async () => {
    check.mockResolvedValue(null);
    await useUpdate.getState().check();
    expect(say).not.toHaveBeenCalled();
    await useUpdate.getState().check({ loud: true });
    expect(say).toHaveBeenCalledTimes(1);
  });

  it("a failed install is said and looked for again", async () => {
    check.mockResolvedValue(NEWER);
    await useUpdate.getState().check();
    say.mockReset();
    install.mockRejectedValue(new Error("signature"));
    await useUpdate.getState().install();
    expect(say).toHaveBeenCalledTimes(1);
    expect(check).toHaveBeenCalledTimes(2);
  });
});
