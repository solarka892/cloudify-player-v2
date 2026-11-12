import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/session", () => ({ session: vi.fn() }));

import { ApiError } from "@/api/invoke";
import { session } from "@/api/session";
import type { Me } from "@/api/types";
import { asked } from "@/features/inbox/queries";

const refusal = () => {
  const error = new ApiError("unauthorized", "SoundCloud refused the session", 401);
  error.command = "notifications";
  return error;
};

describe("an inbox route refusing the session", () => {
  afterEach(() => vi.mocked(session).mockReset());

  it("is only that route's refusal while the sign-in still works", async () => {
    vi.mocked(session).mockResolvedValue({ state: "signed-in", me: {} as Me });
    const error = await asked(() => Promise.reject(refusal())).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).kind).toBe("forbidden");
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).command).toBe("notifications");
  });

  it("is an expired sign-in when SoundCloud says so, or cannot be asked", async () => {
    vi.mocked(session).mockResolvedValue({ state: "expired" });
    await expect(asked(() => Promise.reject(refusal()))).rejects.toMatchObject({
      kind: "unauthorized",
    });
    vi.mocked(session).mockRejectedValue(new ApiError("network", "dns"));
    await expect(asked(() => Promise.reject(refusal()))).rejects.toMatchObject({
      kind: "unauthorized",
    });
  });

  it("leaves every other answer alone, and asks nothing more", async () => {
    await expect(asked(() => Promise.resolve(3))).resolves.toBe(3);
    await expect(asked(() => Promise.reject(new ApiError("network", "dns")))).rejects.toMatchObject(
      { kind: "network" },
    );
    expect(session).not.toHaveBeenCalled();
  });
});
