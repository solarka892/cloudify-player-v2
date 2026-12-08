import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Track } from "@/api/types";
import { aiNameFor } from "@/features/ai/names";
import { cleanName } from "@/features/names/clean";

const asked = vi.fn();
vi.mock("@/api/catalog", () => ({
  catalogOriginal: (...args: unknown[]) => asked(...args),
  forgetCatalog: vi.fn(),
}));

const channelTrack = {
  id: 7,
  urn: "soundcloud:tracks:7",
  title: "Вязки",
  user: { id: 1, urn: "soundcloud:users:1", username: "music lover 2019" },
  fullDurationMs: 329_000,
} as Track;

const sure = {
  artist: "Баста",
  title: "Вязки",
  album: "Баста 5",
  cover: null,
  source: "iTunes",
  confidence: 0.8,
};

async function until(done: () => boolean) {
  for (let i = 0; i < 50 && !done(); i++) await new Promise((resolve) => setTimeout(resolve, 5));
}

describe("«Оригинал перезалива»", () => {
  beforeEach(() => {
    asked.mockReset();
  });

  it("sends nothing until the person turns it on, then asks for what was doubtful", async () => {
    const { noticeOriginal, useCatalog } = await import("@/features/catalog/store");
    asked.mockResolvedValue(sure);
    const uploader = channelTrack.user?.username ?? "";
    noticeOriginal(channelTrack, uploader, cleanName(channelTrack.title, uploader, new Map()));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(asked).not.toHaveBeenCalled();

    useCatalog.getState().setOn(true);
    await until(() => asked.mock.calls.length > 0);
    // The artist is unknown (a channel uploaded it): only the title and the length go.
    expect(asked).toHaveBeenCalledWith(7, "", "Вязки", 329);
    await until(() => aiNameFor(7, "Вязки", uploader) !== null);
    expect(aiNameFor(7, "Вязки", uploader)).toEqual({ artist: "Баста", title: "Вязки" });
    useCatalog.getState().setOn(false);
  });
});
