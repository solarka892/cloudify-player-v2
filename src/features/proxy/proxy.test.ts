import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/invoke";
import type { Track } from "@/api/types";
import { proxyReady, refusedHere, useProxy } from "@/features/proxy/store";
import { canPlay, canPlayHere } from "@/features/selection/engine";

vi.mock("@/api/proxy", () => ({
  proxyStatus: async () => ({ configured: false, shown: null }),
  proxySave: vi.fn(),
  proxyTest: vi.fn(),
}));

const blocked = {
  access: {
    policy: "block",
    playable: false,
    monetization: "not-applicable",
    goPlus: false,
    preview: false,
  },
} as Track;
const open = {
  access: {
    policy: "allow",
    playable: true,
    monetization: "not-applicable",
    goPlus: false,
    preview: false,
  },
} as Track;

beforeEach(() => {
  useProxy.setState({ on: false, status: null });
});

describe("the proxy for tracks closed by country", () => {
  it("does nothing until it is on and an address is kept", () => {
    expect(proxyReady()).toBe(false);
    useProxy.setState({ on: true });
    expect(proxyReady()).toBe(false);
    useProxy.setState({ status: { configured: true, shown: "socks5://10.0.0.2:1080" } });
    expect(proxyReady()).toBe(true);
    useProxy.setState({ on: false });
    expect(proxyReady()).toBe(false);
  });

  it("lets a closed track be tried only while the proxy is ready, and never in the mix", () => {
    expect(canPlay(blocked)).toBe(false);
    expect(canPlay(open)).toBe(true);
    useProxy.setState({ on: true, status: { configured: true, shown: "http://p:1" } });
    expect(canPlay(blocked)).toBe(true);
    expect(canPlayHere(blocked)).toBe(false);
  });

  it("takes only a refusal of the stream for a region's", () => {
    expect(refusedHere(new ApiError("not-available", "x"))).toBe(true);
    expect(refusedHere(new ApiError("forbidden", "x"))).toBe(true);
    expect(refusedHere(new ApiError("network", "x"))).toBe(false);
    expect(refusedHere(new ApiError("rate-limited", "x"))).toBe(false);
  });
});
