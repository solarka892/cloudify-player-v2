import { beforeEach, describe, expect, it, vi } from "vitest";
import { onOutputGone } from "@/features/player/outputWatch";
import { usePlayer } from "@/features/player/store";
import { usePrefs } from "@/features/settings/prefs";

describe("headphones pulled out", () => {
  const setPlaying = vi.fn();
  const say = vi.fn();
  beforeEach(() => {
    setPlaying.mockClear();
    say.mockClear();
    usePlayer.setState({ playing: true, setPlaying, say });
    usePrefs.setState({ pauseOnUnplug: true });
  });

  it("pauses what plays and says so", () => {
    onOutputGone();
    expect(setPlaying).toHaveBeenCalledWith(false);
    expect(say).toHaveBeenCalledTimes(1);
  });

  it("leaves paused music alone", () => {
    usePlayer.setState({ playing: false });
    onOutputGone();
    expect(setPlaying).not.toHaveBeenCalled();
  });

  it("does nothing when turned off", () => {
    usePrefs.setState({ pauseOnUnplug: false });
    onOutputGone();
    expect(setPlaying).not.toHaveBeenCalled();
  });
});
